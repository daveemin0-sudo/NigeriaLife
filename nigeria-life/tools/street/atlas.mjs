// atlas.mjs  signs, stains, posters and grilles on one sheet
import { createRequire } from 'module'; const req = createRequire(import.meta.url); const sharp = req('sharp'); import fs from 'fs';
const W = 2048, H = 2048; const S = './src/';
const F = 'Liberation Sans, DejaVu Sans, Arial'; const SF = 'Liberation Serif, DejaVu Serif, serif';
const T = (x, y, s, t, fill, o = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" font-weight="${/Black/.test(o) ? 900 : 700}" ${/font-family/.test(o) ? '' : `font-family="${F}"`} ${o}>${t.replace(/&/g, '&amp;')}</text>`;
const mid = 'text-anchor="middle"';
const fit = (t, w, s, k = 0.7) => Math.min(s, w / (t.length * k));
const FACES = ['Inter Display Black, Inter', 'Liberation Sans', 'Carlito', 'Inter Display ExtraBold, Inter', 'Caladea', 'DejaVu Sans'];
const face = (t) => `font-family="${FACES[[...t].reduce((a, c) => a + c.charCodeAt(0), 0) % FACES.length]}"`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const R = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
// A flex banner on a frame: colour, a second colour, the name, what they do, a phone line
const flex = (w, h, a, b, name, sub, ink = '#fff', ns = h * 0.46) => svg(w, h, `<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${R(0, 0, w, h, 'url(#g)')}${R(0, h * 0.72, w, h * 0.28, '#00000038')}${T(w / 2, h * 0.36 + fit(name, w * 0.94, ns, 0.72) * 0.36, fit(name, w * 0.94, ns, 0.72), name, ink, `${mid} ${face(name)}`)}${T(w / 2, h * 0.92, h * 0.17, sub, '#fff', mid)}`);
const letters = (w, h, name, ink, sub) => svg(w, h, T(w / 2, sub ? h * 0.62 : h * 0.72, fit(name, w * 0.96, sub ? h * 0.62 : h * 0.8, 0.74), name, ink, mid) + (sub ? T(w / 2, h * 0.94, h * 0.22, sub, ink, mid) : ''));
const wall = (w, h, lines, ink) => svg(w, h, lines.map((l, i) => `<text x="${w / 2}" y="${(i + 0.8) * (h / lines.length)}" font-size="${fit(l, w * 0.94, (h / lines.length) * 0.86, 0.78)}" fill="${ink}" font-family="${SF}" font-weight="700" text-anchor="middle" opacity=".82" transform="rotate(${(i % 2 ? 0.8 : -1.1)} ${w / 2} ${h / 2})">${l}</text>`).join(''));
const poster = (a, b, t, sub, ink = '#fff') => svg(128, 180, `<defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${R(0, 0, 128, 180, 'url(#g)')}${R(0, 0, 128, 26, '#ffffffcc')}${T(64, 18, 11, 'THIS SATURDAY', '#111', mid)}${t.split(' ').map((l, i) => T(64, 66 + i * 34, fit(l, 118, 36, 0.72), l, ink, `${mid} font-family="Inter Display Black, Inter"`)).join('')}${R(0, 144, 128, 36, '#000a')}${T(64, 167, fit(sub, 116, 15, 0.6), sub, '#ffe08a', mid)}`);
const fan = `<circle cx="150" cy="80" r="66" fill="#3a3d3f"/>${[...Array(9)].map((_, i) => `<circle cx="150" cy="80" r="${8 + i * 7}" fill="none" stroke="#c9ccca" stroke-width="1.6"/>`).join('')}${[...Array(8)].map((_, i) => `<path d="M150 80L${150 + 66 * Math.cos((i * Math.PI) / 4)} ${80 + 66 * Math.sin((i * Math.PI) / 4)}" stroke="#c9ccca" stroke-width="3"/>`).join('')}`;
export const ITEMS = [
  ['bank', 760, 110, letters(760, 110, 'EKO COMMERCIAL BANK', '#ffffff')], ['bankbox', 420, 150, flex(420, 150, '#0b2f6b', '#0a2553', 'EKO BANK', 'Banking hall  |  ATM gallery 24/7')],
  ['atm', 260, 100, flex(260, 100, '#0b2f6b', '#0a2553', 'ATM', 'Cash withdrawal 24/7')],
  ['salon', 640, 150, flex(640, 150, '#a3195b', '#7a0f45', 'UNIQUE BEAUTY SALON', 'Hair  |  Nails  |  Make up  |  Spa')], ['bet', 640, 150, flex(640, 150, '#0a7a3b', '#065427', 'NaijaBet MEGA', 'Bet  |  POS cash point  |  Bills', '#ffe11a')],
  ['textile', 720, 150, flex(720, 150, '#7b1e12', '#5a130b', 'SABO TEXTILES', 'Ankara  |  Lace  |  Aso oke  |  Wholesale and retail', '#ffd98a')], ['phones', 720, 150, flex(720, 150, '#123c8c', '#0b2a66', 'VICTORY PHONES', 'Phones  |  Laptops  |  Repairs  |  Accessories')],
  ['hub', 520, 130, letters(520, 130, 'CcHUB', '#f4f4f2', 'co-creation hub')], ['buka', 420, 130, flex(420, 130, '#e8b008', '#c98f04', 'MAMA PUT BUKA', 'Amala  |  Ewedu  |  Jollof  |  Pounded yam', '#7a1408')],
  ['barber', 520, 130, flex(520, 130, '#141414', '#2a2a2a', 'EXECUTIVE BARBERS', 'Clean cuts since 2009', '#f3c64b')], ['park', 620, 120, flex(620, 120, '#f0c30c', '#d9a906', 'BROAD STREET TERMINUS', 'Obalende  |  CMS  |  Oshodi  |  Yaba', '#111')],
  ['law', 420, 120, flex(420, 120, '#f5f3ec', '#dcd8cb', 'ADEYEMI & CO', 'Barristers and solicitors  |  2nd floor', '#1c3b2a')], ['pharm', 420, 120, flex(420, 120, '#ffffff', '#e4efe6', 'GOODLIFE PHARMACY', 'Drugs  |  BP check  |  Tests', '#0a7a3b')],
  ['cafe', 420, 120, flex(420, 120, '#d3d6d9', '#b9bdc2', 'SPEEDNET CYBER CAFE', 'Printing  |  Passport photo  |  JAMB', '#b3121b')], ['tailor', 420, 120, flex(420, 120, '#34245e', '#211641', 'GODS TIME FASHION', 'Senator  |  Agbada  |  Bridal', '#fff')],
  ['school', 420, 120, flex(420, 120, '#0d5c8f', '#083f63', 'ISLAND COMPUTER SCHOOL', 'Admission in progress', '#fff')], ['courier', 420, 120, flex(420, 120, '#d8580b', '#b04404', 'SWIFTGO LOGISTICS', 'Same day delivery', '#fff')],
  ['notsale', 420, 150, wall(420, 150, ['THIS HOUSE IS', 'NOT FOR SALE'], '#8e1212')], ['nobill', 260, 60, wall(260, 60, ['POST NO BILL'], '#1b1b1b')], ['nopark', 260, 100, wall(260, 100, ['NO PARKING', 'BY ORDER'], '#a01515')],
  ['p1', 128, 180, poster('#0a7a3b', '#e6c229', 'NIGHT VIGIL', 'All are welcome')], ['p2', 128, 180, poster('#b3121b', '#2b0a3d', 'AFRO FIESTA', 'Live band and DJs', '#ffd400')], ['p3', 128, 180, poster('#19398a', '#1fa2c4', 'LAND FOR SALE', 'Epe  Ikorodu  Ibeju')], ['p4', 128, 180, poster('#e0a106', '#7a1408', 'HOME LESSON', 'WAEC and JAMB', '#fff')],
  ['ac', 220, 160, svg(220, 160, `${R(0, 0, 220, 160, '#d9d8d0')}${fan}${[...Array(10)].map((_, i) => R(12, 18 + i * 13, 58, 5, '#a9a89f')).join('')}`)],
  ['grille', 200, 200, svg(200, 200, `${R(0, 0, 200, 200, '#0000')}${[...Array(9)].map((_, i) => R(10 + i * 22, 0, 5, 200, '#e9e7df')).join('')}${R(0, 0, 200, 7, '#e9e7df')}${R(0, 96, 200, 6, '#e9e7df')}${R(0, 193, 200, 7, '#e9e7df')}`)],
  ['breeze', 200, 200, svg(200, 200, [...Array(16)].map((_, k) => { const x = (k % 4) * 50, y = (k >> 2) * 50; return `<path fill-rule="evenodd" fill="#cfc9ba" d="M${x} ${y}h50v50h-50zM${x + 25} ${y + 6}l19 19l-19 19l-19 -19z"/><circle cx="${x + 25}" cy="${y + 25}" r="6" fill="#cfc9ba"/>`; }).join(''))],
  ['drain', 120, 60, svg(120, 60, `${R(0, 0, 120, 60, '#5b5a55')}${[...Array(9)].map((_, i) => R(9 + i * 12, 8, 6, 44, '#161616')).join('')}`)],
  ['oil', 200, 200, svg(200, 200, `<defs><radialGradient id="o"><stop offset="0" stop-color="#0b0a09" stop-opacity=".62"/><stop offset=".6" stop-color="#0b0a09" stop-opacity=".28"/><stop offset="1" stop-color="#0b0a09" stop-opacity="0"/></radialGradient></defs><ellipse cx="100" cy="100" rx="98" ry="70" fill="url(#o)"/><ellipse cx="60" cy="126" rx="50" ry="40" fill="url(#o)"/>`)],
  ['taxi', 120, 60, svg(120, 60, `${R(0, 0, 120, 60, '#f4f4ee')}${T(60, 43, 40, 'TAXI', '#111', mid)}`)], ['nobridge', 760, 90, flex(760, 90, '#f0c30c', '#dcae05', 'USE THE BRIDGE. LAGOS DRIVERS NO DEY SEE FACE', 'Lagos road safety', '#111', 30)],
  ['airtime', 300, 110, flex(300, 110, '#f2c200', '#e0ae00', 'RECHARGE HERE', 'All networks  |  POS', '#111', 36)], ['ice', 200, 110, flex(200, 110, '#0a6fbf', '#075390', 'COLD DRINKS', 'Iced', '#fff', 28)],
];
const strip = async (id, w, h, a = 1) => { const c = await sharp(S + `${id}/1K-JPG/${id}_1K-JPG_Color.jpg`).resize(w, h, { fit: 'fill' }).removeAlpha().raw().toBuffer(), o = await sharp(S + `${id}/1K-JPG/${id}_1K-JPG_Opacity.jpg`).resize(w, h, { fit: 'fill' }).greyscale().raw().toBuffer(); const b = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { b[i * 4] = c[i * 3] * 0.8 + 16; b[i * 4 + 1] = c[i * 3 + 1] * 0.75 + 14; b[i * 4 + 2] = c[i * 3 + 2] * 0.8 + 10; const x = (i % w) / w; const edge = Math.min(1, Math.min(x, 1 - x) * 12); b[i * 4 + 3] = o[i] * 0.62 * edge * a; } return sharp(b, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(); };
export async function atlas() {
  const all = await Promise.all(ITEMS.map(async ([id, w, h, s]) => ({ id, w, h, b: /^(ac|grille|breeze|drain|oil|taxi)$/.test(id) ? await sharp(Buffer.from(s)).png().toBuffer() : await sharp(await sharp(Buffer.from(s)).png().toBuffer()).composite([{ input: await sharp(await strip('Leaking005', w, h, 0.5)).png().toBuffer(), blend: 'atop' }]).modulate({ saturation: 0.86, brightness: 0.95 }).png().toBuffer() })));
  for (const [i, id] of ['Leaking001', 'Leaking003', 'Leaking005'].entries()) all.push({ id: `leak${i}`, w: 500, h: 250, b: await strip(id, 500, 250) });
  all.sort((a, b) => b.h - a.h); let x = 4, y = 4, row = 0; const at = {}, comp = [];
  for (const o of all) { if (x + o.w + 8 > W) { x = 4; y += row + 8; row = 0; } comp.push({ input: o.b, left: x, top: y }); at[o.id] = [x / W, y / H, o.w / W, o.h / H, o.w / o.h]; x += o.w + 8; row = Math.max(row, o.h); }
  const h = y + row + 4; if (h > H) throw new Error('full');
  for (const k in at) { at[k][1] *= H / h; at[k][3] *= H / h; }
  // (the colour runs on under the clear parts, so nothing gets a dark rim when seen small)
  await sharp({ create: { width: W, height: h, channels: 4, background: { r: 120, g: 116, b: 106, alpha: 0 } } }).composite(comp).webp({ quality: 86, alphaQuality: 80 }).toFile('out/signs.webp'); console.log('signs', y + row, h, fs.statSync('out/signs.webp').size); return at;
}
if (process.argv[1]?.endsWith('atlas.mjs')) { const a = await atlas(); fs.writeFileSync('out/atlas.json', JSON.stringify(a)); }
