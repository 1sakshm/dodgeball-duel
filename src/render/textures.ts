import * as THREE from 'three';

export const DISPLAY = '"Saira Stencil One", Impact, sans-serif';
export const UI_FONT = '"Saira Semi Condensed", "Arial Narrow", sans-serif';

export function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('2D canvas unavailable');
  return [element, context];
}

/** Alan mark: three rounded bars on an 11x12 grid, drawn at height h. Returns its width. */
export function alanMark(g: CanvasRenderingContext2D, x: number, y: number, h: number, color: string): number {
  const u = h / 12;
  g.fillStyle = color;
  for (const [bx, by, bh] of [[0, 3, 9], [4, 0, 6], [8, 3, 9]]) {
    g.beginPath();
    g.roundRect(x + bx * u, y + by * u, 3 * u, bh * u, 1.5 * u);
    g.fill();
  }
  return 11 * u;
}

/** "made with alan" lockup, centred on (cx, cy): the mark, then the word. */
export function alanLockup(g: CanvasRenderingContext2D, cx: number, cy: number, h: number, color: string, prefix = ''): void {
  g.save();
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const word = `700 ${Math.round(h * 1.15)}px ${UI_FONT}`;
  const small = `500 ${Math.round(h * 0.7)}px ${UI_FONT}`;
  g.font = small;
  const prefixWidth = prefix ? g.measureText(prefix).width + h * 0.45 : 0;
  g.font = word;
  const wordWidth = g.measureText('alan').width;
  const total = prefixWidth + (11 / 12) * h + h * 0.3 + wordWidth;
  let x = cx - total / 2;
  if (prefix) {
    g.font = small;
    g.fillStyle = color;
    g.fillText(prefix, x, cy + h * 0.06);
    x += prefixWidth;
  }
  x += alanMark(g, x, cy - h / 2, h, color) + h * 0.3;
  g.font = word;
  g.fillStyle = color;
  g.fillText('alan', x, cy + h * 0.02);
  g.restore();
}

export function toTexture(element: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const result = new THREE.CanvasTexture(element);
  result.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  result.anisotropy = 8;
  return result;
}

/** Additive radial sprite for flashes, sparks and trails. */
export function glowTexture(): THREE.CanvasTexture {
  const [element, g] = canvas(128, 128);
  const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  return toTexture(element);
}
