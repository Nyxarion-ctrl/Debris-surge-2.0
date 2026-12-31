// RENDERIZADOR WebGL POR LOTES para las piezas.
//
// Canvas 2D manda a la GPU una orden por cada drawImage (cada pieza, cada estela, cada
// resplandor, cada luz animada) y cambia de textura en cada una, porque cada sprite es un lienzo distinto. Aquí:
//  · ATLAS: los sprites que ya genera sprites.js (mismo código de dibujo: se ven idénticos)
//    se copian UNA vez a páginas de textura de 2048 px (empaquetado por estantes con margen
//    para que no se mezclen bordes). Un lienzo que cambie de contenido puede llevar un
//    número de versión `glv` y se vuelve a subir en su sitio.
//  · LOTES: cada drawImage se convierte en 4 vértices en un búfer; se dibuja todo de una vez
//    y solo se corta el lote al cambiar de página de textura o de mezcla (normal/aditiva).
//  · ADAPTADOR: `ctx` imita la parte de CanvasRenderingContext2D que usan esas pasadas
//    (setTransform, translate/rotate/scale, save/restore, globalAlpha,
//    globalCompositeOperation y drawImage con 5 o 9 argumentos), así el código de dibujo
//    existente (renderer, art/anim.js) se reutiliza tal cual.
//  · MEZCLAS: «normal» = alfa premultiplicado; «lighter» suma color sin tocar el alfa, así
//    al componer esta capa sobre el fondo el brillo se suma como en Canvas 2D.
// Si WebGL no está disponible o se pierde el contexto, createGLBatch devuelve null / marca
// `lost` y el juego vuelve a dibujar todo con Canvas 2D (respaldo, sin romper nada).

const PAGE = 2048;
const GAP = 2; // px libres alrededor de cada sprite en el atlas (sin sangrado de bordes)
const MAX_QUADS = 4096;
const FLOATS = 8; // x, y, u, v, r, g, b, a  (color PREMULTIPLICADO por su alfa)

// El color por vértice permite dos cosas nuevas sin cambiar nada de lo anterior:
//  · teñir un sprite (blanco = tal cual, como hasta ahora)
//  · dibujar formas macizas y degradados, usando un texel blanco del atlas: así los trazos,
//    rellenos y cintas de estela pasan a ser geometría y caben en el MISMO lote.
const VS = `attribute vec2 p;attribute vec2 t;attribute vec4 c;uniform vec2 r;varying vec2 vt;varying vec4 vc;
void main(){vt=t;vc=c;gl_Position=vec4(p.x/r.x*2.0-1.0,1.0-p.y/r.y*2.0,0.0,1.0);}`;
const FS = `precision mediump float;uniform sampler2D s;varying vec2 vt;varying vec4 vc;
void main(){gl_FragColor=texture2D(s,vt)*vc;}`;

export function createGLBatch(canvas, { maxPages = 4 } = {}) {
  let gl = null;
  try {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  } catch {
    gl = null;
  }
  if (!gl) return null;

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VS);
  const fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const aP = gl.getAttribLocation(prog, 'p');
  const aT = gl.getAttribLocation(prog, 't');
  const aC = gl.getAttribLocation(prog, 'c');
  const uR = gl.getUniformLocation(prog, 'r');

  const verts = new Float32Array(MAX_QUADS * 4 * FLOATS);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
  const idx = new Uint16Array(MAX_QUADS * 6);
  for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) {
    idx[i] = v;
    idx[i + 1] = v + 1;
    idx[i + 2] = v + 2;
    idx[i + 3] = v;
    idx[i + 4] = v + 2;
    idx[i + 5] = v + 3;
  }
  const ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const stride = FLOATS * 4;
  gl.enableVertexAttribArray(aP);
  gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(aT);
  gl.vertexAttribPointer(aT, 2, gl.FLOAT, false, stride, 8);
  gl.enableVertexAttribArray(aC);
  gl.vertexAttribPointer(aC, 4, gl.FLOAT, false, stride, 16);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);

  // ── Atlas ──────────────────────────────────────────────────────────────────────────
  const pages = [];
  let regions = new WeakMap();
  const newPage = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PAGE, PAGE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const p = { tex, x: GAP, y: GAP, row: 0, gen: 0, uses: 0, was: 0 };
    pages.push(p);
    return p;
  };
  let uploads = 0;
  function place(w, h) {
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      if (p.x + w + GAP > PAGE) {
        p.x = GAP;
        p.y += p.row + GAP;
        p.row = 0;
      }
      if (p.y + h + GAP <= PAGE) {
        const r = { page: i, x: p.x, y: p.y };
        p.x += w + GAP;
        p.row = Math.max(p.row, h);
        return r;
      }
    }
    return null;
  }
  // Lienzo auxiliar para subir solo la parte visible de un sprite (ver sprites.trimBox)
  const crop = document.createElement('canvas');
  const cropG = crop.getContext('2d');
  function region(img) {
    let r = regions.get(img);
    const ver = img.glv ?? 0;
    if (r && pages[r.page].gen !== r.gen) r = undefined; // su página se vació
    if (r && r.ver === ver && r.iw === img.width) return r;
    // los sprites de piezas guardan su caja visible: el resto es margen transparente
    const t = img.trim;
    const ox = t ? t[0] : 0;
    const oy = t ? t[1] : 0;
    const w = t ? t[2] : img.width;
    const h = t ? t[2] : img.height;
    if (!w || !h || w > PAGE - GAP * 2 || h > PAGE - GAP * 2) return null;
    if (!r || r.w !== w || r.h !== h) {
      let at = place(w, h);
      if (!at && pages.length < maxPages) {
        newPage();
        at = place(w, h);
      }
      if (!at) {
        // atlas lleno: se dibuja lo encolado y se vacía SOLO la página que menos se está usando
        // (vaciarlo entero obligaba a subir todo de nuevo en un mismo fotograma: un tirón)
        flush();
        let k = 0;
        for (let i = 1; i < pages.length; i++) if (pages[i].was + pages[i].uses < pages[k].was + pages[k].uses) k = i;
        empty(pages[k]);
        at = place(w, h);
      }
      r = { page: at.page, x: at.x, y: at.y, w, h, ox, oy, iw: img.width, ver: -1, gen: pages[at.page].gen };
      regions.set(img, r);
    }
    let src = img;
    if (t) {
      crop.width = w;
      crop.height = h;
      cropG.drawImage(img, ox, oy, w, h, 0, 0, w, h);
      src = crop;
    }
    gl.bindTexture(gl.TEXTURE_2D, pages[r.page].tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, r.y, gl.RGBA, gl.UNSIGNED_BYTE, src);
    r.ox = ox;
    r.oy = oy;
    r.iw = img.width;
    r.ver = ver;
    uploads++;
    return r;
  }
  // Texel blanco: 8x8 opacos en el atlas. Las formas macizas muestrean su centro, así que
  // el color sale solo del color por vértice y nunca se filtra del vecino.
  let whiteImg = null;
  let whiteReg = null;
  function white() {
    if (whiteReg && regions.get(whiteImg) === whiteReg && pages[whiteReg.page].gen === whiteReg.gen) return whiteReg;
    if (!whiteImg) {
      whiteImg = document.createElement('canvas');
      whiteImg.width = whiteImg.height = 8;
      const g = whiteImg.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 8, 8);
    }
    const r = region(whiteImg);
    if (!r) return null;
    whiteReg = r;
    r.u = (r.x + 4) / PAGE;
    r.v = (r.y + 4) / PAGE;
    return r;
  }

  function empty(p) {
    p.x = p.y = GAP;
    p.row = p.uses = p.was = 0;
    p.gen++;
  }
  function reset() {
    regions = new WeakMap();
    whiteReg = null;
    for (const p of pages) empty(p);
  }

  // ── Lote ───────────────────────────────────────────────────────────────────────────
  let n = 0; // quads en cola
  let page = -1;
  let add = false;
  let W = 1;
  let H = 1;
  let draws = 0;
  function flush() {
    if (!n) return;
    gl.bindTexture(gl.TEXTURE_2D, pages[page].tex);
    if (add) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    else gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts.subarray(0, n * 4 * FLOATS));
    gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
    draws++;
    n = 0;
  }

  // ── Adaptador con la forma de CanvasRenderingContext2D ─────────────────────────────
  const stack = [];
  const ctx = {
    a: 1, b: 0, c: 0, d: 1, e: 0, f: 0,
    globalAlpha: 1,
    _add: false,
    get globalCompositeOperation() {
      return this._add ? 'lighter' : 'source-over';
    },
    set globalCompositeOperation(v) {
      this._add = v === 'lighter';
    },
    setTransform(a, b, c, d, e, f) {
      this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f;
    },
    translate(x, y) {
      this.e += this.a * x + this.c * y;
      this.f += this.b * x + this.d * y;
    },
    rotate(t) {
      const cs = Math.cos(t);
      const sn = Math.sin(t);
      const { a, b, c, d } = this;
      this.a = a * cs + c * sn;
      this.b = b * cs + d * sn;
      this.c = c * cs - a * sn;
      this.d = d * cs - b * sn;
    },
    scale(x, y) {
      this.a *= x; this.b *= x; this.c *= y; this.d *= y;
    },
    save() {
      stack.push([this.a, this.b, this.c, this.d, this.e, this.f, this.globalAlpha, this._add]);
    },
    restore() {
      const s = stack.pop();
      if (s) [this.a, this.b, this.c, this.d, this.e, this.f, this.globalAlpha, this._add] = s;
    },
    drawImage(img, x1, y1, w1, h1, x2, y2, w2, h2) {
      const al = this.globalAlpha;
      if (!(al > 0.002) || !img) return;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh2 = img.height;
      let dx = x1;
      let dy = y1;
      let dw = w1 ?? sw;
      let dh = h1 ?? sh2;
      if (x2 !== undefined) {
        sx = x1; sy = y1; sw = w1; sh2 = h1; dx = x2; dy = y2; dw = w2; dh = h2;
      }
      const r = region(img);
      if (!r) return;
      if (n && (r.page !== page || this._add !== add)) flush();
      if (n >= MAX_QUADS) flush();
      page = r.page;
      pages[page].uses++;
      add = this._add;
      // uv con medio texel hacia dentro (sin filtrar del vecino)
      const qx = r.x + sx - r.ox;
      const qy = r.y + sy - r.oy;
      const u0 = (qx + 0.5) / PAGE;
      const v0 = (qy + 0.5) / PAGE;
      const u1 = (qx + sw - 0.5) / PAGE;
      const v1 = (qy + sh2 - 0.5) / PAGE;
      const { a, b, c, d, e, f } = this;
      const x0 = dx;
      const y0 = dy;
      const xa = dx + dw;
      const ya = dy + dh;
      let o = n * 4 * FLOATS;
      const W4 = [a * x0 + c * y0 + e, b * x0 + d * y0 + f, u0, v0,
        a * xa + c * y0 + e, b * xa + d * y0 + f, u1, v0,
        a * xa + c * ya + e, b * xa + d * ya + f, u1, v1,
        a * x0 + c * ya + e, b * x0 + d * ya + f, u0, v1];
      for (let k = 0; k < 16; k += 4) {
        verts[o++] = W4[k]; verts[o++] = W4[k + 1]; verts[o++] = W4[k + 2]; verts[o++] = W4[k + 3];
        verts[o++] = al; verts[o++] = al; verts[o++] = al; verts[o++] = al; // blanco premultiplicado
      }
      n++;
    },

    // ── Formas macizas (mismo lote que los sprites) ──────────────────────────────────
    // `quad` recibe las cuatro esquinas ya en coordenadas del mundo actual y un color por
    // esquina (o uno solo). Con esto una cinta de estela entera es un solo envío y el
    // degradado sale más suave que con un relleno por tramo.
    quad(x0, y0, x1, y1, x2, y2, x3, y3, c0, c1 = c0, c2 = c1, c3 = c2) {
      const w = white();
      if (!w) return;
      if (n && (w.page !== page || this._add !== add)) flush();
      if (n >= MAX_QUADS) flush();
      page = w.page;
      add = this._add;
      const { a, b, c, d, e, f } = this;
      const al = this.globalAlpha;
      let o = n * 4 * FLOATS;
      const P = [x0, y0, c0, x1, y1, c1, x2, y2, c2, x3, y3, c3];
      for (let k = 0; k < 12; k += 3) {
        const px = P[k];
        const py = P[k + 1];
        const col = P[k + 2];
        verts[o++] = a * px + c * py + e;
        verts[o++] = b * px + d * py + f;
        verts[o++] = w.u;
        verts[o++] = w.v;
        const aa = col[3] * al;
        verts[o++] = col[0] * aa; verts[o++] = col[1] * aa; verts[o++] = col[2] * aa; verts[o++] = aa;
      }
      n++;
    },
    // Triángulo: se manda como un cuadrilátero con dos esquinas iguales (sin coste extra)
    tri(x0, y0, x1, y1, x2, y2, c0, c1 = c0, c2 = c1) {
      this.quad(x0, y0, x1, y1, x2, y2, x2, y2, c0, c1, c2, c2);
    },
    // Rectángulo macizo en coordenadas del mundo actual
    solidRect(x, y, w, h, col) {
      this.quad(x, y, x + w, y, x + w, y + h, x, y + h, col);
    },

    // Lo vectorial que aún no se ha convertido no se dibuja en esta capa (lo hace la capa 2D
    // superior): no-ops seguros
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, closePath() {},
    stroke() {}, fill() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, fillText() {}, clip() {},
  };

  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });

  return {
    ctx,
    get lost() {
      return lost || gl.isContextLost();
    },
    get stats() {
      return { draws, uploads, pages: pages.length };
    },
    // Comienza un fotograma: limpia la capa (transparente) y deja el estado listo
    begin() {
      if (canvas.width !== W || canvas.height !== H) {
        W = canvas.width;
        H = canvas.height;
        gl.viewport(0, 0, W, H);
      }
      for (const p of pages) {
        p.was = p.uses;
        p.uses = 0;
      }
      gl.useProgram(prog);
      gl.uniform2f(uR, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      draws = 0;
      uploads = 0;
      n = 0;
      stack.length = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx._add = false;
      if (!pages.length) newPage();
    },
    end() {
      flush();
    },
    // Al cambiar de resolución los sprites se regeneran: el atlas se vacía
    reset,
    clear() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };
}
