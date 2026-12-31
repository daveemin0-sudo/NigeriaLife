// adverts.mjs  the fourteen adverts on Lagos's hoardings, on one sheet: made-up names, the game's own people and cars
//   node adverts.mjs <folder with the portraits: NAME-b.png, NAME-w.png (on black, on white)> <folder with places: NAME.png> <where to write adverts.webp>
import { createRequire } from 'module'; const req = createRequire(import.meta.url); const sharp = req('sharp'); import fs from 'fs';
const [, , PEOPLE, PLACES, OUT = 'out'] = process.argv;
const W = 640, H = 256;
/** What was photographed on black and on white, cut out: how much the two differ is how much shows through */
async function cut(name) {
  const [b, w] = await Promise.all(['b', 'w'].map((k) => sharp(`${PEOPLE}/${name}-${k}.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  const { width, height } = b.info, out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const a = Math.max(0, Math.min(255, 255 - (w.data[i * 3 + 1] - b.data[i * 3 + 1])));
    for (let k = 0; k < 3; k++) out[i * 4 + k] = a ? Math.min(255, (b.data[i * 3 + k] * 255) / a) : 0;
    out[i * 4 + 3] = a;
  }
  return sharp(out, { raw: { width, height, channels: 4 } }).png().toBuffer().then((p) => sharp(p).trim().toBuffer());
}
const esc = (t) => t.replace(/&/g, '&amp;');
const FAT = 'font-family="Inter Display Black, Inter" font-weight="900"', BOLD = 'font-family="Inter Display ExtraBold, Inter" font-weight="800"', SERIF = 'font-family="Caladea" font-weight="700"';
const fit = (t, w, s, k = 0.64) => Math.min(s, w / (t.length * k));
const T = (x, y, s, t, fill, o = FAT) => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" ${o}>${esc(t)}</text>`;
const svg = (b) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`);
const wash = (a, b, dir = 'x2="1" y2="1"') => `<defs><linearGradient id="g" ${dir}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><radialGradient id="l" cx=".72" cy=".35" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
const plate = (cx, cy, r) => `<defs><radialGradient id="p"><stop offset=".78" stop-color="#fbfaf6"/><stop offset=".86" stop-color="#d8d5cc"/><stop offset="1" stop-color="#f7f5ee"/></radialGradient><filter id="n" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".16 .3" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .86  0 0 0 0 .3  0 0 0 0 .06  0 1.9 0 0 -.55"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><ellipse cx="${cx}" cy="${cy + 10}" rx="${r * 1.02}" ry="${r * 0.5}" fill="#0006"/><ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 0.48}" fill="url(#p)"/><ellipse cx="${cx}" cy="${cy - 6}" rx="${r * 0.68}" ry="${r * 0.31}" fill="#e2661a"/><ellipse cx="${cx}" cy="${cy - 6}" rx="${r * 0.68}" ry="${r * 0.31}" fill="#fff" filter="url(#n)"/>${[[-0.3, -8, '#7a3a14'], [0.05, -22, '#8d4a1c'], [0.34, -4, '#6e3210']].map(([dx, dy, c]) => `<path d="M${cx + dx * r - 26} ${cy + dy}q8 -26 34 -20q26 6 20 24q-20 16 -54 -4z" fill="${c}"/><path d="M${cx + dx * r - 16} ${cy + dy - 6}q10 -14 28 -9" stroke="#d98a4a" stroke-width="3" fill="none"/>`).join('')}${[-0.45, -0.12, 0.2, 0.48].map((dx, i) => `<ellipse cx="${cx + dx * r}" cy="${cy + 10 - (i % 2) * 5}" rx="13" ry="8" fill="#f0b43c" stroke="#b56a12" stroke-width="2"/>`).join('')}`;
const bottle = (x, y, h, c, cap, name) => { const w = h * 0.27; return `<defs><linearGradient id="b${x}" x2="1" y2="0"><stop offset="0" stop-color="#0006"/><stop offset=".25" stop-color="#fff6"/><stop offset=".4" stop-color="#fff0"/><stop offset="1" stop-color="#0007"/></linearGradient></defs>${['c', 'b'].map((k) => `<path d="M${x - w * 0.18} ${y - h}h${w * 0.36}v${h * 0.18}q0 ${h * 0.06} ${w * 0.2} ${h * 0.12}q${w * 0.12} ${h * 0.05} ${w * 0.12} ${h * 0.13}v${h * 0.51}q0 ${h * 0.03} -${w * 0.08} ${h * 0.03}h-${w * 0.84}q-${w * 0.08} 0 -${w * 0.08} -${h * 0.03}v-${h * 0.51}q0 -${h * 0.08} ${w * 0.12} -${h * 0.13}q${w * 0.2} -${h * 0.06} ${w * 0.2} -${h * 0.12}z" fill="${k === 'c' ? c : `url(#b${x})`}"/>`).join('')}<rect x="${x - w * 0.21}" y="${y - h - 5}" width="${w * 0.42}" height="12" rx="3" fill="${cap}"/><rect x="${x - w / 2}" y="${y - h * 0.46}" width="${w}" height="${h * 0.24}" fill="#fff6e0"/>${T(x, y - h * 0.31, fit(name, w * 0.9, 20, 0.72), name, c, `text-anchor="middle" ${FAT}`)}`; };
const logo = (x, y, letter, a, ink) => `<circle cx="${x}" cy="${y}" r="17" fill="${ink}"/>${T(x, y + 8, 23, letter, a, `text-anchor="middle" ${FAT}`)}`;
const place = (name, o = {}) => sharp(`${PLACES}/${name}.png`).resize(W, H, { fit: 'cover', position: o.at ?? 'centre' }).blur(o.blur ?? 2.2).modulate({ brightness: o.bright ?? 1, saturation: 1.15 }).toBuffer();
const lines = (x, y, w, [a, b, c], ink, sub, k = 58) => T(x, y, fit(a, w, k), a, ink) + (b ? T(x, y + fit(a, w, k) * 0.98, fit(b, w, k), b, ink) : '') + (c ? T(x, 226, fit(c, w, 20, 0.52), c, sub, BOLD) : '');
/** Each: what is behind, who or what stands in it [picture, height, left, top], what is written over it all */
const ADS = [
  { back: svg(wash('#0b3d1f', '#16a34a') + `<rect width="640" height="256" fill="url(#g)"/><rect width="640" height="256" fill="url(#l)"/>` + [0, 1, 2, 3].map((i) => `<circle cx="470" cy="120" r="${70 + i * 42}" fill="none" stroke="#ffe11a" stroke-width="5" opacity="${0.5 - i * 0.11}"/>`).join('')), who: ['guy', 300, 368, 18], over: lines(30, 98, 340, ['NAIJA FM', '99.1', 'Afrobeats all day, all night'], '#ffffff', '#ffe11a', 78) },
  { back: svg(wash('#7a0d0a', '#e0461f') + `<rect width="640" height="256" fill="url(#g)"/><rect width="640" height="256" fill="url(#l)"/>` + plate(478, 142, 142)), over: lines(28, 92, 282, ['JOLLOF', 'KINGDOM', 'Party jollof, delivered hot'], '#ffe9a8', '#ffffff', 66) },
  { back: svg(wash('#eef3fb', '#b9cdee') + `<rect width="640" height="256" fill="url(#g)"/><path d="M0 256L250 0H420L200 256z" fill="#1d4ed8" opacity=".12"/>`), who: ['suit', 330, 372, 14], over: logo(46, 40, 'E', '#ffffff', '#1d3fa8') + lines(28, 112, 350, ['YOUR MONEY,', 'SHARP SHARP', 'Eko Commercial Bank · open an account in 5 minutes'], '#14307f', '#1d3fa8', 50) },
  { place: ['party', { blur: 5, bright: 0.75 }], tint: ['#3b0a5e', '#7c3aed00'], who: ['party', 310, 392, 16], over: T(30, 88, 62, 'Owambe Hall', '#ffd98a', SERIF) + T(30, 132, 27, 'Weddings · Birthdays · Burials', '#ffffff', SERIF) + T(30, 226, 20, '1,200 guests · our own generator · free parking', '#ffffff', BOLD) },
  { place: ['car-night', { blur: 0.4, bright: 1.9, at: 'bottom' }], tint: ['#05080f00', '#05080f00'], soft: 0.35, over: T(30, 66, 46, 'SANKOFA MOTORS', '#ffffff') + T(30, 98, 22, 'New and tokunbo · Victoria Island', '#e8c766', BOLD) + T(30, 236, 18, 'Drive am home today', '#ffffff', BOLD) },
{ place: ['car-day', { blur: 0.4, bright: 1.05, at: 'left bottom' }], tint: ['#0a5f58', '#0a5f5800'], over: lines(28, 76, 420, ['NO STOPPING', 'AT THE TOLL', ''], '#ffffff', '#ffe11a', 52) + `<rect x="28" y="150" width="226" height="50" rx="8" fill="#ffe11a"/>` + T(44, 186, 31, 'LAGOS eTAG', '#0a5f58') },
  { back: svg(wash('#042f20', '#0a8f5a') + `<rect width="640" height="256" fill="url(#g)"/><rect width="640" height="256" fill="url(#l)"/>`), who: ['kaftan', 320, 380, 12], over: lines(28, 88, 350, ['DRIVE WITH US', 'EARN EVERY TRIP', 'EKO RIDES · sign up with your licence'], '#ffffff', '#9ff0c4', 46) },
  { back: svg(wash('#f7c6da', '#b3125c') + `<rect width="640" height="256" fill="url(#g)"/><circle cx="500" cy="130" r="130" fill="#fff" opacity=".22"/>` + bottle(440, 246, 206, '#8a0f3c', '#e8c766', 'ZOBO') + bottle(520, 250, 226, '#a3143f', '#e8c766', 'ZOBO') + `<circle cx="590" cy="226" r="16" fill="#8a0f3c"/><circle cx="386" cy="234" r="12" fill="#8a0f3c"/>`), over: lines(28, 100, 330, ['ZOBO', 'QUEEN', 'Cold zobo · ginger · no sugar wahala'], '#6d0d35', '#ffffff', 80) },
  { back: svg(wash('#06381b', '#11803a') + `<rect width="640" height="256" fill="url(#g)"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${430} ${-20} L${i * 110 - 90} 280 h40 z" fill="#fff" opacity=".07"/>`).join('')}`), who: ['jersey', 330, 352, 6], over: lines(28, 92, 320, ['FLY,', 'EAGLES!', 'Every match on the big screen at Oga Sunday\u2019s'], '#ffffff', '#ffe11a', 74) },
  { place: ['water', { blur: 1.2 }], tint: ['#0b1d33e0', '#0b1d3300'], over: T(30, 92, 52, 'Banana Island', '#ffffff', SERIF) + T(30, 132, 24, 'Live where Lagos dreams', '#f3dba2', SERIF) + T(30, 226, 20, 'Plots now selling · C of O · visit the sales office', '#ffffff', BOLD) },
  { back: svg(`<rect width="640" height="256" fill="#0a0712"/>` + Array.from({ length: 11 }, (_, i) => `<path d="M${320 + (i - 5) * 14} -10L${(i - 5) * 150 + 320 - 40} 280h80z" fill="${['#ff2fb3', '#5b7bff', '#ffb52f'][i % 3]}" opacity=".2"/>`).join('')), who: ['mum', 300, 420, 20], over: T(30, 118, 86, 'QUILOX', '#ffffff', FAT + ' letter-spacing="4"') + T(34, 160, 25, 'FRIDAY NIGHT · DOORS 10 PM', '#ffb52f', BOLD) + T(34, 226, 19, 'Ozumba Mbadiwe Avenue, Victoria Island', '#ffffff', BOLD) },
  { back: svg(wash('#ffb52f', '#ea580c') + `<rect width="640" height="256" fill="url(#g)"/>` + plate(488, 160, 128)), over: lines(28, 88, 330, ['MAMA PUT', '', 'Food wey sweet pass your mama own'], '#5a1405', '#5a1405', 66) + T(28, 134, 30, 'Hot by 7 every morning', '#ffffff', BOLD) },
  { back: svg(`<rect width="640" height="256" fill="#f4f4f0"/><path d="M0 0h210l-60 256H0z" fill="#0f6b38"/><path d="M210 0h60l-60 256h-60z" fill="#ffffff"/>`), who: ['mum', 290, -20, 20], over: lines(300, 92, 320, ['LAGOS FIRST', '', 'Your PVC is your power. Come out and vote.'], '#0f6b38', '#14301f', 54) + T(300, 136, 26, 'One city, everybody', '#1a1a1a', BOLD) },
  { place: ['dusk', { blur: 4, bright: 0.45 }], tint: ['#12041f', '#12041f00'], who: ['doc', 320, 400, 10], over: T(30, 96, 54, 'THE DOCTOR', '#ffffff', SERIF) + T(30, 146, 50, 'OF IKEJA', '#ff5b4a', SERIF) + T(30, 226, 20, 'A Nollywood Nights film · in cinemas this Friday', '#ffffff', BOLD) },
];
const cells = [];
for (const [i, ad] of ADS.entries()) {
  const layers = [];
  const base = ad.place ? await place(...ad.place) : ad.back;
  if (ad.tint) layers.push({ input: svg(`<defs><linearGradient id="t"><stop offset=".15" stop-color="${ad.tint[0].slice(0, 7)}" stop-opacity="${ad.soft ?? 0.88}"/><stop offset="1" stop-color="${ad.tint[1].slice(0, 7)}" stop-opacity=".05"/></linearGradient></defs><rect width="640" height="256" fill="url(#t)"/>`) });
  if (ad.who) {
    const [name, h, x, y] = ad.who;
    let p = await sharp(await cut(name)).resize({ height: h }).modulate({ brightness: 1.08, saturation: 1.08 }).toBuffer();
    const m = await sharp(p).metadata(), [left, top] = [Math.max(0, x), Math.max(0, y)];
    p = await sharp(p).extract({ left: left - x, top: top - y, width: Math.min(m.width - (left - x), W - left), height: Math.min(m.height - (top - y), H - top) }).toBuffer();
    layers.push({ input: p, left, top });
  }
  layers.push({ input: svg(ad.over) });
  cells.push({ input: await sharp(base).composite(layers).png().toBuffer(), left: (i % 2) * W, top: Math.floor(i / 2) * H });
}
fs.mkdirSync(OUT, { recursive: true });
await sharp({ create: { width: W * 2, height: H * 7, channels: 3, background: '#888' } }).composite(cells).webp({ quality: 82 }).toFile(`${OUT}/adverts.webp`);
console.log(fs.statSync(`${OUT}/adverts.webp`).size);
