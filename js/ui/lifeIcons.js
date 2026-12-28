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
  // Phantom Wraith: ala delta furtiva, cabina en punta y dos toberas
  phantom: `
    <path class="b" d="M12 2.5 15 11l6.5 6-6-.5-2 3.5h-3l-2-3.5-6 .5L9 11z"/>
    <path class="l" d="M9 11h6M12 13.5v4"/>
    <path class="g" d="M12 6.2 13.4 10h-2.8z"/>
    <path class="a" d="M10.4 19.6h1.2v1.2h-1.2zM12.4 19.6h1.2v1.2h-1.2z"/>
    <circle class="a" cx="3.4" cy="16.9" r=".8"/><circle class="a" cx="20.6" cy="16.9" r=".8"/>`,
  // Arc Tempest: fuselaje-lanza, alas en rayo y arco entre los dos electrodos de la proa
  volt: `
    <path class="b" d="M12.2 8.8 15.6 11.2l4.9 3.4-.6 1.2-2.6-1.2-.9 1.6-2-1.3-.7 1.8-1.3-.9zM11.8 8.8 8.4 11.2l-4.9 3.4.6 1.2 2.6-1.2.9 1.6 2-1.3.7 1.8 1.3-.9z"/>
    <path class="l" d="M9.4 4v5.2M14.6 4v5.2M10.6 8.6h-1.2M13.4 8.6h1.2"/>
    <path class="b" d="M12 3.6l.9 1.6.5 4.4.5 5.8-.5 2.9h-2.8l-.5-2.9.5-5.8.5-4.4z"/>
    <path class="a-l" d="M9.4 3.2l1.1.9 1-.7 1 .7 1-.7 1.1.8"/>
    <circle class="a" cx="9.4" cy="3.3" r=".8"/><circle class="a" cx="14.6" cy="3.3" r=".8"/>
    <path class="a" d="M10.8 17.9h1v1.2h-1zM12.2 17.9h1v1.2h-1z"/>`,
  // Solar Nova: disco solar con ocho rayos y núcleo de plasma
  nova: `
    <path class="b" d="M17.5 10.8L22.5 12L17.5 13.2ZM16.7 15L19.4 19.4L15 16.7ZM13.2 17.5L12 22.5L10.8 17.5ZM9 16.7L4.6 19.4L7.3 15ZM6.5 13.2L1.5 12L6.5 10.8ZM7.3 9L4.6 4.6L9 7.3ZM10.8 6.5L12 1.5L13.2 6.5ZM15 7.3L19.4 4.6L16.7 9Z"/>
    <circle class="b" cx="12" cy="12" r="4.6"/><circle class="a" cx="12" cy="12" r="2.2"/>`,
  // Golden Titan: acorazado con puente, torretas, barquillas y dos motores
  titan: `
    <path class="b" d="M12 1.8 13.6 4.5 14.3 9l4.2 1.5 1 3.5-4.5 1.6.4 3.9L13 21h-2l-2.1-1.5.4-3.9L4.5 14l1-3.5L9.7 9l.7-4.5z"/>
    <path class="l" d="M10.6 5.2 12 4l1.4 1.2M10.2 6.6 12 5.3l1.8 1.3M6.5 12.2h2.2M15.3 12.2h2.2"/>
    <rect class="g" x="10.5" y="8.4" width="3" height="1.9" rx=".5"/>
    <circle class="a" cx="12" cy="13.2" r="1.15"/><path class="l" d="M12 13.2v-2.2"/>
    <path class="a" d="M9.6 19.6h1.5v1.5H9.6zM12.9 19.6h1.5v1.5h-1.5z"/>`,
  // Aurora Prism: cristal central con dos esquirlas y núcleo de luz
  aurora: `
    <path class="b" d="M7 7.5 8.9 12 6.6 17.5 4.4 11.6z"/><path class="b" d="M17 7.5 15.1 12l2.3 5.5 2.2-5.9z"/>
    <path class="b" d="M12 2.5 16 10.5 12 21.5 8 10.5z"/>
    <path class="l" d="M8 10.5h8M12 2.5v19"/>
    <circle class="a" cx="12" cy="10.5" r="1.5"/>`,
  // Swarm Matriarch: casco de proa afilada y dos alas-cubierta en flecha con su pista
  warden: `
    <path class="b" d="M10.4 6.2 15.6 6.2 20.8 7 21.4 9.4 21.2 18.6 19.4 20 14.2 19.4 9.8 19.4 4.6 20 2.8 18.6 2.6 9.4 3.2 7z"/>
    <path class="b" d="M12 2.2 13.8 5 14.8 11 14.4 19 12 21 9.6 19 9.2 11 10.2 5z"/>
    <path class="l" d="M18.2 9v9M5.8 9v9"/>
    <path class="a-l" d="M18.2 10.4v1.2M18.2 13.4v1.2M18.2 16.4v1.2M5.8 10.4v1.2M5.8 13.4v1.2M5.8 16.4v1.2"/>
    <circle class="a" cx="12" cy="10.6" r="1.6"/><circle class="g" cx="12" cy="5.4" r=".8"/>`,
  // Chrono Bastion: disco-reloj con anillo, marcas horarias y manecillas
  chrono: `
    <circle class="b" cx="12" cy="12" r="9"/><circle class="l" cx="12" cy="12" r="5.6"/>
    <path class="l" d="M18.6 12h1.5M17.7 15.3l.9.5M15.3 17.7l.5.9M12 18.6v1.5M8.7 17.7l-.5.9M6.3 15.3l-.9.5M5.4 12H3.9M6.3 8.7l-.9-.5M8.7 6.3l-.5-.9M12 5.4V3.9M15.3 6.3l.5-.9M17.7 8.7l.9-.5"/>
    <path class="a-l" d="M12 12V7.6M12 12l3.1 1.8"/><circle class="a" cx="12" cy="12" r="1"/>`,
  // Quantum Void: singularidad con horizonte de sucesos y anillo de acreción inclinado
  quantum: `
    <ellipse class="a-l" cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-24 12 12)"/>
    <circle class="b" cx="12" cy="12" r="5"/><circle class="v" cx="12" cy="12" r="2.8"/>
    <circle class="a" cx="20.2" cy="8.4" r="1"/>`,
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
