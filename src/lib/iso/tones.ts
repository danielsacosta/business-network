/** Cada tinta: cara de arriba, cara izquierda (+z) y cara derecha (+x). */
export const tones = {
  white: ['#ffffff', '#eaf0ff', '#d3def8'],
  pale: ['#e6edff', '#cddafb', '#b3c5f3'],
  light: ['#b4c7ff', '#9ab3fb', '#7f9cf0'],
  floor: ['#9db6fd', '#7b97ec', '#5f7dd8'],
  blue: ['#4f78ff', '#365ce6', '#2747bf'],
  navy: ['#2c3b78', '#1a2654', '#121b40'],
  dark: ['#1b2549', '#111a38', '#0b122a'],
  hot: ['#ff8f62', '#ff6c3c', '#e25125'],
  peach: ['#ffc9b2', '#ffb294', '#f69a78'],
  glow: ['#fff1ea', '#ffe0d2', '#ffd0bd'],
} satisfies Record<string, [string, string, string]>
export type Tone = keyof typeof tones
