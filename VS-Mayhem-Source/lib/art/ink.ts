/**
 * Small drawing vocabulary shared by the stage, portrait inserts and atlas
 * exporter. The canvas origin is the registration point of each character.
 * Paths are authored in local coordinates, all angles are degrees.
 */
export const K = '#0b0713';
export const BONE = '#fff4d5';
export const GOLD = '#ffcc38';
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
export type Point = [number, number];
export type Ctx = CanvasRenderingContext2D;
export const clamp = (n: number, l = 0, h = 1) => Math.max(l, Math.min(h, n));
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export function within(n: number, start: number, end: number) {
  return clamp((n - start) / (end - start));
}
export function ease(v: number) { const f = clamp(v); return f * f * (3 - 2 * f); }
export function out(v: number) { return 1 - (1 - clamp(v)) ** 3; }
export const cycle = (n: number) => n - Math.floor(n);
export function keyed(t: number, ...values: number[]) {
  const phase = clamp(t) * (values.length - 1);
  const a = Math.floor(phase);
  return mix(values[a], values[Math.min(a + 1, values.length - 1)], phase - a);
}
export function localPoint(x: number, y: number, a: number, dx: number, dy: number): Point {
  const cos = Math.cos(a * RAD), sin = Math.sin(a * RAD);
  return [x + cos * dx - sin * dy, y + sin * dx + cos * dy];
}

/** Cap the cache so unbounded clocks and pointer input cannot grow it. */
const cache = new Map<string, Path2D>();
function path(d: string) {
  let entry = cache.get(d);
  if (!entry) {
    entry = new Path2D(d);
    if (cache.size < 2500) cache.set(d, entry);
  }
  return entry;
}

export class Ink {
  constructor(public c: Ctx) {
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }
  p(d: string, fill: string, width = 0, color = K) {
    const shape = path(d);
    if (fill) {
      this.c.fillStyle = fill;
      this.c.fill(shape);
    }
    if (width > 0) {
      this.c.strokeStyle = color;
      this.c.lineWidth = width;
      this.c.stroke(shape);
    }
  }
  s(d: string, width = 3, color = K) { this.p(d, '', width, color); }
  e(x: number, y: number, rx: number, ry: number, fill: string, w = 0, stroke = K, deg = 0) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, Math.abs(rx), Math.abs(ry), deg * RAD, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (w) { c.lineWidth = w; c.strokeStyle = stroke; c.stroke(); }
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color;
    this.c.fillRect(x, y, w, h);
  }
  glow(x: number, y: number, r: number, color: string, strength = 1) {
    const g = this.c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0,7) + '00');
    this.c.save();
    this.c.globalAlpha *= clamp(strength);
    this.c.fillStyle = g;
    this.c.fillRect(x - r, y - r, 2*r, 2*r);
    this.c.restore();
  }
  at(x: number, y: number, deg: number, draw: () => void, sx = 1, sy = sx) {
    this.c.save();
    this.c.translate(x, y);
    if (deg) this.c.rotate(deg * RAD);
    this.c.scale(sx,sy);
    draw();
    this.c.restore();
  }
  clip(d: string, draw: () => void) {
    this.c.save();
    this.c.clip(path(d));
    draw();
    this.c.restore();
  }
  alpha(a: number, draw: () => void) {
    if (a <= 0) return;
    this.c.save();
    this.c.globalAlpha *= clamp(a);
    draw();
    this.c.restore();
  }
}

export type Dir = -1 | 0 | 1 | 2 | 3;
export type Cue = {
  beat: number;     // song beats, includes fractional phase
  dir: Dir;
  age: number;      // ms since last sung syllable
  length?: number;  // optional held note duration
  miss?: boolean;
};
export function idle(beat: number): Cue { return { beat, dir: -1, age: 1e4 }; }
/** Attack, settle, held vowel, recoil. Timing is expressed in milliseconds. */
export function accent(a: Cue, lag = 0) {
  if (a.dir === -1) return 0;
  const t = a.age - lag;
  const tail = Math.max(230, (a.length || 0) + 60);
  if (t < 0) return 0;
  if (t < 90) return keyed(t/90, .65, 1.13, 1);
  if (t < tail) return .94 + .06 * Math.cos((t-90)*.04);
  return keyed((t-tail)/167, .96, .8, .31, -.06, 0);
}
export function bounce(beat: number) {
  return keyed(cycle(beat), 1,.76,.26,.03,0,.015,.018,.08,.3,1);
}
