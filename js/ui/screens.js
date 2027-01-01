// Pantallas (menú, hangar, ajustes, cómo jugar, pausa, game over) con delegación de eventos.
import { t, getLang } from '../core/i18n.js';
import { createGfxView } from './gfxview.js';
import { emit } from '../core/events.js';
import { createHangar } from './hangar.js';
import { buildCatalog } from './catalog.js';
import { buildFiles, buildCrew, unseenFiles } from './lore.js';
import { createAchievementsScreen } from './achievements.js';
import { medal } from './achIcons.js';
import { createHowto } from './howto.js';
import { nextLesson, renderAcademy } from './academy.js';
import { createMissions, pilotCard, insignia } from './missions.js';
import { createProfile, menuPilot, touchStreak } from './profile.js';
import { createRegister } from './register.js';
import { createRanking } from './ranking.js';
import { createPause } from './pause.js';
import { pendingClaims } from '../game/missions.js';
import { renderGoals, resetGoals } from './goals.js';
import { dailySignal } from '../game/daily.js';
import { tableLink, tableOf, readTable, shipOf } from '../game/signal.js';
import { goalsOf, tierOf, TIERS } from '../config/signalRanks.js';
import { createSignal, goalsRow, tableRows, placeText, nextText, tierIcon, tierName } from './signal.js';
import { getSkin } from '../config/skins.js';
import { modeOpen, modeReq } from '../config/unlocks.js';
import { createWorkshop, scrapTag } from './workshop.js';
import { createDayBrief } from './daybrief.js';
import { RANKS } from '../config/missions.js';
import { canShareLinks, gameUrl, challengeUrl, readChallenge, challengeResult, runText, inviteText, runCard, inviteCard, sosCard, signalCard, toBlob, nativeShare, download, copy, socialLinks } from './share.js';
import { readLinks, askLink, thanksLink, claimThanks, dropSos } from '../game/sos.js';
import { hasMark, clock, markText, bestText } from '../config/modes.js';

export function createScreens(cb, G) {
  const screens = {};
  document.querySelectorAll('[data-screen]').forEach((el) => { screens[el.dataset.screen] = el; });
  const $ = (s) => document.querySelector(s);
  // Aviso breve (anuncio no disponible, compra no completada…)
  let toastT = 0;
  let clipT = 0;
  function toast(msg) {
    let el = $('.ui-toast');
    if (!el) {
      el = document.createElement('p');
      el.className = 'ui-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('is-on'), 2600);
  }
  const hangar = createHangar(screens.hangar, {
    equip: cb.equip,
    getSave: cb.getSave,
    getEquipped: () => G.skin.id,
    trial: cb.trial,
    toast: (k) => toast(t(k)),
    canRewarded: cb.canRewarded,
    buyFounder: cb.buyFounder,
    setFinish: cb.setFinish,
  });
  const ach = createAchievementsScreen(screens.achievements);
  const howto = createHowto(screens.howto, () => G.skin);
  const missions = createMissions(screens.missions, cb.getSave);
  const ranking = createRanking(screens.ranking, cb.getSave);
  const signal = createSignal(screens.signal, cb.getSave);
  const pauseUi = createPause(screens.pause, G, cb.getSave);
  // Perfil: racha diaria (se cuenta al abrir el juego, como en la V1) y chip del menú
  touchStreak(cb.getSave());
  const pilotChip = () => menuPilot($('[data-menu-pilot]'), cb.getSave(), insignia);
  const profile = createProfile(screens.profile, cb.getSave, { pilotCard, onName: pilotChip });
  const register = createRegister(screens.over, cb.getSave, pilotChip); // credencial tras la 1.ª partida
  pilotChip();
  const persist = () => cb.persist();
  const coin = () => emit('ui');
  const workshop = createWorkshop(screens.workshop, { getSave: cb.getSave, persist, setTrail: cb.setTrail, setPulse: cb.setPulse, setFinish: cb.setFinish, trial: cb.trial, sound: coin });
  const brief = createDayBrief({
    getSave: cb.getSave, persist, sound: coin, setTrail: cb.setTrail,
    go: (name) => actions.open({ dataset: { target: name } }),
    play: (m) => { setMode(m); cb.play(m); },
  });
  let wipeArmed = 0;
  let current = null;
  let look = ''; // nave que se miraba en el hangar al ir al taller
  // Pila de navegación: cada «abrir» apila la pantalla actual y «volver» la desapila.
  // Con una sola variable, Ajustes → Manual → volver → volver se quedaba atrapado en Ajustes.
  const stack = [];
  let navBack = false;

  // ─── Compartir récord · invitar · retos ───
  if (!canShareLinks()) document.body.classList.add('no-share');
  let lastRun = null;
  let challenge = readChallenge();
  let shareCtx = null;
  let table = readTable(cb.getSave()); // tabla de amigos recibida (?senal=)
  const sh = (k) => screens.share.querySelector(`[data-share="${k}"]`);
  function challengeBanner() {
    const el = $('[data-challenge]');
    el.hidden = !challenge && !table;
    el.querySelector('[data-ch="title"]').textContent = t(!table ? 'ch.title' : table.old ? 'sg.oldT' : 'sg.inT', { n: table?.sig.n });
    el.querySelector('[data-ch="go"]').textContent = t(table?.old ? 'sg.today' : 'ch.accept');
    const rows = el.querySelector('[data-ch="rows"]');
    rows.innerHTML = table ? tableRows(table.old ? table.rows : tableOf(cb.getSave(), table.sig.key), 4) : '';
    if (table) {
      const { from, sig, old } = table;
      const now = dailySignal();
      el.querySelector('[data-ch="text"]').textContent = old
        ? t('sg.oldD', { name: table.rows[0].name, score: table.rows[0].score.toLocaleString(), ship: shipOf(now).name, anom: t(`daily.${now.anomaly.id}`) })
        : t('sg.inD', { name: from.name, score: from.score.toLocaleString(), ship: shipOf(sig).name, anom: t(`daily.${sig.anomaly.id}`) });
    } else if (challenge) {
      el.querySelector('[data-ch="text"]').textContent = t('ch.text', { name: challenge.name, score: challenge.score.toLocaleString(), mode: t(`mode.${challenge.mode}`), wave: challenge.wave });
    }
  }
  // «Rescátame» (game/sos.js): auxilio recibido, o aviso de que un amigo rescató tu nave
  let sosIn = readLinks(cb.getSave());
  let told = ''; // rescate del que ya se avisó al amigo
  cb.persist();
  function sosBanner() {
    const el = $('[data-sos]');
    const save = cb.getSave();
    const q = save.eco.sos;
    const th = sosIn?.thanks;
    el.hidden = !th && !q.id;
    el.classList.toggle('is-back', !!th);
    if (sosIn?.note) {
      // la pantalla de carga aún lo taparía: se dice cuando ya no está
      const k = sosIn.note;
      sosIn = null;
      const tell = () => (document.getElementById('boot') ? setTimeout(tell, 400) : toast(t(k)));
      tell();
    }
    if (el.hidden) return false;
    el.querySelector('[data-sos-t]').textContent = t(th ? 'sos.back' : 'sos.in');
    el.querySelector('[data-sos-x]').textContent = th ? t('sos.backText', { name: th.name, ship: th.skin.name }) : t('sos.inText', { name: q.name, ship: getSkin(q.ship).name, n: q.wave });
    el.querySelector('[data-sos-go]').textContent = t(th ? 'sos.claim' : 'sos.go');
    el.querySelector('[data-action="sosDismiss"]').hidden = !!th;
    return true;
  }
  // Panel de compartir de un rescate: 'sos' (pedirlo) o 'thanks' (avisar de que está hecho)
  function sosShare(kind) {
    const save = cb.getSave();
    const d = kind === 'sos' ? askLink(save) : thanksLink(save);
    if (!d) return null;
    if (kind === 'thanks') told = save.eco.tell.id;
    cb.persist();
    return {
      url: d.url, text: t(`sos.text.${kind}`, { ship: d.skin.name, n: d.wave, name: d.name }), title: t(`sos.title.${kind}`), link: t(`sos.link.${kind}`),
      file: 'debris-surge-sos.png', card: () => sosCard(kind, d, save),
    };
  }
  // Señal del día: se comparte la tabla de amigos (con mi mejor marca de esa señal)
  function tableShare(sig) {
    const save = cb.getSave();
    const url = tableLink(save, sig);
    if (!url) return null;
    cb.persist(); // mi código de piloto, si es la primera vez
    const rows = tableOf(save, sig.key);
    const me = rows.find((r) => r.me);
    const goals = goalsOf(sig);
    const tier = me ? tierOf(me.score, goals) : -1;
    const v = { n: sig.n, score: me?.score.toLocaleString(), tier: tier >= 0 ? ` (${tierName(tier)})` : '', name: rows[0].name, top: rows[0].score.toLocaleString() };
    return {
      url, text: t(me ? 'sg.text' : 'sg.textTop', v), title: t('sg.shareT'), link: t('sg.shareL'),
      file: `debris-surge-signal-${sig.n}.png`, card: () => signalCard(sig, rows, tier, save),
    };
  }
  async function openShare(kind) {
    const save = cb.getSave();
    const sig = kind === 'table' ? dailySignal() : kind === 'run' && lastRun?.signal;
    if (kind === 'table' && !tableOf(save, sig.key).length) return;
    const own = kind === 'sos' || kind === 'thanks' || !!sig;
    const S = sig ? tableShare(sig) : own ? sosShare(kind) : null;
    if (own && !S) return;
    const run = kind === 'run' && lastRun ? lastRun : null;
    const url = S ? S.url : run ? challengeUrl(run, save.pilot?.name ?? 'PILOT') : gameUrl();
    if (!url) return;
    const text = S ? S.text : run ? runText(run) : inviteText();
    const ctx = { kind, url, text, blob: null, file: S ? S.file : run ? `debris-surge-${run.score}.png` : 'debris-surge-2.png' };
    shareCtx = ctx;
    sh('title').textContent = S ? S.title : t(run ? 'share.title.run' : 'share.title.invite');
    sh('text').textContent = text;
    sh('linkLbl').textContent = S ? S.link : t(run ? 'share.link.run' : 'share.link.invite');
    sh('url').value = url;
    sh('hint').textContent = '';
    sh('img').removeAttribute('src');
    sh('load').textContent = t('share.loading');
    sh('social').innerHTML = socialLinks(text, url).map(([n, h]) => `<a href="${h}" target="_blank" rel="noopener noreferrer">${n}</a>`).join('');
    if (current && current !== 'share') stack.push(current);
    show('share');
    const cv = S ? await S.card() : run ? await runCard(run, save) : await inviteCard(save, G.skin.id);
    if (shareCtx !== ctx) return;
    sh('img').src = cv.toDataURL('image/png');
    sh('load').textContent = '';
    ctx.blob = await toBlob(cv);
  }
  const hint = (k) => { sh('hint').textContent = t(k); };
  let mode = 'normal';
  // «¡Rango: Piloto! +60» (y la estela que regala, si la hay)
  const rankText = (g) => `${t('rank.up', { name: RANKS[g.rank].n[getLang()] ?? RANKS[g.rank].n.en })} +${scrapTag(g.n)}${g.trails.map((x) => ` · ${t('rank.trail', { name: t(`trail.${x}`) })}`).join('')}`;

  // CABECERA FIJA: al bajar por una pantalla larga la cabecera se queda arriba con el
  // botón de volver. Esta marca le dice al CSS que ya está pegada, para que tape lo que
  // pasa por detrás; arriba del todo no se nota nada y el panel se ve como siempre.
  function stuck(el) {
    if (!el?.classList.contains('screen--section')) return;
    el.classList.toggle('is-stuck', el.scrollTop > 2);
  }
  for (const k in screens) {
    if (screens[k].classList.contains('screen--section')) {
      screens[k].addEventListener('scroll', () => stuck(screens[k]), { passive: true });
    }
  }

  function show(name) {
    // Las pantallas raíz (menú, pausa, fin de partida, juego) vacían la pila salvo al volver
    if (!navBack && (!name || ['menu', 'pause', 'over'].includes(name))) stack.length = 0;
    navBack = false;
    for (const k in screens) screens[k].classList.toggle('is-active', k === name);
    current = name;
    stuck(screens[name]);
    document.body.dataset.screen = name ?? 'game';
    if (name === 'hangar') hangar.open();
    else hangar.close();
    if (name === 'achievements') ach.open();
    if (name === 'howto') {
      howto.open();
      renderAcademy(screens.howto.querySelector('[data-aca]'), cb.getSave(), cb.persist);
    }
    if (name === 'pause') pauseUi.open();
    if (name === 'missions') missions.open();
    if (name === 'ranking') ranking.open(mode);
    if (name === 'signal') signal.open();
    if (name === 'profile') profile.open();
    if (name === 'settings') gfx();
    if (name === 'workshop') {
      workshop.open(look);
      look = '';
    }
    if (name !== 'menu' && brief.isOpen) brief.close();
    if (name === 'settings') screens.settings.scrollTop = 0;
    if (name === 'menu') {
      badge();
      pilotChip();
      challengeBanner();
      lockModes();
      // con un reto o un rescate recibido, la tarjeta no se abre sola
      brief.menu(sosBanner() || !!challenge || !!table);
    }
    if (name === 'archive') arcTab('units');
  }

  const actions = {
    arcTab: (b) => arcTab(b.dataset.tab),
    shareRun: () => openShare('run'),
    shareTable: () => openShare('table'),
    playSignal: () => {
      setMode('daily', true);
      cb.play('daily', true);
    },
    invite: () => openShare('invite'),
    sosAsk: () => openShare('sos'),
    sosThanks: () => openShare('thanks'),
    // tarjeta del menú: ir al rescate, o recoger el premio del amigo que te rescató
    sosGo: () => {
      const th = sosIn?.thanks;
      if (!th) return cb.play('normal');
      sosIn = null;
      const n = claimThanks(cb.getSave(), th);
      persist();
      emit('ui');
      sosBanner();
      brief.menu(true);
      toast(n ? t('sos.claimed', { n }) : t('sos.claimed0'));
    },
    sosDismiss: () => {
      dropSos(cb.getSave());
      persist();
      sosBanner();
    },
    shareNative: async () => {
      const c = shareCtx;
      if (!c) return;
      const r = await nativeShare({ text: c.text, url: c.url, blob: c.blob, file: c.file });
      if (r === 'shared') hint('share.done');
      else if (r === 'unsupported') hint((await copy(`${c.text} ${c.url}`)) ? 'share.copiedAll' : 'share.fail');
    },
    shareDownload: () => {
      if (!shareCtx?.blob) return;
      download(shareCtx.blob, shareCtx.file);
      hint('share.saved');
    },
    shareCopyText: async () => shareCtx && hint((await copy(`${shareCtx.text} ${shareCtx.url}`)) ? 'share.copiedAll' : 'share.fail'),
    shareCopyLink: async () => shareCtx && hint((await copy(shareCtx.url)) ? 'share.copied' : 'share.fail'),
    chAccept: () => {
      if (table) {
        table = null; // aceptada: las marcas de hoy ya están en mi tabla
        $('[data-challenge]').hidden = true;
        actions.playSignal();
        return;
      }
      if (!challenge) return;
      setMode(challenge.mode, true);
      $('[data-challenge]').hidden = true;
      cb.play(challenge.mode, true);
    },
    chDismiss: () => {
      if (table) table = null;
      else challenge = null;
      challengeBanner();
    },
    play: () => cb.play(mode),
    mode: (b) => {
      // modo aún cerrado: dice cómo abrirlo y no cambia la selección
      if (!modeOpen(b.dataset.mode, cb.getSave())) return toast(reqText(b.dataset.mode, true));
      // modo recién abierto: la marca «nuevo» se quita al elegirlo
      const seen = cb.getSave().seen;
      if (!seen.includes(`m:${b.dataset.mode}`)) {
        seen.push(`m:${b.dataset.mode}`);
        persist();
        lockModes();
      }
      setMode(b.dataset.mode);
    },
    open: (b) => {
      if (current && current !== b.dataset.target) stack.push(current);
      look = b.dataset.look ?? '';
      show(b.dataset.target);
    },
    back: () => {
      navBack = true;
      show(stack.pop() ?? (G.phase === 'paused' ? 'pause' : 'menu'));
    },
    pause: cb.pause,
    resume: cb.resume,
    restart: cb.restart,
    quit: cb.quit,
    lang: (b) => { cb.setLang(b.dataset.lang); refresh(); },
    sound: () => { cb.toggleSound(); refresh(); },
    music: () => { cb.toggleMusic(); refresh(); },
    quality: (b) => { cb.setQuality(b.dataset.q); refresh(); },
    opt: (b) => {
      const k = b.dataset.key;
      cb.setOpt(k, b.dataset.val ?? !cb.getSave()[k]);
      refresh();
    },
    playMode: (b) => {
      if (!modeOpen(b.dataset.mode, cb.getSave())) return toast(reqText(b.dataset.mode, true));
      setMode(b.dataset.mode);
      cb.play(mode);
    },
    wipe: (b) => {
      // Dos toques: el primero arma, el segundo (antes de 4 s) borra
      if (Date.now() - wipeArmed < 4000) return cb.wipe();
      wipeArmed = Date.now();
      b.classList.add('is-armed');
      b.querySelector('[data-wipe-label]').textContent = t('set.resetConfirm');
      setTimeout(() => {
        b.classList.remove('is-armed');
        b.querySelector('[data-wipe-label]').textContent = t('set.resetBtn');
      }, 4000);
    },
    howtoDone: () => { cb.howtoDone(); actions.back(); },
    tutorial: () => cb.startTutorial(nextLesson(cb.getSave())),
    lesson: (b) => cb.startTutorial(b.dataset.lesson),
    pick: (b) => hangar.select(b.dataset.id),
    hview: (b) => hangar.view(b.dataset.view),
    equip: () => hangar.equip(),
    trial: () => hangar.trial(),
    // Guardar el clip: hoja de compartir del móvil (TikTok, etc.) o descarga
    saveClip: async (b) => {
      const c = cb.getClip?.();
      if (!c) return;
      b.disabled = true;
      const file = `debris-surge-${c.boss ? 'marana' : `cadena-${c.n}`}.${c.ext}`;
      let done = false;
      if (navigator.share && navigator.canShare) {
        const f = new File([c.blob], file, { type: c.blob.type });
        if (navigator.canShare({ files: [f] })) {
          try {
            await navigator.share({ files: [f] });
            done = true;
          } catch (e) {
            done = e?.name === 'AbortError';
          }
        }
      }
      if (!done) download(c.blob, file);
      toast(t('over.clipDone'));
      b.disabled = false;
    },
    buyFounder: () => hangar.buy(),
    finish: (b) => hangar.finish(b.dataset.fin),
    // Informe: anuncio con recompensa para duplicar la XP de la partida (una vez)
    doubleXp: async (b) => {
      const r = lastRun;
      if (!r?.xp || r.xpDoubled) return;
      b.disabled = true;
      if (await cb.doubleXp(r.xp)) {
        r.xpDoubled = true;
        b.hidden = true;
        const xp = screens.over.querySelector('[data-over="xp"]');
        xp.textContent = `${t('mis.xpRun', { n: r.xp })} · ${t('over.doubleDone', { n: r.xp })}`;
      } else {
        b.disabled = false;
        toast(t('ad.none'));
      }
    },
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    emit('ui');
    actions[b.dataset.action]?.(b);
  });

  // Requisito de un modo cerrado: corto (botón) o largo (aviso)
  function reqText(m, long) {
    const r = modeReq(m) ?? {};
    const k = r.tangles ? 'tangle' : 'games';
    return t(`mode.lock.${k}${long ? '.long' : ''}`, { n: r.games, mode: t(`mode.${m}`) });
  }
  function lockModes() {
    const save = cb.getSave();
    document.querySelectorAll('[data-action="mode"]').forEach((b) => {
      const open = modeOpen(b.dataset.mode, save);
      b.classList.toggle('is-locked', !open);
      const m = b.dataset.mode;
      b.classList.toggle('is-new', open && !!modeReq(m) && (!save.modesAll || hasMark(m)) && !save.best[m] && !save.seen.includes(`m:${m}`));
      b.querySelector('.mode__tag').dataset.x = t('mode.new');
      b.setAttribute('aria-disabled', !open);
      const tag = b.querySelector('.mode__tag');
      if (tag.dataset.orig === undefined) tag.dataset.orig = tag.textContent;
      if (!open) tag.textContent = `🔒 ${reqText(b.dataset.mode)}`;
      else if (b.dataset.mode !== 'daily') tag.textContent = tag.dataset.orig;
    });
  }

  function setMode(m, force = false) {
    if (!force && !modeOpen(m, cb.getSave())) m = 'normal';
    mode = m;
    document.body.dataset.mode = m;
    document.querySelectorAll('[data-action="mode"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const save = cb.getSave();
    // Señal del día: número de la señal en su botón; la descripción dice la nave y la anomalía
    // de hoy, y el récord es el MEJOR DE HOY (cada día empieza de cero)
    const sig = dailySignal();
    const tag = $('[data-daily-tag]');
    if (tag && modeOpen('daily', save)) tag.textContent = `#${sig.n} · ${sig.hoursLeft}h`; // número y horas hasta la próxima señal
    if (m === 'daily') {
      $('[data-mode-desc]').textContent = t('mode.daily.d', { n: sig.n, ship: getSkin(sig.ship).name, anom: t(`daily.${sig.anomaly.id}`) });
      $('[data-best]').textContent = (save.daily.key === sig.key ? save.daily.best : 0).toLocaleString();
    } else {
      $('[data-mode-desc]').textContent = t(`mode.${m}.d`);
      $('[data-best]').textContent = bestText(t, m, save);
    }
    // metas del día (y mi sitio entre amigos): al tocarlas se abre la pantalla de la señal
    const sg = $('[data-signal]');
    sg.hidden = m !== 'daily';
    if (m === 'daily') {
      const best = save.daily.key === sig.key ? save.daily.best : 0;
      const place = canShareLinks() ? placeText(save, sig.key) : '';
      sg.innerHTML = `${goalsRow(best, goalsOf(sig))}<span>${place || nextText(best, goalsOf(sig))}<svg class="i"><use href="#i-arrow"/></svg></span>`;
    }
  }

  const gfx = createGfxView($('[data-gfx-view]'), $('[data-gfx-info]'), cb.getSave);
  function refresh() {
    const save = cb.getSave();
    gfx();
    lockModes();
    setMode(mode);
    pilotChip();
    const mark = (sel, attr, val) => document.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', b.dataset[attr] === val));
    mark('[data-action="lang"]', 'lang', getLang());
    mark('[data-action="quality"]', 'q', save.quality);
    const tog = (b, on) => {
      b.setAttribute('aria-pressed', on);
      const sp = b.querySelector('span');
      if (sp) sp.textContent = t(on ? 'on' : 'off');
    };
    for (const k of ['sound', 'music']) document.querySelectorAll(`[data-action="${k}"]`).forEach((b) => tog(b, save[k]));
    document.querySelectorAll('[data-action="opt"]').forEach((b) => {
      if (b.dataset.val) b.setAttribute('aria-pressed', String(save[b.dataset.key]) === b.dataset.val);
      else tog(b, !!save[b.dataset.key]);
    });
    document.querySelectorAll('[data-range]').forEach((r) => {
      const v = Math.round(save[r.dataset.range] * 100);
      r.value = v;
      r.style.setProperty('--v', `${v}%`);
      $(`[data-range-v="${r.dataset.range}"]`).textContent = `${v}%`;
    });
    badge();
    brief.refresh();
  }

  // Aviso en el botón de Misiones: recompensas por reclamar
  function badge() {
    const n = pendingClaims();
    const el = $('[data-mis-badge]');
    if (el) {
      el.hidden = !n;
      el.textContent = n;
    }
    // expedientes del lore desbloqueados y aún sin leer
    const u = unseenFiles(cb.getSave());
    const lb = $('[data-lore-badge]');
    if (lb) {
      lb.hidden = !u;
      lb.textContent = u;
    }
    // Academia: un punto hasta que se visita, desde la primera partida
    const save = cb.getSave();
    const ab = $('[data-aca-badge]');
    if (ab) ab.hidden = !save.stats.games || save.seen.includes('aca') || save.academy.done.length > 0;
    const dot = $('[data-lore-dot]');
    if (dot) dot.hidden = !u;
  }

  // Archivo: Unidades · Expedientes · Tripulación
  function arcTab(tab) {
    for (const b of document.querySelectorAll('[data-action="arcTab"]')) b.classList.toggle('is-on', b.dataset.tab === tab);
    for (const el of document.querySelectorAll('[data-arc]')) el.hidden = el.dataset.arc !== tab;
    const count = $('[data-count="archive"]');
    const save = cb.getSave();
    if (tab === 'units') buildCatalog($('[data-list="archive"]'), count, save);
    else if (tab === 'files') buildFiles($('[data-arc="files"]'), save, count, badge);
    else buildCrew($('[data-arc="crew"]'), save, count);
    badge();
  }

  document.addEventListener('input', (e) => {
    const r = e.target.closest?.('[data-range]');
    if (!r) return;
    cb.setOpt(r.dataset.range, r.value / 100);
    r.style.setProperty('--v', `${r.value}%`);
    $(`[data-range-v="${r.dataset.range}"]`).textContent = `${r.value}%`;
  });

  function showOver(r) {
    const o = screens.over;
    const f = (k, v) => { o.querySelector(`[data-over="${k}"]`).textContent = v; };
    f('title', t(r.noPulses ? 'over.titleChain' : r.kessler ? 'over.titleKessler' : 'over.title'));
    // La Cacería y Kessler: lo grande es la marca (Marañas o tiempo) y los puntos van abajo
    const mk = hasMark(r.mode);
    f('scoreLbl', t(mk ? `over.mark.${r.mode}` : 'over.score'));
    f('score', mk ? (r.mode === 'hunt' ? r.mark : markText(t, r.mode, r.mark)) : r.score.toLocaleString());
    f('best', mk ? bestText(t, r.mode, cb.getSave()) : r.best.toLocaleString());
    f('waveLbl', t(mk ? 'over.score' : 'over.wave'));
    f('wave', mk ? r.score.toLocaleString() : r.wave);
    // cuánto aguantaste (en Kessler ya es la marca grande)
    const tm = o.querySelector('[data-over="time"]');
    tm.hidden = r.mode === 'kessler';
    tm.textContent = clock(r.time);
    tm.setAttribute('aria-label', `${t('pz.time')} ${clock(r.time)}`);
    f('combo', r.combo);
    f('expelled', r.expelled);
    f('absorbed', r.absorbed);
    o.querySelector('[data-over="record"]').hidden = !r.record;
    const un = o.querySelector('[data-over="unlocked"]');
    un.hidden = !r.unlocked.length;
    un.textContent = [...r.unlocked.map((s) => t('over.unlocked', { name: s.name })), ...(r.modes ?? []).map((m) => t('over.modeOpen', { mode: t(`mode.${m}`) })), ...(r.module ? [t('over.module', { name: r.module })] : [])].join(' · ');
    un.hidden = !un.textContent;
    // Logros conseguidos en esta partida
    const ac = o.querySelector('[data-over="ach"]');
    ac.hidden = !r.ach?.length;
    if (r.ach?.length) {
      const L = getLang();
      ac.innerHTML = `<span class="mono">${t('ach.runNew', { n: r.ach.length })}</span><ul>${r.ach.slice(0, 6).map((a) => `<li>${medal(a, 1, true)}<b>${a.name[L] ?? a.name.en}</b></li>`).join('')}</ul>${r.ach.length > 6 ? `<small class="mono">+${r.ach.length - 6}</small>` : ''}`;
    }
    // compartir: «récord» si lo es · reto recibido: ¿superado?
    lastRun = r;
    f('shareLbl', t(r.record ? 'share.btnRecord' : 'share.btn'));
    const sg = o.querySelector('[data-over="signal"]');
    sg.hidden = !r.signal;
    if (r.signal) {
      const save = cb.getSave();
      const goals = goalsOf(r.signal);
      const got = tierOf(r.score, goals);
      const rows = canShareLinks() ? tableOf(save, r.signal.key) : [];
      sg.innerHTML = `<p class="sg-got${got < 0 ? ' is-none' : ''}" style="--c:${got < 0 ? 'var(--ink-3)' : TIERS[got].col}">${tierIcon(Math.max(0, got), got >= 0)}<span><b>${got < 0 ? t('sg.none') : t('sg.got', { tier: tierName(got) })}</b><small>${nextText(r.score, goals)}</small></span></p>${rows.length > 1 ? `${tableRows(rows, 4)}<small class="sg-place">${placeText(save, r.signal.key)}</small>` : ''}`;
      f('shareLbl', t('sg.sendS'));
    }
    const ch = o.querySelector('[data-over="challenge"]');
    const cr = challengeResult(challenge, r);
    ch.hidden = !cr;
    if (cr) {
      ch.textContent = t(cr.won ? 'ch.won' : 'ch.lost', { name: cr.name, diff: cr.diff.toLocaleString() });
      ch.classList.toggle('is-lost', !cr.won);
    }
    // clip del mejor momento (llega un poco después: la grabación se cierra tras la derrota)
    const cl = o.querySelector('[data-over="clip"]');
    cl.hidden = true;
    clearTimeout(clipT);
    const showClip = () => {
      const c = cb.getClip?.();
      if (!c || lastRun !== r) return;
      cl.hidden = false;
      cl.disabled = false;
      cl.querySelector('span').textContent = t(c.boss ? 'over.clipBoss' : 'over.clip', { n: c.n });
    };
    clipT = setTimeout(showClip, 1600);
    const xp = o.querySelector('[data-over="xp"]');
    xp.hidden = !r.xp;
    xp.textContent = t('mis.xpRun', { n: r.xp });
    // chatarra ganada (abre el taller) y rango nuevo con su premio
    const sc = o.querySelector('[data-over="scrap"]');
    sc.hidden = !r.scrap;
    if (r.scrap) sc.innerHTML = `+${scrapTag(r.scrap)}`;
    const rk = o.querySelector('[data-over="rank"]');
    rk.hidden = !r.rank;
    if (r.rank) rk.innerHTML = rankText(r.rank);
    // anuncio con recompensa: solo si la plataforma lo permite y hubo XP que duplicar
    const dx = o.querySelector('[data-over="dxp"]');
    dx.hidden = !(r.xp > 0 && cb.canRewarded());
    dx.disabled = false;
    // fin de la prueba de una unidad bloqueada
    const tr = o.querySelector('[data-over="trial"]');
    tr.hidden = !r.trial;
    if (r.trial) tr.textContent = t('over.trialEnd', { name: r.trial });
    // El Eco: la nave con la que caíste (o la señal de Okafor) y dónde volverá
    const ec = o.querySelector('[data-over="eco"]');
    ec.hidden = !r.eco;
    if (r.eco) ec.textContent = t(r.eco.first ? 'over.ecoSig' : 'over.eco', { ship: r.eco.name, n: r.eco.at });
    // «Rescátame»: avisar al amigo al que rescataste o, si no, pedir que rescaten la tuya
    const tell = cb.getSave().eco.tell;
    if (tell.id && tell.id === told) tell.id = ''; // ya se le avisó tras la partida anterior
    const tp = o.querySelector('[data-over="told"]');
    tp.hidden = !tell.id;
    if (tell.id) tp.textContent = t('sos.done', { name: tell.name, ship: getSkin(tell.ship).name });
    o.querySelector('[data-action="sosThanks"]').hidden = !tell.id;
    o.querySelector('[data-action="sosAsk"]').hidden = !!tell.id || !r.eco || r.eco.first;
    // por qué terminó y un consejo para la próxima. Cadena: también quedarse sin pulsos
    const wy = o.querySelector('[data-over="why"]');
    const h = r.hits ?? {};
    const hits = (h.planet ?? 0) + (h.ship ?? 0) + (h.overload ?? 0);
    const lost = r.noPulses || r.kessler || hits;
    wy.hidden = !lost;
    if (lost) {
      const top = r.noPulses ? 'pulses' : r.kessler ? 'overload' : ['planet', 'ship', 'overload'].reduce((a, k) => ((h[k] ?? 0) > (h[a] ?? 0) ? k : a), 'planet');
      const parts = ['planet', 'ship', 'overload'].filter((k) => h[k]).map((k) => t(`why.${k}`, { n: h[k] }));
      const head = hits ? t('why.k') : '';
      wy.innerHTML = `${r.noPulses ? `<b>${t('why.pulses')}</b> ` : ''}${head ? `<b>${head}</b> ` : ''}${parts.join(' · ')}<small>${t(`why.tip.${top}`)}</small>`;
    }
    const go = o.querySelector('[data-over="goals"]');
    resetGoals(go);
    renderGoals(go, cb.getSave());
    show('over');
    // medio segundo sin tocar: quien venía pulsando no reinicia ni sale sin querer
    o.style.pointerEvents = 'none';
    setTimeout(() => { o.style.pointerEvents = ''; }, 500);
    register.maybe();
  }

  return {
    show,
    rankUp: (g) => toast(`${t('rank.up', { name: RANKS[g.rank].n[getLang()] ?? RANKS[g.rank].n.en })} · ${t('rank.scrap', { n: g.n })}`),
    showOver,
    // partida cerrada sin perder (salir desde la pausa) o recuperada tras cerrarse el juego
    banked: (r, back) => toast(t(back ? 'run.back' : 'run.saved', { n: r.score.toLocaleString(), s: r.scrap })),
    refresh,
    // las miniaturas de la sección abierta se dibujan una vez: tras perder la gráfica, otra
    repaint() {
      if (current === 'archive') arcTab('units');
      else ({ hangar, howto, workshop, profile })[current]?.open();
      if (current === 'howto') renderAcademy(screens.howto.querySelector('[data-aca]'), cb.getSave(), cb.persist);
    },
    gfx: () => gfx(), // la calidad cambió (a mano o en Automática)
    back() { if (brief.isOpen) return brief.close(); if (current && !['menu', 'over'].includes(current)) actions.back(); },
    tick(rt) {
      // el menú ya no muestra la nave equipada: la skin solo cambia los colores del menú
      if (current === 'hangar') hangar.tick(rt);
    },
    get current() { return current; },
  };
}
