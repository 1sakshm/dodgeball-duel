import * as THREE from 'three';

export const DISPLAY = '"Lilita One", "Arial Rounded MT Bold", Impact, sans-serif';
export const UI_FONT = '"Rubik", "Helvetica Neue", Arial, sans-serif';

export function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('2D canvas unavailable');
  return [element, context];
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
