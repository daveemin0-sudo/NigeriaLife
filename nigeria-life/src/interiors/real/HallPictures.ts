import * as THREE from 'three';
import { outsideLight } from './RoomShell';

/**
 * The pictures on the walls of the churches, the mosque and the hotel, drawn once when a room is furnished: leaded glass,
 * tiles of stars, a prayer carpet, gold lettering, a board of prayer times. All of them are drawn here.
 */
const canvasOf = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
};
const kept = new Map<string, THREE.CanvasTexture>();
const once = (name: string, make: () => THREE.CanvasTexture) => kept.get(name) ?? kept.set(name, make()).get(name)!;
/** The same numbers every time */
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Something flat on a wall or the floor: what it is made of, its size, where its middle is, which way it faces */
export function flat(material: THREE.Material, w: number, h: number, x: number, y: number, z: number, turn = 0, rx = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, turn, 0);
  return mesh;
}
/** Painted, woven or tiled: lit by the room */
export const painted = (map: THREE.Texture, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ map, roughness, metalness, alphaTest: 0.4 });
/** Gives its own light */
export const lit = (map: THREE.Texture, colour = 0xffffff) => new THREE.MeshBasicMaterial({ map, color: colour, toneMapped: false });

// ------------------------------------------------------------------ Leaded glass
const arch = (g: CanvasRenderingContext2D, w: number, h: number, inset: number) => {
  const spring = h * 0.3, l = inset, r = w - inset, m = w / 2;
  g.beginPath();
  g.moveTo(l, h - inset);
  g.lineTo(l, spring);
  g.quadraticCurveTo(l, h * 0.1, m, inset);
  g.quadraticCurveTo(r, h * 0.1, r, spring);
  g.lineTo(r, h - inset);
  g.closePath();
};
/** What each window tells of, in simple shapes: the cross, the dove, bread and cup, the lamp and the book */
const TELLS: Array<(g: CanvasRenderingContext2D) => void> = [
  (g) => { g.rect(-7, -46, 14, 96); g.rect(-30, -22, 60, 14); },
  (g) => { g.moveTo(0, 34); g.bezierCurveTo(-16, 16, -12, -2, -4, -6); g.bezierCurveTo(-28, -10, -40, -26, -46, -40); g.bezierCurveTo(-22, -34, -6, -30, 0, -18); g.bezierCurveTo(6, -30, 22, -34, 46, -40); g.bezierCurveTo(40, -26, 28, -10, 4, -6); g.bezierCurveTo(12, -2, 16, 16, 0, 34); },
  (g) => { g.moveTo(-26, -6); g.bezierCurveTo(-24, 20, -10, 22, -5, 24); g.lineTo(-5, 40); g.lineTo(-20, 48); g.lineTo(20, 48); g.lineTo(5, 40); g.lineTo(5, 24); g.bezierCurveTo(10, 22, 24, 20, 26, -6); g.closePath(); g.moveTo(17, -28); g.arc(0, -28, 17, 0, Math.PI * 2); },
  (g) => { g.moveTo(-44, 20); g.quadraticCurveTo(-22, 8, 0, 20); g.quadraticCurveTo(22, 8, 44, 20); g.lineTo(44, 42); g.quadraticCurveTo(22, 30, 0, 42); g.quadraticCurveTo(-22, 30, -44, 42); g.closePath(); g.moveTo(0, -46); g.bezierCurveTo(22, -18, 16, 2, 0, 4); g.bezierCurveTo(-16, 2, -22, -18, 0, -46); },
];
export const leadedGlass = (n: number): THREE.Texture => once(`glass${n % 4}`, () => canvasOf(192, 480, (g) => {
  const [w, h] = [192, 480], roll = dice(97 + n * 31), field = [[212, 62], [350, 58], [150, 42], [226, 55]][n % 4], ground = [[44, 82], [205, 62], [38, 84], [12, 62]][n % 4];
  const lead = (wide: number) => { g.lineWidth = wide; g.strokeStyle = '#14130f'; g.stroke(); };
  const pane = (hue: number, sat: number, light: number) => { g.fillStyle = `hsl(${hue + roll() * 14 - 7} ${sat + roll() * 12 - 6}% ${light + roll() * 16 - 8}%)`; g.fill(); };
  g.fillStyle = '#14130f';
  arch(g, w, h, 0); g.fill(); arch(g, w, h, 4); g.save(); g.clip();
  // The field: diamonds of one colour, no two alike
  for (let j = -1; j < 30; j++) for (let i = -1; i < 9; i++) {
    const x = i * 24 + (j % 2) * 12, y = j * 18;
    g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 12, y); g.lineTo(x, y + 18); g.lineTo(x - 12, y); g.closePath();
    pane(field[0], field[1], 44); lead(1.6);
  }
  // Two rounds down it, leaves between them, and the one that tells
  for (const [cy, r] of [[h * 0.3, 40], [h * 0.84, 40]]) {
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, cy); g.arc(w / 2, cy, r, a, a + Math.PI / 4); g.closePath(); pane(k % 2 ? ground[0] : field[0] + 150, 70, k % 2 ? 62 : 40); lead(2.6); }
    g.beginPath(); g.arc(w / 2, cy, r * 0.42, 0, 7); pane(6, 78, 46); lead(2.6);
    g.beginPath(); g.arc(w / 2, cy, r + 5, 0, 7); lead(4);
  }
  const mid = h * 0.57;
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.arc(w / 2, mid, 74, a, a + Math.PI / 6); g.arc(w / 2, mid, 60, a + Math.PI / 6, a, true); g.closePath(); pane(k % 2 ? 4 : 44, 78, k % 2 ? 42 : 58); lead(2.4); }
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, mid); g.arc(w / 2, mid, 59, a, a + Math.PI / 8); g.closePath(); pane(ground[0], ground[1], 60 + (k % 2) * 10); lead(1.2); }
  g.save(); g.translate(w / 2, mid); g.scale(0.94, 0.94); g.beginPath(); TELLS[n % 4](g); g.fillStyle = ['#7a1420', '#f6f4ea', '#8a1a24', '#1d3f7a'][n % 4]; g.fill(); lead(3.4); g.restore();
  // The border: short lengths, red and blue and gold by turns
  for (let y = h; y > h * 0.27; y -= 26) for (const s of [0, 1]) { g.beginPath(); g.rect(s ? w - 17 : 4, y - 26, 13, 26); pane([4, 218, 44][Math.round(y / 26) % 3], 74, 46); lead(2.2); }
  g.restore();
  arch(g, w, h, 17); lead(2.6); arch(g, w, h, 3); lead(7);
  for (const y of [0.18, 0.44, 0.7, 0.96]) { g.fillStyle = '#14130f'; g.fillRect(0, h * y, w, 3); }
}));

/** A round window over a church's door: twelve petals of glass about a small cross */
export const roseGlass = (): THREE.Texture => once('rose', () => canvasOf(384, 384, (g) => {
  const roll = dice(59), c = 192, turn = Math.PI * 2;
  const lead = (wide: number) => { g.lineWidth = wide; g.strokeStyle = '#14130f'; g.stroke(); };
  const pane = (hue: number, sat: number, light: number) => { g.fillStyle = `hsl(${hue + roll() * 12 - 6} ${sat}% ${light + roll() * 14 - 7}%)`; g.fill(); };
  const ring = (r0: number, r1: number, n: number, colour: (k: number) => [number, number, number], wide: number, off = 0) => { for (let k = 0; k < n; k++) { const a = ((k + off) / n) * turn, b = a + turn / n; g.beginPath(); g.arc(c, c, r1, a, b); g.arc(c, c, r0, b, a, true); g.closePath(); pane(...colour(k)); lead(wide); } };
  g.beginPath(); g.arc(c, c, 191, 0, 7); g.fillStyle = '#14130f'; g.fill();
  ring(160, 186, 48, (k) => ([[4, 74, 44], [218, 72, 44], [44, 80, 56]] as Array<[number, number, number]>)[k % 3], 2);
  ring(64, 158, 24, (k) => (k % 2 ? [216, 74, 40] : [222, 66, 52]), 2);
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * turn; g.save(); g.translate(c, c); g.rotate(a);
    for (const [w, h, s, l] of [[20, k % 2 ? 2 : 350, 76, 46], [10, 46, 84, 62]] as const) { g.beginPath(); g.moveTo(66, 0); g.bezierCurveTo(88, -w * 1.5, 140, -w * 1.3, 152, 0); g.bezierCurveTo(140, w * 1.3, 88, w * 1.5, 66, 0); g.closePath(); pane(h, s, l); lead(2.6); }
    g.restore();
    g.beginPath(); g.arc(c + Math.cos(a + turn / 24) * 140, c + Math.sin(a + turn / 24) * 140, 10, 0, 7); pane(140, 46, 46); lead(2.4);
  }
  ring(44, 64, 16, (k) => (k % 2 ? [44, 82, 58] : [4, 74, 44]), 2.4);
  g.beginPath(); g.arc(c, c, 43, 0, 7); pane(46, 84, 74); lead(4);
  g.beginPath(); g.rect(c - 6, c - 32, 12, 64); g.rect(c - 22, c - 16, 44, 12); g.fillStyle = '#8a1a24'; g.fill();
  for (const r of [44, 64, 159, 188]) { g.beginPath(); g.arc(c, c, r, 0, 7); lead(5); }
}));

// ------------------------------------------------------------------ The mosque
/** Eight-pointed stars and the crosses between them, in glazed tile; drawn to be repeated */
export const starTiles = (): THREE.Texture => once('stars', () => {
  const map = canvasOf(256, 256, (g) => {
    const roll = dice(41), glaze = (c: string) => { g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#efe6cf'; g.stroke(); };
    g.fillStyle = '#1b6a52'; g.fillRect(0, 0, 256, 256);
    for (const cx of [0, 128, 256]) for (const cy of [0, 128, 256]) {
      const star = (r: number) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + Math.PI / 8 * 0, q = i % 2 ? r * 0.765 : r; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); };
      star(64); glaze((cx + cy) % 256 ? '#245f9a' : '#e7d9b2'); star(40); glaze((cx + cy) % 256 ? '#e7d9b2' : '#1b6a52'); star(18); glaze('#c9982f');
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${roll() > 0.5 ? '255,255,255' : '0,0,0'},0.05)`; g.fillRect(roll() * 256, roll() * 256, 2 + roll() * 20, 2); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
});
/** The carpet, a place for each to pray: 0.75 m by 1.4 m of it, its arch towards the front */
export const prayerCarpet = (): THREE.Texture => once('carpet', () => {
  const map = canvasOf(192, 360, (g) => {
    const roll = dice(23), [w, h] = [192, 360];
    g.fillStyle = '#7a1b22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8b76a'; g.fillRect(0, h - 15, w, 15); g.fillStyle = '#123f2c'; g.fillRect(0, h - 11, w, 7);
    const niche = (i: number, c: string) => { g.beginPath(); g.moveTo(20 + i, h - 28 - i); g.lineTo(20 + i, 118 + i * 0.4); g.quadraticCurveTo(22 + i, 62 + i, w / 2, 24 + i * 1.5); g.quadraticCurveTo(w - 22 - i, 62 + i, w - 20 - i, 118 + i * 0.4); g.lineTo(w - 20 - i, h - 28 - i); g.closePath(); g.fillStyle = c; g.fill(); };
    niche(0, '#d8b76a'); niche(4, '#14492f'); niche(13, '#c9a557'); niche(16, '#17553a');
    g.strokeStyle = '#d8b76a'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 58); g.lineTo(w / 2, 92); g.stroke();
    g.fillStyle = '#e6cb85'; g.beginPath(); g.moveTo(w / 2, 90); g.quadraticCurveTo(w / 2 + 18, 112, w / 2, 132); g.quadraticCurveTo(w / 2 - 18, 112, w / 2, 90); g.fill();
    for (const y of [172, 222, 272]) { g.save(); g.translate(w / 2, y); g.fillStyle = y === 222 ? '#8f2a2c' : '#c9a557'; for (const a of [0, Math.PI / 4]) { g.save(); g.rotate(a); g.fillRect(-13, -13, 26, 26); g.restore(); } g.fillStyle = '#17553a'; g.fillRect(-6, -6, 12, 12); g.restore(); }
    for (const x of [8, w - 8]) for (let y = 14; y < h - 20; y += 24) { g.fillStyle = '#d8b76a'; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore(); }
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(${roll() > 0.5 ? '255,240,210' : '0,0,0'},${0.03 + roll() * 0.07})`; g.fillRect(x, y, 3, 2); }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
});
/** Gold letters on deep green in a ring */
export const roundel = (word: string): THREE.Texture => once(`roundel ${word}`, () => canvasOf(256, 256, (g) => {
  const disc = (r: number, c: string) => { g.beginPath(); g.arc(128, 128, r, 0, 7); g.fillStyle = c; g.fill(); };
  disc(127, '#3a2a10'); disc(125, '#d8ae4c'); disc(114, '#0d3a28'); disc(108, '#d8ae4c'); disc(106, '#0f4630');
  g.fillStyle = '#f0cf7a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.font = '700 84px "Noto Naskh Arabic", "Noto Sans Arabic", "Geeza Pro", "Traditional Arabic", serif';
  g.fillText(word, 128, 132, 190);
}));
/** The times of the five prayers, in red lights, and the time now over them. `now` gives the hour */
export function prayerClock(now: () => number): THREE.Mesh {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [224, 288];
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const TIMES: Array<[string, string, number]> = [['FAJR', '05:30', 5.5], ['ZUHR', '13:00', 13], ['ASR', '16:00', 16], ['MAGHRIB', '18:45', 18.75], ['ISHA', '20:00', 20], ['JUMAT', '13:00', 99]];
  let shown = -1;
  const draw = () => {
    const hour = ((now() % 24) + 24) % 24, minute = Math.floor(hour * 60);
    if (Math.floor(minute / 5) === shown) return;
    shown = Math.floor(minute / 5);
    const g = canvas.getContext('2d')!, next = TIMES.findIndex(([, , at]) => at < 90 && at > hour);
    g.fillStyle = '#0a0506'; g.fillRect(0, 0, 224, 288);
    g.textBaseline = 'middle';
    g.font = '700 60px "Courier New", monospace'; g.textAlign = 'center'; g.fillStyle = '#ff3b2f';
    g.fillText(`${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((shown * 5) % 60)).padStart(2, '0')}`, 112, 42);
    TIMES.forEach(([name, at], i) => {
      const y = 96 + i * 33;
      g.font = '700 22px "Courier New", monospace';
      g.fillStyle = i === (next < 0 ? 0 : next) ? '#ffe14a' : '#39e07a'; g.textAlign = 'left'; g.fillText(name, 14, y);
      g.fillStyle = i === (next < 0 ? 0 : next) ? '#ffe14a' : '#ff5a3c'; g.textAlign = 'right'; g.fillText(at, 210, y);
    });
    map.needsUpdate = true;
  };
  draw();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.08), lit(map));
  mesh.onBeforeRender = draw;
  return mesh;
}

// ------------------------------------------------------------------ Boards and letters
export interface Lettering { ground: string; ink: string; edge?: string; font?: string; w?: number; h?: number; sizes?: number[]; lit?: boolean }
/** Words on a board, a line each, the first the largest */
export const board = (lines: string[], { ground, ink, edge, font = 'Georgia, "Times New Roman", serif', w = 640, h = 160, sizes }: Lettering): THREE.Texture => canvasOf(w, h, (g) => {
  g.fillStyle = ground; g.fillRect(0, 0, w, h);
  if (edge) { g.strokeStyle = edge; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); }
  const size = sizes ?? lines.map((_, i) => (i ? h * 0.16 : h * 0.36)), all = size.reduce((s, v) => s + v * 1.3, 0);
  let y = (h - all) / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  lines.forEach((line, i) => { g.font = `${i ? 400 : 700} ${size[i]}px ${font}`; g.fillText(line, w / 2, y + size[i] * 0.65, w - 40); y += size[i] * 1.3; });
});
/** A woven rug, 5.3 m by 3.7 m: borders within borders, a medallion, sprigs all over its field */
export const rug = (): THREE.Texture => once('rug', () => canvasOf(636, 444, (g) => {
  const roll = dice(37), [w, h] = [636, 444];
  g.fillStyle = '#e4d6b4'; g.fillRect(0, 0, w, h);
  for (let y = 1; y < h; y += 5) { g.fillStyle = '#b9a67c'; g.fillRect(0, y, 9, 2); g.fillRect(w - 9, y, 9, 2); }
  const frame = (i: number, c: string) => { g.fillStyle = c; g.fillRect(i + 8, i, w - 16 - i * 2, h - i * 2); };
  frame(0, '#1d2f4a'); frame(8, '#c7a35a'); frame(11, '#7c2a26'); frame(48, '#c7a35a'); frame(51, '#1d2f4a'); frame(60, '#e4d6b4'); frame(64, '#8a302a');
  const flower = (x: number, y: number, r: number, c: string[], turn = 0) => { g.save(); g.translate(x, y); g.rotate(turn); for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.24, r * 0.42, 0, 0, 7); g.fillStyle = c[i % 2]; g.fill(); } g.beginPath(); g.arc(0, 0, r * 0.26, 0, 7); g.fillStyle = c[2]; g.fill(); g.restore(); };
  const leaf = (x: number, y: number, turn: number, r: number, c: string) => { g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.5, -r * 0.5, 0, -r * 1.3); g.quadraticCurveTo(-r * 0.5, -r * 0.5, 0, 0); g.fillStyle = c; g.fill(); g.restore(); };
  // The wide border: a flower and two leaves, over and over
  for (let i = 0; i < 15; i++) for (const y of [30, h - 30]) { const x = 50 + i * 38.3; flower(x, y, i % 2 ? 11 : 15, ['#e4d6b4', '#c7a35a', '#1d2f4a']); leaf(x + 19, y + 6, 0.9, 8, '#4f6a4a'); leaf(x + 19, y - 4, 2.4, 8, '#4f6a4a'); }
  for (let i = 1; i < 10; i++) for (const x of [38, w - 38]) { const y = 30 + i * 38.4; flower(x, y, i % 2 ? 11 : 15, ['#e4d6b4', '#c7a35a', '#1d2f4a']); }
  // The field
  for (let j = 0; j < 9; j++) for (let i = 0; i < 15; i++) { const x = 92 + i * 32.3 + (j % 2) * 16, y = 86 + j * 34; if (x > w - 84) continue; flower(x, y, 7, [['#e4d6b4', '#c7a35a'], ['#7f9ab0', '#e4d6b4']][(i + j) % 2].concat('#1d2f4a')); leaf(x, y + 8, 2.6, 8, '#5d7a50'); leaf(x, y + 8, 3.7, 8, '#5d7a50'); }
  // The medallion, and its quarters in the corners
  const medal = (x: number, y: number, r: number) => { for (const [f, c] of [[1, '#c7a35a'], [0.96, '#1d2f4a'], [0.7, '#c7a35a'], [0.67, '#e4d6b4'], [0.42, '#7c2a26']] as const) { g.beginPath(); for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, q = r * f * (1 + 0.1 * Math.cos(a * 8)); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q * 1.35, y + Math.sin(a) * q); } g.fillStyle = c; g.fill(); } for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; flower(x + Math.cos(a) * r * 1.13, y + Math.sin(a) * r * 0.84, 9, ['#e4d6b4', '#c7a35a', '#8a302a'], a); } for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; leaf(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.46, a + Math.PI / 2, 14, '#4f6a4a'); } flower(x, y, r * 0.36, ['#e4d6b4', '#c7a35a', '#1d2f4a']); };
  g.save(); g.beginPath(); g.rect(72, 64, w - 144, h - 128); g.clip(); for (const x of [72, w - 72]) for (const y of [64, h - 64]) medal(x, y, 62); medal(w / 2, h / 2, 104); g.restore();
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(${roll() > 0.5 ? '255,244,220' : '0,0,0'},${0.02 + roll() * 0.08})`; g.fillRect(x, y, 4, 1); }
}));
/** What hangs in the lobby: the lagoon at evening with its canoes, and two of cloth and calabashes */
export const painting = (n: number): THREE.Texture => once(`painting${n}`, () => canvasOf(384, 304, (g) => {
  const roll = dice(211 + n * 17), [w, h] = [384, 304];
  const daub = (x: number, y: number, r: number, c: string, lean = 0) => { g.save(); g.translate(x, y); g.rotate(lean); g.fillStyle = c; g.fillRect(-r, -r * 0.22, r * 2, r * 0.44); g.restore(); };
  if (n === 0) {
    for (let y = 0; y < h; y += 5) for (let i = 0; i < 16; i++) { const t = y / h, up = t < 0.5; daub(roll() * w, y, 14 + roll() * 26, up ? `hsl(${24 + t * 46 + roll() * 10} ${72 - t * 20}% ${46 + t * 48}%)` : `hsl(${200 - (1 - t) * 60 + roll() * 14} ${34 + roll() * 18}% ${30 + (1 - t) * 46}%)`, (roll() - 0.5) * 0.2); }
    g.beginPath(); g.arc(250, 120, 22, 0, 7); g.fillStyle = '#fbe9b4'; g.fill(); for (let y = 158; y < 292; y += 9) daub(250 + (roll() - 0.5) * 26, y, 10 + roll() * 16, '#f4cf86');
    for (let i = 0; i < 30; i++) { const x = i * 13.4; g.fillStyle = '#5a3f44'; g.fillRect(x, 150 - 10 - roll() * 22, 11, 24); }
    for (const [x, y, s] of [[110, 226, 1], [286, 196, 0.6], [210, 268, 1.25]]) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#2a1a14'; g.beginPath(); g.moveTo(-58, -8); g.quadraticCurveTo(0, 16, 58, -8); g.quadraticCurveTo(0, 6, -58, -8); g.fill(); g.fillRect(8, -40, 8, 38); g.beginPath(); g.arc(12, -46, 6, 0, 7); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#2a1a14'; g.beginPath(); g.moveTo(22, -52); g.lineTo(34, 22); g.stroke(); g.restore(); }
  } else {
    g.fillStyle = n === 1 ? '#e9dcc0' : '#20344c'; g.fillRect(0, 0, w, h); const set = n === 1 ? ['#b5482a', '#1f3f5c', '#d79a35', '#4f6a4a', '#2a1a14'] : ['#e9dcc0', '#d79a35', '#b5482a', '#7f9ab0', '#f4efe2'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = i * 77, y = j * 76, c = set[(i * 2 + j) % 5], d = set[(i + j * 3 + 1) % 5]; g.fillStyle = c; g.fillRect(x + 4, y + 4, 69, 68); g.save(); g.translate(x + 38, y + 38); g.fillStyle = d; g.strokeStyle = d; g.lineWidth = 5; const kind = (i + j * 2) % 4; if (kind === 0) for (let r = 30; r > 4; r -= 11) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } else if (kind === 1) { for (let k = -2; k < 3; k++) { g.beginPath(); g.moveTo(-30, k * 12 - 5); for (let z = 0; z < 5; z++) g.lineTo(-30 + (z + 1) * 12, k * 12 + (z % 2 ? -5 : 5)); g.stroke(); } } else if (kind === 2) { g.rotate(Math.PI / 4); g.fillRect(-20, -20, 40, 40); g.fillStyle = c; g.fillRect(-9, -9, 18, 18); } else { g.beginPath(); g.ellipse(0, 8, 24, 20, 0, 0, 7); g.fill(); g.fillRect(-7, -28, 14, 24); } g.restore(); }
    for (let i = 0; i < 2600; i++) daub(roll() * w, roll() * h, 2 + roll() * 7, `rgba(${roll() > 0.5 ? '255,246,224' : '30,16,6'},0.08)`, roll() * 3);
  }
}));
/** Onyx, with a lamp behind it */
export const onyx = (): THREE.Texture => once('onyx', () => canvasOf(160, 352, (g) => {
  const roll = dice(61), ground = g.createLinearGradient(0, 0, 160, 352);
  for (const [at, c] of [[0, '#e8b667'], [0.3, '#f3d094'], [0.55, '#dca04e'], [0.8, '#f0c880'], [1, '#d99a48']] as const) ground.addColorStop(at, c);
  g.fillStyle = ground; g.fillRect(0, 0, 160, 352);
  for (let i = 0; i < 46; i++) {
    const y0 = roll() * 420 - 40, lean = 60 + roll() * 60; g.beginPath(); g.moveTo(-10, y0);
    for (let x = 0; x <= 170; x += 17) g.lineTo(x, y0 - (x / 170) * lean + Math.sin(x * 0.05 + i) * 9 + (roll() - 0.5) * 7);
    g.strokeStyle = ['rgba(150,78,24,0.28)', 'rgba(255,240,206,0.34)', 'rgba(196,118,44,0.26)'][i % 3]; g.lineWidth = 1 + roll() * 13; g.stroke();
  }
  for (let i = 0; i < 9; i++) { let [x, y] = [roll() * 160, roll() * 352]; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += 10 + roll() * 12; y -= roll() * 16 - 4; g.lineTo(x, y); } g.strokeStyle = 'rgba(112,52,14,0.5)'; g.lineWidth = 1.2; g.stroke(); }
  const fall = g.createRadialGradient(80, 176, 40, 80, 176, 220); fall.addColorStop(0, 'rgba(255,246,220,0.3)'); fall.addColorStop(1, 'rgba(60,24,0,0.36)'); g.fillStyle = fall; g.fillRect(0, 0, 160, 352);
}));
/** What is on the great screen behind a church's stage: light breaking out behind a cross, drifting slowly */
export function worshipScreen(w: number, h: number, words: [string, string]): THREE.Group {
  const rays = canvasOf(512, 160, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#0b0f3a'); sky.addColorStop(0.55, '#3b1f78'); sky.addColorStop(0.8, '#c2477a'); sky.addColorStop(1, '#f2a24e'); g.fillStyle = sky; g.fillRect(0, 0, 512, 160);
    g.globalCompositeOperation = 'lighter'; const roll = dice(83);
    for (let i = 0; i < 34; i++) { const a = -Math.PI + (i / 33) * Math.PI, d = 0.018 + roll() * 0.05; const ray = g.createRadialGradient(256, 150, 6, 256, 150, 330); ray.addColorStop(0, `rgba(255,214,140,${0.1 + roll() * 0.2})`); ray.addColorStop(1, 'rgba(255,190,140,0)'); g.fillStyle = ray; g.beginPath(); g.moveTo(256, 150); g.lineTo(256 + Math.cos(a - d) * 400, 150 + Math.sin(a - d) * 400); g.lineTo(256 + Math.cos(a + d) * 400, 150 + Math.sin(a + d) * 400); g.fill(); }
    for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(roll() * 512, roll() * 160, 1 + roll() * 5, 0, 7); g.fillStyle = `rgba(255,226,180,${0.04 + roll() * 0.12})`; g.fill(); }
  });
  const text = canvasOf(768, 240, (g) => {
    g.clearRect(0, 0, 768, 240); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(10,6,40,0.8)'; g.shadowBlur = 16; g.fillStyle = '#ffffff';
    g.font = '800 66px Inter, Arial, sans-serif'; g.fillText(words[0], 384, 46, 700); g.font = '600 27px Inter, Arial, sans-serif'; g.fillText(words[1], 384, 96, 700); g.globalAlpha = 0.9; g.fillRect(377, 122, 14, 106); g.fillRect(352, 150, 64, 14);
  });
  const group = new THREE.Group();
  const back = flat(lit(rays, 0xd0d0d8), w, h, 0, 0, 0);
  const uv = back.geometry.getAttribute('uv'), start = performance.now();
  rays.repeat.set(0.86, 0.9); rays.offset.set(0.07, 0.05);
  back.onBeforeRender = () => { const t = (performance.now() - start) / 1000; rays.offset.set(0.07 + 0.06 * Math.sin(t * 0.21), 0.05 + 0.045 * Math.sin(t * 0.33)); };
  uv.needsUpdate = true;
  const front = flat(new THREE.MeshBasicMaterial({ map: text, transparent: true, depthWrite: false, toneMapped: false }), h * 3.2, h, 0, 0, 0.012);
  group.add(back, front);
  return group;
}

/** The floor of a pool, 6 m by 3.6 m: small glass tiles, two dark lanes, and the light the water throws on it */
export const poolFloor = (): THREE.Texture => once('pool', () => canvasOf(900, 540, (g) => {
  const roll = dice(173), [w, h] = [900, 540], t = 12;
  g.fillStyle = '#bfe6ea'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < h / t; j++) for (let i = 0; i < w / t; i++) { const lane = (j > 10 && j < 15) || (j > 29 && j < 34), edge = i < 4 || i > w / t - 5; g.fillStyle = lane && !edge ? `hsl(${206 + roll() * 8} 62% ${30 + roll() * 7}%)` : `hsl(${186 + roll() * 9} ${48 + roll() * 10}% ${52 + roll() * 9}%)`; g.fillRect(i * t + 0.8, j * t + 0.8, t - 1.6, t - 1.6); }
  // Ripples of light: a net of soft bright lines, its cells drawn out by the water's movement
  const point = (i: number, j: number): [number, number] => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, r = Math.sin(i * 269.5 + j * 183.3) * 43758.5453; return [(i + (s - Math.floor(s)) * 0.8) * 62 - 40, (j + (r - Math.floor(r)) * 0.8) * 50 - 40]; };
  g.lineCap = 'round';
  for (const [wide, alpha] of [[9, 0.1], [4, 0.16], [1.6, 0.34]]) { g.strokeStyle = `rgba(240,255,255,${alpha})`; g.lineWidth = wide; for (let j = 0; j < 13; j++) for (let i = 0; i < 17; i++) for (const [a, b] of [[1, 0], [0, 1]]) { const p = point(i, j), q = point(i + a, j + b); g.beginPath(); g.moveTo(...p); g.quadraticCurveTo((p[0] + q[0]) / 2 + (b ? 14 : 0), (p[1] + q[1]) / 2 + (a ? 12 : 0), ...q); g.stroke(); } }
  const deep = g.createLinearGradient(0, 0, w, 0); deep.addColorStop(0, 'rgba(6,60,96,0.34)'); deep.addColorStop(0.7, 'rgba(6,60,96,0)'); g.fillStyle = deep; g.fillRect(0, 0, w, h);
}));
/** Words bent out of a lit tube, their light on the wall behind them */
export const neon = (word: string, colour: string, font = 'italic 600 150px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive'): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasOf(768, 256, (g) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.lineJoin = 'round';
  g.shadowColor = colour; g.strokeStyle = colour;
  for (const [blur, wide] of [[46, 10], [20, 8]]) { g.shadowBlur = blur; g.lineWidth = wide; g.strokeText(word, 384, 132, 720); }
  g.shadowBlur = 6; g.fillStyle = '#fff6ea'; g.fillText(word, 384, 132, 720);
}) });

// ------------------------------------------------------------------ Light from outside
/** Plain daylight behind a screen or through glass, as bright as it is out there */
export const daylight = (): THREE.MeshBasicMaterial => {
  const material = new THREE.MeshBasicMaterial({ map: once('daylight', () => canvasOf(8, 64, (g) => { const sky = g.createLinearGradient(0, 0, 0, 64); sky.addColorStop(0, '#cfe3f2'); sky.addColorStop(0.7, '#f4f3ea'); sky.addColorStop(1, '#d9d3bd'); g.fillStyle = sky; g.fillRect(0, 0, 8, 64); })), fog: false });
  material.color = outsideLight;
  return material;
};
/** The hotel's garden through the glass by its pool: lawn, palms and hibiscus, soft as things are behind a window */
export const garden = (): THREE.MeshBasicMaterial => {
  const material = new THREE.MeshBasicMaterial({ map: once('garden', () => canvasOf(768, 360, (g) => {
    const roll = dice(149), [w, h] = [768, 360], sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#a9c8e6'); sky.addColorStop(1, '#eef3ef'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.filter = 'blur(3px)';
    for (const [y, c, n] of [[196, 124, 90], [226, 112, 110], [252, 104, 120]] as const) for (let i = 0; i < n; i++) { const x = roll() * w, r = 14 + roll() * 22; g.beginPath(); g.ellipse(x, y + roll() * 26, r, r * 0.8, 0, 0, 7); g.fillStyle = `hsl(${c - 18 + roll() * 20} ${26 + roll() * 20}% ${(252 - y) * 0.28 + 22 + roll() * 14}%)`; g.fill(); }
    for (const [x, y, s] of [[90, 268, 1.1], [300, 262, 0.85], [470, 272, 1.25], [690, 264, 0.95]]) {
      g.strokeStyle = '#6a5a44'; g.lineWidth = 9 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8 * s, y - 90 * s, x - 4 * s, y - 160 * s); g.stroke();
      for (let i = 0; i < 13; i++) { const a = -Math.PI + (i / 12) * Math.PI + (roll() - 0.5) * 0.2, l = (62 + roll() * 20) * s, [tx, ty] = [x - 4 * s + Math.cos(a) * l, y - 160 * s + Math.sin(a) * l * 0.55 + 22 * s]; g.strokeStyle = `hsl(${88 + roll() * 26} 36% ${26 + roll() * 16}%)`; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(x - 4 * s, y - 160 * s); g.quadraticCurveTo(x - 4 * s + Math.cos(a) * l * 0.6, y - 160 * s + Math.sin(a) * l * 0.8, tx, ty); g.stroke(); }
    }
    const lawn = g.createLinearGradient(0, 262, 0, h); lawn.addColorStop(0, '#7f9a52'); lawn.addColorStop(1, '#5d8038'); g.fillStyle = lawn; g.fillRect(0, 270, w, h - 270);
    for (let i = 0; i < 70; i++) { const x = roll() * w; g.beginPath(); g.ellipse(x, 274 + roll() * 10, 12 + roll() * 12, 9, 0, 0, 7); g.fillStyle = `hsl(${100 + roll() * 20} 34% ${24 + roll() * 12}%)`; g.fill(); if (i % 2) { g.beginPath(); g.arc(x + roll() * 10, 270 + roll() * 8, 3.4, 0, 7); g.fillStyle = ['#d6336c', '#f08a24', '#f4f0e8'][i % 3]; g.fill(); } }
    g.fillStyle = '#cfc4ac'; g.fillRect(0, 318, w, 16);
  })), fog: false });
  material.color = outsideLight;
  return material;
};
/** Coloured glass: by day the sun is in it, after dark only the lamps within */
export const glassLight = (map: THREE.Texture): THREE.MeshBasicMaterial => {
  const material = new THREE.MeshBasicMaterial({ map, fog: false, alphaTest: 0.5 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sun = { value: outsideLight };
    shader.fragmentShader = `uniform vec3 sun;\n${shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.3 + 0.95 * sun;')}`;
  };
  return material;
};
