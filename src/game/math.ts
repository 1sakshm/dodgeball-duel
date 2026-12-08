export const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/** Small deterministic PRNG (mulberry32) so tests and replays are reproducible. */
export class Random {
  private seed: number;
  constructor(seed = Date.now()) { this.seed = seed | 0; }
  next(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let value = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number { return min + (max - min) * this.next(); }
}
