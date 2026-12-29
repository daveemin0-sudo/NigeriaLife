import { EXPRESS } from '../world/expressway/layout';
import { SOUTH_LAND } from '../world/south/SouthLayout';
import { BANANA, FALOMO_BRIDGE, IKOYI_LAND } from '../world/ikoyi/IkoyiLayout';
import { EKO_ROAD, WEST, WEST_LAND } from '../world/west/WestLayout';
import { LEKKI, LEKKI_BEACH, LEKKI_LINK, LEKKI_NORTH } from '../world/lekki/LekkiLayout';

/**
 * The whole of Lagos on one sheet, as a chart: 35 km of road that the real map can only show a stretch of at a
 * time. The islands are drawn at one scale; the mainland and the long road to Epe are drawn shorter than they
 * are, so that all of it can be read on a phone. A place on it is tapped to go there.
 */
const W = 400;
const H = 560;
/** Across: the islands take the left of the sheet, the 27 km to the refinery the right. Down: the mainland the upper part */
const X = (x: number): number => (x < 1080 ? 88 + x * 0.103 : 199 + (x - 1080) * 0.0068);
const Z = (z: number): number => (z < -1300 ? 300 + (z + 1300) * 0.0445 : 300 + (z + 1300) * 0.106);

const PLACES: Array<[name: string, x: number, z: number, side: 'l' | 'r' | 'u' | 'd' | 'U' | 'D', big?: boolean]> = [
  ['Agege', 0, -6700, 'r'], ['Ikeja', 0, -6000, 'r', true], ['Airport', 0, -5085, 'r', true], ['Oshodi', 0, -4800, 'l'], ['Mushin', 0, -4250, 'r'], ['Yaba', 0, -3470, 'r'], ['Third Mainland Bridge', 0, -1950, 'r'],
  ['Surulere', WEST.x, -3300, 'r'], ['Eko Bridge', -295, EKO_ROAD.fixed, 'u'], ['Apapa', WEST.x, 130, 'r', true],
  ['Broad Street', 0, 0, 'r', true], ['Ikoyi', 480, -180, 'u', true], ['Banana Island', BANANA.x, BANANA.z, 'u'], ['Victoria Island', 560, 316, 'd', true], ['Eko Atlantic', 120, 818, 'd'],
  ['Lekki Phase 1', 2620, 316, 'U'], ['Chevron', 6950, 316, 'd'], ['Ajah', 10560, 316, 'u', true], ['Sangotedo', 13160, 316, 'D'], ['Awoyaya', 14660, 316, 'U'], ['Eleko', 20500, 316, 'd'], ['Free Zone', 25730, 316, 'u'], ['Refinery', 28330, 316, 'D', true],
];

function drawing(at: { x: number; z: number }, me: { x: number; z: number } | null): string {
  const land = (minX: number, maxX: number, minZ: number, maxZ: number, r = 8) => `<rect x="${X(minX)}" y="${Z(minZ)}" width="${X(maxX) - X(minX)}" height="${Z(maxZ) - Z(minZ)}" rx="${r}" fill="#e9e4d3" stroke="#cfc8b0"/>`;
  const road = (points: Array<[number, number]>, wide = 4) => {
    const d = `M${points.map(([x, z]) => `${X(x).toFixed(1)} ${Z(z).toFixed(1)}`).join('L')}`;
    return `<path d="${d}" stroke="#fff" stroke-width="${wide + 2.4}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#f2a93b" stroke-width="${wide}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  const south = SOUTH_LAND.map((l) => land(l.minX, l.maxX, l.minZ, l.maxZ)).join('');
  const names = PLACES.map(([name, x, z, side, big], i) => {
    const [px, py] = [X(x), Z(z)];
    const [tx, ty, anchor] = side === 'r' ? [px + 11, py + 4, 'start'] : side === 'l' ? [px - 11, py + 4, 'end'] : side === 'u' ? [px, py - 11, 'middle'] : side === 'd' ? [px, py + 20, 'middle'] : side === 'U' ? [px, py - 30, 'middle'] : [Math.min(px, 366), py + 38, 'middle'];
    // (named further off where they stand close together, with a line to each)
    const lead = side === 'U' ? `<path d="M${px} ${py - 6}V${py - 27}" stroke="#0e7a4e"/>` : side === 'D' ? `<path d="M${px} ${py + 6}V${py + 26}" stroke="#0e7a4e"/>` : '';
    return `<g class="whole-place" data-i="${i}" tabindex="0" role="button" aria-label="${name}">${lead}<circle cx="${px}" cy="${py}" r="17" fill="transparent"/><circle cx="${px}" cy="${py}" r="${big ? 5 : 4}" fill="#fff" stroke="#0e7a4e" stroke-width="2.4"/><text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${big ? 13 : 11}" font-weight="${big ? 800 : 700}">${name}</text></g>`;
  }).join('');
  const spot = (p: { x: number; z: number }, inner: string) => `<g transform="translate(${X(p.x)} ${Z(p.z)})">${inner}</g>`;
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#a9d6e5"/>
    ${land(-1100, 1900, EXPRESS.from, EXPRESS.lagoonFrom, 10)}${land(-1100, WEST_LAND.shore, EXPRESS.lagoonFrom - 300, WEST_LAND.south)}
    ${land(-160, 130, EXPRESS.lagoonTo, 160)}
    ${land(IKOYI_LAND.minX, IKOYI_LAND.maxX, IKOYI_LAND.minZ, IKOYI_LAND.maxZ)}
    <ellipse cx="${X(BANANA.x)}" cy="${Z(BANANA.z)}" rx="24" ry="11" fill="#e9e4d3" stroke="#cfc8b0"/>
    ${south}${land(1080, LEKKI.to + 700, LEKKI_NORTH, LEKKI_BEACH.surf, 6)}
    <text x="214" y="236" class="whole-water">Lagos Lagoon</text><text x="214" y="545" class="whole-water">Atlantic Ocean</text>
    ${road([[0, -3720], [WEST.x, -3720], [WEST.x, 240]], 2.6)}${road([[WEST.x, -62], [0, -62]], 2.6)}
    ${road([[60, 0], [480, -64], [LEKKI_LINK.to, LEKKI_LINK.fixed]], 2.6)}${road([[FALOMO_BRIDGE.x, -600], [FALOMO_BRIDGE.x, 620]], 2.6)}
    ${road([[0, EXPRESS.from + 20], [0, 780]])}${road([[0, 316], [LEKKI.to, 316]])}
    ${names}
    ${me ? spot(me, '<circle r="8" fill="#2563eb" opacity=".25"/><circle r="5" fill="#2563eb" stroke="#fff" stroke-width="2"/>') : ''}
    ${spot(at, '<rect x="-9" y="-9" width="18" height="18" rx="4" fill="none" stroke="#b91c1c" stroke-width="2.4"/>')}
  </svg>`;
}

/** Shows the sheet over `root`; `go` is told where on the road the place that was tapped is */
export function showWholeLagos(root: HTMLElement, at: { x: number; z: number }, me: { x: number; z: number } | null, go: (x: number, z: number) => void): void {
  root.querySelector('#whole-lagos')?.remove();
  const sheet = document.createElement('div');
  sheet.id = 'whole-lagos';
  sheet.className = 'whole-lagos';
  sheet.innerHTML = `<div class="whole-card" role="dialog" aria-label="All of Lagos"><header><b>All of Lagos</b><span>Agege to the refinery, 35 km. Tap a place to see it.</span><button type="button" class="whole-close" aria-label="Close">✕</button></header>${drawing(at, me)}</div>`;
  const close = () => sheet.remove();
  sheet.addEventListener('pointerdown', (e) => e.stopPropagation());
  sheet.addEventListener('wheel', (e) => e.stopPropagation());
  sheet.addEventListener('click', (e) => {
    e.stopPropagation();
    const hit = (e.target as Element).closest<SVGGElement>('.whole-place');
    if (hit) {
      const [, x, z] = PLACES[Number(hit.dataset.i)];
      close();
      go(x, z);
    } else if (e.target === sheet || (e.target as Element).closest('.whole-close')) close();
  });
  root.appendChild(sheet);
}
