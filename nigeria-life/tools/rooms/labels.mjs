// labels.mjs : the labels of what the game's shops sell, on one sheet: 8 across, 6 down, each 128 by 168. Every brand is made up.
// node labels.mjs ../../public/models/rooms/labels.webp     (the order is that of GOODS in src/interiors/real/Goods.ts)
import { createRequire } from 'module'; const req = createRequire(import.meta.url); const sharp = req('sharp');
const [W, H] = [128, 168];
const F = { a: 'Inter Display Black, Inter', b: 'Liberation Sans', c: 'Caladea', d: 'DejaVu Sans', e: 'Liberation Serif' };
const mid = 'text-anchor="middle"';
const T = (x, y, s, t, fill, f = 'a', o = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" font-weight="800" font-family="${F[f]}" ${mid} ${o}>${t.replace(/&/g, '&amp;')}</text>`;
const fit = (t, w, s, k = 0.68) => Math.min(s, w / (t.length * k));
const C = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const E = (x, y, a, b, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`;
const P = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
let seed = 3; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
// What is pictured on them, round (64, 108)
const ART = {
  bowl: (c = '#e8a33a') => E(64, 128, 40, 9, '#00000030') + P('M24 100 Q28 134 64 134 Q100 134 104 100Z', '#fdfdf8') + E(64, 100, 40, 12, '#e9e4d6') + E(64, 99, 35, 9.5, c) + many(16, (i) => `<path d="M${34 + i * 3.6} ${96 + (i % 3) * 2} q6 -5 10 1" stroke="#fff3c0" stroke-width="2" fill="none" opacity=".8"/>`) + C(76, 96, 4, '#c0261a') + E(54, 101, 7, 3, '#3f8a2e'),
  sun: () => many(14, (i) => `<rect x="62" y="68" width="4" height="14" rx="2" fill="#ffdf3a" transform="rotate(${i * 25.7} 64 108)"/>`) + C(64, 108, 24, '#ffd21f') + C(58, 102, 9, '#fff3a8', 'opacity=".7"'),
  leaf: (c = '#3f9a3c') => many(5, (i) => `<path d="M64 134 q-14 -28 0 -56 q14 28 0 56" fill="${c}" opacity="${0.75 + i * 0.05}" transform="rotate(${(i - 2) * 32} 64 130)"/>`),
  drop: (c = '#4fb4ea') => P('M64 74 C44 104 42 112 42 118 A22 22 0 0 0 86 118 C86 112 84 104 64 74Z', c) + P('M52 112 a14 14 0 0 0 8 18', 'none', 'stroke="#fff" stroke-width="4" opacity=".8"'),
  tomato: (c = '#d6301f') => C(50, 112, 20, c) + C(80, 116, 18, c) + C(64, 100, 19, '#e8452f') + C(58, 94, 5, '#ff9c84') + many(5, (i) => `<path d="M64 82 l4 10 h-8z" fill="#2f7a2a" transform="rotate(${i * 72} 64 86)"/>`),
  wheat: (c = '#e7b03a') => many(3, (k) => many(6, (i) => E(64 + (k - 1) * 22 + (i % 2 ? 5 : -5), 84 + i * 7, 4, 7, c, `transform="rotate(${i % 2 ? 28 : -28} ${64 + (k - 1) * 22} ${84 + i * 7})"`)) + `<path d="M${64 + (k - 1) * 22} 82 V138" stroke="#a87420" stroke-width="2.5"/>`),
  bolt: (c = '#ffe11a') => P('M72 70 L40 112 H60 L54 142 L90 98 H70Z', c, 'stroke="#00000055" stroke-width="2"'),
  biscuit: (c = '#dca24f') => [[48, 104, -12], [78, 112, 10]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 22}" y="${y - 20}" width="44" height="40" rx="6" fill="${c}" stroke="#9a6324" stroke-width="2"/>${many(9, (i) => C(x - 12 + (i % 3) * 12, y - 11 + Math.floor(i / 3) * 11, 1.8, '#8a5620'))}</g>`).join(''),
  foam: (c = '#ffffff') => many(18, (i) => C(rnd(30, 98), rnd(86, 134), rnd(5, 13), c, 'opacity=".85" stroke="#7ac6ee" stroke-width="1"')),
  cow: () => E(64, 112, 34, 22, '#ffffff') + E(52, 106, 10, 8, '#3a2a20') + E(80, 118, 9, 7, '#3a2a20') + C(94, 96, 10, '#fff') + C(97, 95, 2, '#111') + P('M88 86 q-6 -8 2 -8 M100 86 q6 -8 -2 -8', 'none', 'stroke="#5a4a3a" stroke-width="3"'),
  wave: (c = '#1f7fc4') => many(4, (i) => P(`M18 ${92 + i * 11} q12 -10 24 0 t24 0 t24 0 t24 0 v8 h-96z`, c, `opacity="${0.35 + i * 0.18}"`)),
  plantain: () => many(9, (i) => E(36 + (i % 3) * 27 + rnd(-4, 4), 92 + Math.floor(i / 3) * 17, 14, 7, i % 2 ? '#f2c33a' : '#e6ac22', `stroke="#a9700f" stroke-width="1.5" transform="rotate(${rnd(-40, 40)} ${36 + (i % 3) * 27} ${92 + Math.floor(i / 3) * 17})"`)),
  roll: () => `<g transform="rotate(-14 64 108)">${E(64, 108, 40, 15, '#d99a45', 'stroke="#8a5218" stroke-width="2"')}${E(64, 104, 34, 8, '#eebb6c')}${E(101, 109, 5, 11, '#7a3220')}</g>`,
  bulb: () => C(64, 98, 22, '#fff6b0') + P('M54 116 h20 v10 h-20z', '#8a8f96') + many(9, (i) => `<rect x="62.5" y="62" width="3" height="9" fill="#ffe11a" transform="rotate(${-80 + i * 20} 64 98)"/>`),
  crown: (c = '#ffd34a') => P('M32 126 L28 88 L48 104 L64 78 L80 104 L100 88 L96 126Z', c, 'stroke="#8a5a00" stroke-width="2"') + many(3, (i) => C(44 + i * 20, 118, 3.5, '#c0261a')),
  cocoa: () => E(52, 110, 17, 25, '#7a3a16', 'transform="rotate(20 52 110)"') + E(80, 108, 16, 24, '#94481c', 'transform="rotate(-16 80 108)"') + many(4, (i) => C(50 + i * 9, 134, 5, '#3c1a0a')),
  fish: (c = '#9fb4c2') => E(60, 110, 34, 14, c) + P('M90 110 l20 -14 v28z', c) + C(38, 107, 2.5, '#111') + many(3, (i) => `<path d="M${52 + i * 11} 100 q5 10 0 20" stroke="#5f7684" stroke-width="2" fill="none"/>`),
  rice: () => many(46, () => E(rnd(28, 100), rnd(88, 134), 5, 2, '#fffbea', `stroke="#c9b88a" stroke-width=".8" transform="rotate(${rnd(0, 180)} ${rnd(40, 90)} 110)"`)),
  tooth: () => P('M46 84 q18 -10 36 0 q8 18 -4 40 q-5 12 -8 -6 q-6 -12 -12 0 q-3 18 -8 6 q-12 -22 -4 -40z', '#ffffff', 'stroke="#7fc4e8" stroke-width="2.5"') + P('M78 78 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4z', '#ffffff'),
  petal: (c = '#f07fb0') => many(8, (i) => E(64, 92, 8, 17, c, `transform="rotate(${i * 45} 64 108)" opacity=".85"`)) + C(64, 108, 8, '#ffe15a'),
  orange: () => C(54, 110, 22, '#f5921e') + C(84, 116, 17, '#f5a637') + C(84, 116, 13, '#ffd18a') + many(8, (i) => `<path d="M84 116 L84 104" stroke="#f5921e" stroke-width="1.6" transform="rotate(${i * 45} 84 116)"/>`) + E(62, 88, 9, 4, '#3f8a2e', 'transform="rotate(-24 62 88)"'),
  chilli: () => P('M40 92 q34 -6 50 34 q-34 4 -50 -34z', '#d1201a') + P('M88 86 q-28 10 -30 46 q28 -8 30 -46z', '#e8401f') + P('M40 92 l-8 -8', 'none', 'stroke="#2f7a2a" stroke-width="5"'),
  none: () => '',
};
// name, second line, ground (top, bottom), ink, picture, how it is set out, weight
const GOODS = [
  ['ASO', 'TABLE WATER', '#bfe6fb', '#4aa6dc', '#0b3f8a', 'wave', 0, '75 cl'], ['EKO MALT', 'RICH & DARK', '#5a1e0c', '#2b0c04', '#ffd34a', 'wheat', 1, '33 cl'], ['ZOBO', 'HIBISCUS & GINGER', '#a3123f', '#5c0620', '#ffe3ea', 'petal', 0, '50 cl'], ['KOLA FIZZ', 'THE COLD ONE', '#d81e1e', '#8f0a0a', '#ffffff', 'wave', 2, '35 cl'],
  ['BREAD', 'SOFT FAMILY LOAF', '#f8c14a', '#e08a1a', '#7a1f08', 'wheat', 1, '700 g'], ['OYOYO', 'NOODLES', '#ffdd2e', '#f2a200', '#c0161a', 'bowl', 2, '5 x 70 g'], ['MALU', 'EVAPORATED MILK', '#ffffff', '#cfe3f2', '#0d4aa3', 'cow', 0, '160 g'], ['ORUN', 'GOLDEN CEREAL', '#ffb52e', '#ef6a12', '#ffffff', 'sun', 1, '450 g'],
  ['ROAD ROLL', 'BEEF SAUSAGE ROLL', '#e3261c', '#a10f10', '#ffe98a', 'roll', 2, '70 g'], ['CHIN CHIN', 'CRUNCHY', '#e8841c', '#b44e08', '#fff3c0', 'biscuit', 1, '120 g'], ['DODO GO', 'PLANTAIN CHIPS', '#2f8f3a', '#0f5a22', '#ffe11a', 'plantain', 2, '60 g'], ['CABIN', 'BISCUITS', '#1f54b8', '#0d2c70', '#ffffff', 'biscuit', 0, '200 g'],
  ['TORCH', 'SOLAR + USB', '#1f8f4a', '#0b4f26', '#ffffff', 'bulb', 1, '10 W LED'], ['POWER BANK', '20,000 mAh', '#20242c', '#07090d', '#57d1ff', 'bolt', 0, 'FAST'], ['CHARGER', '25 W + CABLE', '#ffffff', '#d7dce2', '#15181d', 'bolt', 1, 'TYPE C'], ['UMBRELLA', 'FOLDS SMALL', '#7c3aed', '#43178f', '#ffffff', 'drop', 0, ''],
  ['NIGER GOLD', 'VEGETABLE OIL', '#ffe15a', '#f2b21a', '#8a1408', 'sun', 1, '1 L'], ['TOMIWA', 'TOMATO PASTE', '#e5271b', '#9c0f0c', '#ffffff', 'tomato', 0, '400 g'], ['ZUMA RICE', 'LONG GRAIN', '#0d6b3a', '#063d20', '#ffe9a0', 'rice', 2, '5 kg'], ['SHINE-O', 'WASHING POWDER', '#1a6fe0', '#0a3a94', '#ffffff', 'foam', 2, '900 g'],
  ['ORA', 'BATHING SOAP', '#bfe9c8', '#54b070', '#0c4a26', 'leaf', 0, '110 g'], ['TOLU', 'TISSUE ROLLS', '#ffffff', '#cfe7f7', '#1a64b4', 'petal', 1, '10 rolls'], ['MINTY', 'TOOTHPASTE', '#e6faff', '#63c8ea', '#0a3f8f', 'tooth', 0, '140 g'], ['CHOCO MAX', 'COCOA DRINK', '#6d2a0e', '#351003', '#ffcf3a', 'cocoa', 1, '400 g'],
  ['PEPE', 'SEASONING CUBES', '#f6c414', '#e08a00', '#a3120c', 'chilli', 2, '100 cubes'], ['OMI JUICE', 'ORANGE', '#ffb52a', '#f07a0a', '#ffffff', 'orange', 1, '1 L'], ['SARDI', 'FISH IN OIL', '#f4d33a', '#c8950e', '#0b3a78', 'fish', 0, '125 g'], ['EKUN OATS', 'QUICK COOKING', '#b3202a', '#6e0c14', '#ffe7b0', 'bowl', 1, '500 g'],
  ['GARRI IJEBU', 'SHARP & CRISPY', '#fff3d0', '#e7cf8d', '#7a3a08', 'bowl', 0, '2 kg'], ['SWEETIE', 'SUGAR CUBES', '#e84a8a', '#b01a5a', '#ffffff', 'crown', 2, '500 g'], ['BISI', 'BUTTER SPREAD', '#ffe98a', '#f4c430', '#1b4fa0', 'cow', 1, '450 g'], ['BRIGHTA', 'BLEACH', '#1b49c4', '#0b237a', '#ffffff', 'drop', 2, '1 L'],
  ['MOSQ OFF', 'INSECT SPRAY', '#1c8a3a', '#0a4a1c', '#ffe11a', 'bolt', 0, '300 ml'], ['OKE TEA', '100 TEA BAGS', '#ffd21a', '#f0a800', '#b3160e', 'leaf', 1, ''], ['SPAG', 'SPAGHETTI', '#1a3f8f', '#0a1f52', '#ffffff', 'wheat', 2, '500 g'], ['BABY CLOUD', 'DIAPERS', '#c6e8ff', '#7cc4f0', '#1a4f94', 'foam', 1, '44 pcs'],
  ['AMOXIN', '500 mg CAPSULES', '#ffffff', '#e4eef6', '#b3161c', 'none', 3, '2 x 10'], ['PARA-D', 'PAIN RELIEF', '#ffffff', '#dff0e4', '#0a6b3a', 'none', 3, '96 tabs'], ['ARTEM', 'MALARIA', '#fff6d8', '#f4dc94', '#8a4a08', 'none', 3, '24 tabs'], ['VITA C', 'CHEWABLE', '#ffb03a', '#f58410', '#ffffff', 'orange', 1, '100 tabs'],
  ['COFF EASE', 'SYRUP', '#7a1f4a', '#4a0c2a', '#ffffff', 'leaf', 0, '100 ml'], ['SALINE', '0.9% NaCl', '#eaf6ff', '#c4e0f2', '#0a4a8a', 'drop', 3, '500 ml'], ['GAUZE', 'STERILE', '#ffffff', '#dfe9ee', '#1a7f8a', 'none', 3, '10 pcs'], ['GLOVES', 'LATEX', '#eaf3ff', '#bcd6f2', '#164f94', 'none', 3, '100 pcs'],
  ['STAR GIN', 'DRY', '#eef4f0', '#bcd0c4', '#0c4a2a', 'crown', 0, '75 cl'], ['KETTLE BEER', 'LAGER', '#0f6a34', '#053a1a', '#ffe9a0', 'crown', 1, '60 cl'], ['CASE FILE', '', '#d9b47a', '#c49a5c', '#3a2410', 'none', 4, ''], ['', '', '#ffffff', '#ffffff', '#fff', 'none', 5, ''],
];
const cell = ([name, sub, a, b, ink, art, how, kg], i) => {
  let s = `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>`;
  if (how === 5) return s;
  const f = 'abaceda'[i % 7] ?? 'a', big = fit(name, 116, 36, f === 'e' || f === 'c' ? 0.72 : 0.7);
  if (how === 4) return s + `<rect x="18" y="30" width="92" height="46" fill="#f4efe0" stroke="#7a5a30" stroke-width="2"/>` + T(64, 58, 15, name, '#3a2410', 'b') + many(3, (k) => `<path d="M26 ${100 + k * 16} H102" stroke="#8a6a3c" stroke-width="2"/>`) + T(64, 156, 11, 'LAGOS STATE', '#5a3c18', 'b');
  if (how === 3) return s + `<rect width="${W}" height="42" fill="${ink}"/>` + T(64, 29, fit(name, 112, 24), name, '#fff', 'a') + T(64, 64, fit(sub, 108, 15, 0.6), sub, ink, 'b') + `<rect x="0" y="120" width="${W}" height="10" fill="${ink}" opacity=".85"/>` + (art !== 'none' ? `<g transform="translate(26 34) scale(.6)">${ART[art]()}</g>` : `<path d="M54 76 h20 v12 h12 v18 h-12 v12 h-20 v-12 h-12 v-18 h12z" fill="${ink}" opacity=".2"/>`) + T(64, 152, 13, kg, '#333', 'b');
  if (how === 0) s += C(64, 110, 42, '#ffffff', 'opacity=".28"');
  if (how === 1) s += P('M0 66 Q64 46 128 66 V0 H0Z', ink, 'opacity=".16"') + P('M0 146 Q64 130 128 146 V168 H0Z', '#00000022');
  if (how === 2) s += many(16, (k) => P('M64 108 L54 -40 L74 -40Z', '#ffffff', `opacity=".13" transform="rotate(${k * 22.5} 64 108)"`));
  s += ART[art]();
  const out = ink === '#ffffff' || ink.startsWith('#ff') ? '#00000066' : '#ffffffaa';
  s += T(64, 18 + big * 0.62, big, name, ink, f, `stroke="${out}" stroke-width="${big * 0.1}" paint-order="stroke" ${how === 2 ? 'transform="rotate(-5 64 30)"' : ''}`);
  s += `<rect x="6" y="${24 + big * 0.62}" width="116" height="15" rx="3" fill="${ink}"/>` + T(64, 35.5 + big * 0.62, fit(sub, 110, 11.5, 0.64), sub, /^#f|^#e/.test(ink) ? b.slice(0, 7) : '#ffffff', 'b');
  if (kg) s += T(64, 161, 11, kg, ink, 'b', `stroke="${out}" stroke-width="1.5" paint-order="stroke"`);
  return s;
};
const body = GOODS.map((g, i) => `<svg x="${(i % 8) * W}" y="${Math.floor(i / 8) * H}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g>${cell(g, i).replace(/"g"/g, `"g${i}"`).replace(/#g\)/g, `#g${i})`)}</g></svg>`).join('');
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1008">${body}</svg>`)).resize(1024, 1024, { fit: 'fill' }).webp({ quality: 84 }).toFile(process.argv[2]);
console.log(GOODS.length);
