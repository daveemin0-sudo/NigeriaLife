// shops.mjs  the name boards, hanging signs and painted walls of the shops along the long road, on one sheet
//   (run in the folder that fetch.sh filled, as the other tools here)   node shops.mjs <where to write shops.webp and shops.json>
import { createRequire } from 'module'; const req = createRequire(import.meta.url); const sharp = req('sharp'); import fs from 'fs';
const W = 2048, H = 1024, S = './src/', OUT = process.argv[2] ?? 'out';
const mid = 'text-anchor="middle"';
const FACES = ['Inter Display Black, Inter', 'Liberation Sans', 'Carlito', 'Inter Display ExtraBold, Inter', 'Caladea', 'DejaVu Sans', 'Liberation Serif'];
const esc = (t) => t.replace(/&/g, '&amp;');
const T = (x, y, s, t, fill, o = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" ${/font-weight/.test(o) ? '' : 'font-weight="700"'} ${/font-family/.test(o) ? '' : 'font-family="Liberation Sans"'} ${o}>${esc(t)}</text>`;
const R = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
const svg = (w, h, b) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${b}</svg>`);
const fit = (t, w, s, k = 0.66) => Math.min(s, w / (t.length * k));
const grad = (id, a, b, o = 'x2="0" y2="1"') => `<defs><linearGradient id="${id}" ${o}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
// How sign writers and banner printers in Lagos set out a shop's board: five habits
const board = (i, [name, sub, a, b, ink]) => {
  const w = 504, h = 90, fit = (t, w, s, k = (i * 5 + 2) % FACES.length === 5 ? 0.76 : 0.68) => Math.min(s, w / (t.length * k)), face = `font-family="${FACES[(i * 5 + 2) % FACES.length]}" font-weight="900"`, k = i % 5;
  let s = grad('g', a, b, k === 3 ? 'x2="1" y2="0"' : undefined) + R(0, 0, w, h, 'url(#g)');
  if (k === 0) s += R(0, 64, w, 26, '#00000040') + T(w / 2, 34 + fit(name, 480, 44) * 0.33, fit(name, 480, 44), name, ink, `${mid} ${face}`) + T(w / 2, 82, fit(sub, 480, 17, 0.55), sub, '#fff', mid);
  if (k === 1) s += `<circle cx="46" cy="45" r="35" fill="${ink}"/>` + T(46, 59, 40, name[0], a, `${mid} ${face}`) + T(290, 36 + fit(name, 396, 40) * 0.3, fit(name, 396, 40), name, ink, `${mid} ${face}`) + T(290, 78, fit(sub, 390, 17, 0.55), sub, ink, mid);
  if (k === 2) s += R(6, 6, w - 12, h - 12, 'none', `stroke="${ink}" stroke-width="4"`) + T(w / 2, 40 + fit(name, 460, 40) * 0.24, fit(name, 460, 40), name, ink, `${mid} ${face}`) + T(w / 2, 74, fit(sub, 460, 16, 0.55), sub, ink, mid);
  if (k === 3) s += `<path d="M360 0h144v90h-190z" fill="${ink}"/>` + T(166, 40 + fit(name, 310, 38) * 0.24, fit(name, 310, 38), name, '#fff', `${mid} ${face}`) + T(166, 78, fit(sub, 300, 16, 0.55), sub, '#fff', mid) + sub.split('|').slice(0, 3).map((l, n) => T(424, 28 + n * 24, fit(l.trim(), 122, 19, 0.6), l.trim(), a, mid)).join('');
  if (k === 4) s += R(0, 0, w, 10, ink) + R(0, 80, w, 10, ink) + T(w / 2, 40 + fit(name, 484, 42) * 0.28, fit(name, 484, 42), name, ink, `${mid} ${face}`) + T(w / 2, 74, fit(sub, 470, 15, 0.55), sub, ink, mid);
  return svg(w, h, s);
};
const SHOPS = [
  ['MAMA NKECHI STORES', 'Provisions | Drinks | Wholesale', '#b3121b', '#7a0a10', '#ffe11a'], ['IYA BASIRA FOODS', 'Amala | Ewedu | Gbegiri | Assorted', '#f2b705', '#e09a00', '#7a1408'], ['DE GOODNEWS ELECTRICAL', 'Cables | Sockets | Bulbs | Fans', '#f7f5ee', '#dedbd0', '#123c8c'], ['CHINEDU PHONES', 'Repairs | Screens | Chargers', '#123c8c', '#0a5fb8', '#ffd400'],
  ['BLESSED HANDS SALON', 'Braids | Weave on | Pedicure', '#8d1b6a', '#6a0f4e', '#ffd9f0'], ['ALHAJI SULE & SONS', 'Rice | Beans | Garri | Groundnut oil', '#0a6b34', '#054a22', '#fff3b0'], ['ROYAL TOUCH BARBERS', 'Low cut | Fade | Dye', '#16181c', '#2a2d33', '#f3c64b'], ['EVERGREEN PHARMACY', 'Drugs | BP check | Malaria test', '#ffffff', '#e3efe6', '#0a7a3b'],
  ['PEACE OF MIND POS', 'Withdraw | Transfer | Bills', '#0d5c8f', '#3a1a6e', '#ffe11a'], ['KENNY TYRES & RIMS', 'New and tokunbo | Balancing', '#e8c30e', '#d6a900', '#141414'], ['GODS GRACE PLUMBING', 'Pipes | Tanks | Pumps | Taps', '#0b4f8a', '#083a66', '#ffffff'], ['FAVOUR CAKES & EVENTS', 'Cakes | Small chops | Rentals', '#fbe4ee', '#f3c3d6', '#a3195b'],
  ['OLUWASEUN FURNITURE', 'Doors | Beds | Wardrobes | Chairs', '#6d3516', '#4c220c', '#ffd98a'], ['NEW LIFE CYBER CAFE', 'JAMB | Printing | Passport', '#c4401a', '#8c2a0c', '#fff3d6'], ['SHALOM FASHION HOME', 'Senator | Agbada | Aso ebi', '#34245e', '#1f1540', '#ffcf6b'], ['ZAMZAM CHEMISTS', 'Prescriptions | Baby food', '#f4f7f8', '#d5e3e8', '#b3121b'],
  ['BIG JOE PEPPER SOUP', 'Goat | Catfish | Cold beer', '#101820', '#3b1111', '#ff8a1f'], ['CITY PAINTS & TILES', 'Emulsion | Gloss | Tiles | POP', '#1c8ac2', '#e0461f', '#ffffff'], ['EMEKA MOTOR SPARES', 'Brakes | Gearbox | Engine oil', '#1a2f7a', '#101e52', '#ffffff'], ['VICTORY BATTERIES', 'Inverters | Solar | Car battery', '#d6231c', '#1b1b1b', '#ffe11a'],
  ['MADAM KOFO ANKARA', 'Lace | Ankara | George | Gele', '#0f6d63', '#0a4a44', '#ffe9a8'], ['UNITY CO-OPERATIVE', 'Savings | Loans to members', '#efeadb', '#d6cfb8', '#14532d'], ['FRESH BREAD BAKERY', 'Hot bread every morning', '#f6d365', '#e8a33a', '#7a2d0a'], ['SPEEDY LAUNDRY', 'Wash | Starch | Iron | Same day', '#1fa2c4', '#19398a', '#ffffff'],
  ['TUNDE VULCANIZER', '24 hours | Air | Patch', '#e9e7df', '#cfccc0', '#b3121b'], ['GRACELAND NURSERY SCHOOL', 'Creche | Nursery | Primary', '#1b7f3b', '#f0c30c', '#ffffff'], ['PRINCE ALUMINIUM', 'Windows | Doors | Partitions', '#9aa5ad', '#74808a', '#101820'], ['HALIMA RESTAURANT', 'Tuwo | Miyan kuka | Suya', '#8a1c12', '#c4501a', '#ffe9a8'],
  ['EASYPAY MICROFINANCE', 'Market loans | Daily savings', '#1a2f7a', '#0b5fb8', '#ffffff'], ['LADY B COSMETICS', 'Creams | Perfumes | Hair', '#2b0a3d', '#7b1fa2', '#ffc2ec'], ['ADEOLA ESTATE AGENTS', 'To let | For sale | Land', '#f2d312', '#e6b800', '#0b2f6b'], ['STAR FROZEN FOODS', 'Chicken | Turkey | Fish', '#0a6fbf', '#e8f4fb', '#b3121b'],
];
const banner = ([a, b, lines, ink]) => svg(92, 240, grad('g', a, b) + R(0, 0, 92, 240, 'url(#g)') + R(0, 0, 92, 34, '#ffffffd0') + T(46, 23, 15, lines[0], '#141414', mid) + lines.slice(1).map((l, i) => T(46, 78 + i * 38, fit(l, 84, 30, 0.72), l, ink, `${mid} font-family="Inter Display Black, Inter" font-weight="900"`)).join('') + R(0, 214, 92, 26, '#0008'));
const BANNERS = [['#0a7a3b', '#065427', ['SHOP 4', 'POS', 'HERE', 'NOW'], '#ffe11a'], ['#b3121b', '#5a0a10', ['OPEN', 'COLD', 'BEER', '& SUYA'], '#fff'], ['#f2c200', '#e09a00', ['SALE', 'NEW', 'ARRIVAL', 'SHOES'], '#141414'], ['#19398a', '#1fa2c4', ['1ST FLOOR', 'GYM', 'DAILY', 'WEEKLY'], '#fff'], ['#5b1a6e', '#2b0a3d', ['UPSTAIRS', 'NAILS', 'LASHES', 'SPA'], '#ffc2ec'], ['#e9e7df', '#cfccc0', ['DR.', 'EYE', 'CLINIC', 'GLASSES'], '#0a5fb8']];
const small = ([a, ink, t, s]) => svg(150, 116, R(0, 0, 150, 116, a) + R(4, 4, 142, 108, 'none', `stroke="${ink}" stroke-width="3"`) + t.split(' ').map((l, i, all) => T(75, (all.length > 1 ? 46 : 62) + i * 32, fit(l, 134, 32, 0.68), l, ink, `${mid} font-family="Inter Display Black, Inter" font-weight="900"`)).join('') + T(75, 102, 14, s, ink, mid));
const SMALL = [['#fff7e0', '#b3121b', 'BARBER SHOP', 'Come in'], ['#0b2f6b', '#ffe11a', 'POS', 'Cash here'], ['#0a7a3b', '#ffffff', 'CHEMIST', 'Open late'], ['#141414', '#f3c64b', 'HOTEL BAR', 'Rooms']];
const painted = (w, h, ground, lines) => svg(w, h, (ground ? R(0, 0, w, h, ground, 'opacity=".86"') : '') + lines.map(([t, y, s, ink, f = 'Liberation Serif']) => T(w / 2, y, fit(t, w * 0.92, s, 0.7), t, ink, `${mid} font-family="${f}" `)).join(''));
const WALLS = [
  painted(300, 240, '#1c6f3f', [['OMOLUABI', 74, 54, '#fff3b0', 'Inter Display Black, Inter'], ['SEASONING', 118, 40, '#ffffff'], ['Sweet for every pot', 172, 26, '#ffe11a'], ['Buy am here', 214, 24, '#ffffff']]),
  painted(300, 240, '#16418f', [['ORUN', 90, 90, '#ffe11a', 'Inter Display Black, Inter'], ['DETERGENT', 138, 42, '#ffffff'], ['White wey dey shine', 200, 26, '#ffffff']]),
  painted(300, 240, '#a3271b', [['KOLDA', 86, 82, '#ffffff', 'Inter Display Black, Inter'], ['PAINTS & CEMENT', 140, 34, '#ffe9a8'], ['Depot this way', 200, 28, '#ffffff']]),
  painted(300, 112, null, [['THIS HOUSE IS', 44, 36, '#8e1212'], ['NOT FOR SALE', 94, 38, '#8e1212']]), painted(300, 60, null, [['POST NO BILL', 42, 36, '#1f1f1f']]), painted(300, 60, null, [['DO NOT URINATE HERE', 40, 30, '#8e1212']]),
];
// Dust, sun and rain: each is washed out a little and streaked from a photograph of leaking stains
const worn = async (buf, i) => {
  const { width: w, height: h } = await sharp(buf).metadata();
  const o = await sharp(`${S}Leaking005/1K-JPG/Leaking005_1K-JPG_Opacity.jpg`).extract({ left: (i * 97) % 500, top: 0, width: 500, height: 400 }).resize(w, h, { fit: 'fill' }).greyscale().raw().toBuffer();
  const p = await sharp(buf).ensureAlpha().raw().toBuffer(), k = 0.25 + ((i * 7) % 5) * 0.09;
  for (let q = 0; q < w * h; q++) { const s = (o[q] / 255) * k, pale = 0.06 + (i % 4) * 0.03; for (let c = 0; c < 3; c++) p[q * 4 + c] = (p[q * 4 + c] * (1 - pale) + 200 * pale) * (1 - s) + [70, 62, 50][c] * s; }
  return sharp(p, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
};
const comp = [], at = { board: [], banner: [], small: [], wall: [] };
let n = 0;
const put = async (kind, buf, x, y) => { const { width: w, height: h } = await sharp(buf).metadata(); comp.push({ input: await worn(buf, n++), left: x, top: y }); at[kind].push([x / W, y / H, w / W, h / H].map((v) => +v.toFixed(5))); };
for (const [i, s] of SHOPS.entries()) await put('board', board(i, s), 4 + (i % 4) * 512, 4 + (i >> 2) * 96);
for (const [i, b] of BANNERS.entries()) await put('banner', banner(b), 4 + i * 100, 778);
for (const [i, b] of SMALL.entries()) await put('small', small(b), 608 + (i % 2) * 158, 778 + (i >> 1) * 124);
for (let i = 0; i < 3; i++) await put('wall', WALLS[i], 928 + i * 308, 778);
for (const [i, y] of [[3, 778], [4, 856], [5, 902]]) await put('wall', await sharp(WALLS[i]).resize({ width: 190 }).png().toBuffer(), 1853, y);
fs.mkdirSync(OUT, { recursive: true });
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 120, g: 112, b: 100, alpha: 0 } } }).composite(comp).webp({ quality: 82, alphaQuality: 80 }).toFile(`${OUT}/shops.webp`);
fs.writeFileSync(`${OUT}/shops.json`, JSON.stringify(at)); console.log(fs.statSync(`${OUT}/shops.webp`).size, n);
