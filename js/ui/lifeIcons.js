// Iconos de vidas del HUD: una miniatura vectorial minimalista de cada skin (vista
// cenital, apuntando hacia arriba). Dos tonos: el color principal de la skin
// (currentColor → --accent) para casco y contorno, y el secundario (--accent-2) para
// motores, núcleos y luces. Clases: b = casco · a = acento · g = cristal · l = solo línea.
const ICONS = {
  // Orbital Recon: casco en diapasón con el núcleo al centro y dos velas de luz sueltas
  recon: `
    <path class="b" d="M10.2 3.2l.7 2.2v2.6h2.2V5.4l.7-2.2 1 1.3v4.1l1.5 2.6-.9 3.6-2.2 4.4h-2.4l-2.2-4.4-.9-3.6 1.5-2.6V4.5z"/>
    <path class="b" d="M6.8 9.6l.5 4.6-2.3.4-.6-3.4zM17.2 9.6l-.5 4.6 2.3.4.6-3.4zM3.4 11.7l.5 2.9-2.6.5zM20.6 11.7l-.5 2.9 2.6.5z"/>
    <circle class="g" cx="12" cy="12" r="2.1"/><circle class="a" cx="12" cy="12" r="1"/>
    <path class="a-l" d="M10.6 20.6q1.4.9 2.8 0M9.9 22.2q2.1 1.1 4.2 0"/>`,
  // Phantom Wraith: aguja partida y dos alas sueltas, con la luz en el canto
  phantom: `
    <path class="b" d="M11.5 2 11.1 7.4 9.4 13.2l.8 5 1 1h1.6l1-1 .8-5-1.7-5.8L12.5 2l-.3 4h-.4z"/>
    <path class="b" d="M8 10v6l-1.8-.3-3 1.2L1.6 18.6l2-3.6zM16 10v6l1.8-.3 3 1.2 1.6 1.7-2-3.6z"/>
    <path class="g" d="M12 7.8l1 3-1 2-1-2z"/>
    <path class="a-l" d="M12 14.4v3.2M10 20.8q.8.6 1.6 0M12.4 20.8q.8.6 1.6 0"/>`,
  // Arc Tempest: lanza, dos raíles sueltos con su arco y alas partidas en dos
  volt: `
    <path class="b" d="M12 3.6l1.3 4.8 2-.6.4 3-1.2 2.2-.2 4.6-1.2 1.8h-2.2l-1.2-1.8-.2-4.6-1.2-2.2.4-3 2 .6z"/>
    <path class="b" d="M7 11.6v3.6l-2-.2.1-2zM4.4 13.8v1.4l-2.6 2.6 1.2-3zM17 11.6v3.6l2-.2-.1-2zM19.6 13.8v1.4l2.6 2.6-1.2-3z"/>
    <path class="a-l" d="M8.8 3.6v3.4M15.2 3.6v3.4M8.8 2.8l1.6.8 1.6-.9 1.6.9 1.6-.8"/>
    <path class="a" d="M11.3 11.4h1.4v1.2h-1.4zM11.3 13.4h1.4v1.2h-1.4zM11.3 15.4h1.4v1.2h-1.4z"/>`,
  // Solar Nova: estrella con cuatro pétalos grandes y cuatro pequeños
  nova: `
    <path class="b" d="M13.9 7.4L15.8 6.8L16.5 3.9L16.1 2.2L14.6 3.1L13.0 5.7zM16.6 13.9L17.2 15.8L20.1 16.5L21.8 16.1L20.9 14.6L18.3 13.0zM10.1 16.6L8.2 17.2L7.5 20.1L7.9 21.8L9.4 20.9L11.0 18.3zM7.4 10.1L6.8 8.2L3.9 7.5L2.2 7.9L3.1 9.4L5.7 11.0zM16.6 10.1L18.1 10.6L18.9 9.9L19.9 8.7L18.4 8.6L17.3 8.7zM13.9 16.6L13.4 18.1L14.1 18.9L15.3 19.9L15.4 18.4L15.3 17.3zM7.4 13.9L5.9 13.4L5.1 14.1L4.1 15.3L5.6 15.4L6.7 15.3zM10.1 7.4L10.6 5.9L9.9 5.1L8.7 4.1L8.6 5.6L8.7 6.7z"/>
    <circle class="l" cx="12" cy="12" r="4"/><circle class="a" cx="12" cy="12" r="2.7"/>`,
  // Golden Titan: monolito dorado, alas en bloque con espolón y dos emisores
  titan: `
    <path class="b" d="M12 2l1.6 1.6 1.7 5.6.3 5.6-1.7 4.4h-3.8l-1.7-4.4.3-5.6 1.7-5.6z"/>
    <path class="b" d="M7.6 9.6 6 9.2l-.5-3-1.2-.7-1.3 2.7.3 6.4 1.4 2.2 2.9-.3zM16.4 9.6l1.6-.4.5-3 1.2-.7 1.3 2.7-.3 6.4-1.4 2.2-2.9-.3z"/>
    <path class="g" d="M12 5.4l1 2.6-1 1.6-1-1.6z"/><circle class="a" cx="12" cy="12.2" r="1"/><circle class="a" cx="12" cy="15.6" r="1"/>
    <path class="a-l" d="M8 20.4q1.2.8 2.4 0M13.6 20.4q1.2.8 2.4 0"/>`,
  // Aurora Prism: cristal central con dos esquirlas y núcleo de luz
  aurora: `
    <path class="b" d="M7 7.5 8.9 12 6.6 17.5 4.4 11.6z"/><path class="b" d="M17 7.5 15.1 12l2.3 5.5 2.2-5.9z"/>
    <path class="b" d="M12 2.5 16 10.5 12 21.5 8 10.5z"/>
    <path class="l" d="M8 10.5h8M12 2.5v19"/>
    <circle class="a" cx="12" cy="10.5" r="1.5"/>`,
  // Swarm Matriarch: nave colmena y seis celdas flotantes
  warden: `
    <path class="b" d="M12 1.8l2 4 1.6 3.8-.4 5.4-1 .8-.6 3.4-1.6 2.6-1.6-2.6-.6-3.4-1-.8-.4-5.4L10 5.8z"/>
    <path class="b" d="M4.6 6.4l2 1.2v2.2l-2 1.2-2-1.2V7.6zM4.6 11.2l2 1.2v2.2l-2 1.2-2-1.2v-2.2zM4.6 16l2 1.2v2.2l-2 1.2-2-1.2v-2.2zM19.4 6.4l2 1.2v2.2l-2 1.2-2-1.2V7.6zM19.4 11.2l2 1.2v2.2l-2 1.2-2-1.2v-2.2zM19.4 16l2 1.2v2.2l-2 1.2-2-1.2v-2.2z"/>
    <path class="a" d="M12 8.6l2 1.2v2.4l-2 1.2-2-1.2V9.8z"/><circle class="g" cx="12" cy="5.6" r=".7"/>`,
  // Chrono Bastion: quilla con cuatro escudos en anillo y el núcleo de tiempo
  chrono: `
    <path class="b" d="M14.6 3.6a9 9 0 0 1 5.8 5.8l-2.3.7a6.6 6.6 0 0 0-4.2-4.2zM20.4 14.6a9 9 0 0 1-5.8 5.8l-.7-2.3a6.6 6.6 0 0 0 4.2-4.2zM9.4 20.4a9 9 0 0 1-5.8-5.8l2.3-.7a6.6 6.6 0 0 0 4.2 4.2zM3.6 9.4a9 9 0 0 1 5.8-5.8l.7 2.3a6.6 6.6 0 0 0-4.2 4.2z"/>
    <path class="b" d="M12 1.6l1.2 3.8-.6 3.2h-1.2l-.6-3.2zM12 22l1.1-2.8-.5-3.6h-1.2l-.5 3.6z"/>
    <circle class="g" cx="12" cy="12" r="3.3"/><path class="a" d="M10.6 9.9h2.8L12 12l1.4 2.1h-2.8L12 12z"/>`,
  // Quantum Void: ojo con su aro inclinado y dos cristales en los polos
  quantum: `
    <ellipse class="a-l" cx="12" cy="12" rx="10" ry="4" transform="rotate(-12 12 12)"/>
    <circle class="b" cx="12" cy="12" r="4"/><circle class="v" cx="12" cy="12" r="2.6"/>
    <path class="a" d="M12 2.6l.9 1.8-.9 2.4-.9-2.4zM12 21.4l.9-1.8-.9-2.4-.9 2.4z"/>`,
  // Seraph Ascendant: alas de luz, cuerpo de cristal y halo
  seraph: `
    <path class="b" d="M11 12.2C8.4 7.4 5 5.6 1.8 6.3 3.6 8 4.6 9.6 5.6 11c-1.6.5-2.6 1.8-3 3.3 3.2-.2 5.8-.9 8.4-2.1z"/>
    <path class="b" d="M13 12.2c2.6-4.8 6-6.6 9.2-5.9-1.8 1.7-2.8 3.3-3.8 4.7 1.6.5 2.6 1.8 3 3.3-3.2-.2-5.8-.9-8.4-2.1z"/>
    <path class="g" d="M12 7.4l1.6 5L12 19l-1.6-6.6z"/>
    <ellipse class="a-l" cx="12" cy="4.6" rx="3" ry="1.1"/>`,
};

// Marca de vida perdida: casco agrietado (se dibuja encima, solo en las vidas perdidas)
const CRACK = '<path class="x" d="M7.5 5.5 11 10.5l-2 2.2 3.6 3.2-1.4 2.4 3.4 2.2"/>';

export function lifeIcon(model) {
  return (ICONS[model] ?? ICONS.recon) + CRACK;
}
