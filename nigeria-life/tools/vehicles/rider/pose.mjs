// pose.mjs  real people on the real okada and in the real keke, taken out of the game's own code as triangles with their
// colours: node pose.mjs [who ...] with the game's dev server on port 4313. Writes raw-<who>.json for far.mjs
import fs from 'fs';
const { launch } = await import(process.env.GAME_E2E ?? '../../../tests/e2e/lib.mjs');
const M = { gender: 'male', skinTone: '#5b3a29', hairColor: '#111111', hat: 'none', shoesColor: '#222222' };
const PALE = '#ffffff'; // (what is worn on top is dyed in the traffic, each one his own)
/** Who, on what, sat where, looking how. The passengers hold on at the rider's waist, or rest their hands on their knees */
const PEOPLE = {
  okada_man: ['okada', null, { ...M, outfit: 'casual_tee', shirtColor: PALE, topColor: PALE, trouserColor: '#2b3240', pantsColor: '#2b3240', face: 'm2' }],
  okada_back_m: ['okada', { hips: { y: 0.9, z: -0.72 }, lean: 0.1, grip: { x: 0.17, y: 1.05, z: -0.46 }, foot: { x: 0.24, y: 0.41, z: -0.46 } }, { ...M, outfit: 'casual_tee', shirtColor: PALE, topColor: PALE, trouserColor: '#3a332b', pantsColor: '#3a332b', face: 'm3' }],
  okada_back_w: ['okada', { hips: { y: 0.9, z: -0.72 }, lean: 0.1, grip: { x: 0.17, y: 1.05, z: -0.46 }, foot: { x: 0.24, y: 0.41, z: -0.46 } }, { ...M, gender: 'female', outfit: 'casual_tee', shirtColor: PALE, topColor: PALE, trouserColor: '#26324a', pantsColor: '#26324a', face: 'f2' }],
  keke_man: ['keke', null, { ...M, outfit: 'casual_tee', shirtColor: PALE, topColor: PALE, trouserColor: '#2b3240', pantsColor: '#2b3240', face: 'm3' }],
  keke_m: ['keke', { hips: { y: 0.75, z: -0.74 }, lean: -0.1, grip: { x: 0.13, y: 0.87, z: -0.4 }, foot: { x: 0.12, y: 0.345, z: -0.22 } }, { ...M, outfit: 'casual_tee', shirtColor: PALE, topColor: PALE, trouserColor: '#20242c', pantsColor: '#20242c', face: 'm2' }],
  keke_w: ['keke', { hips: { y: 0.75, z: -0.74 }, lean: -0.1, grip: { x: 0.12, y: 0.87, z: -0.4 }, foot: { x: 0.1, y: 0.345, z: -0.22 } }, { ...M, gender: 'female', outfit: 'casual_tee', shirtColor: PALE, topColor: PALE, trouserColor: '#4a2a3c', pantsColor: '#4a2a3c', face: 'f2' }],
};
const b = await launch();
const page = await b.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 200)));
await page.goto('http://localhost:4313/manifest.json');
for (const who of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PEOPLE)) {
  const out = await page.evaluate(async ([kind, place, look]) => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => null) ?? await import('/@id/three');
    const [{ BikeRider, RIDER_PLACES }, { dressRealCar }, { PeopleLibrary }] = await Promise.all([import('/src/world/vehicles/BikeRider.ts'), import('/src/world/vehicles/RealCars.ts'), import('/src/graphics/people/real/PeopleLibrary.ts')]);
    await PeopleLibrary.prepare();
    const bike = new THREE.Group();
    await dressRealCar(bike, [], kind, 0x9c1c1c);
    if (place) RIDER_PLACES.posed = place;
    const r = new BikeRider();
    r.seat(bike, place ? 'posed' : kind, look);
    await new Promise((q) => setTimeout(q, 6000));
    r.pose(0);
    bike.updateMatrixWorld(true);
    const res = [];
    const px = new Map();
    const read = (t) => {
      if (!t?.image) return null;
      if (!px.has(t)) {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(t.image, 0, 0, 512, 512);
        px.set(t, { d: g.getImageData(0, 0, 512, 512).data, t });
      }
      return px.get(t);
    };
    const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const inv = bike.matrixWorld.clone().invert();
    bike.traverse((o) => {
      if (!o.isSkinnedMesh || !o.visible) return;
      const g = o.geometry, m = o.material, p = g.getAttribute('position'), uv = g.getAttribute('uv'), part = g.getAttribute('part'), col = g.getAttribute('color');
      if (!p) return;
      const M = inv.clone().multiply(o.matrixWorld), v = new THREE.Vector3(), P = [], C = [], W = [], im = read(m.map), own = m.userData.own;
      // (the part each corner is of: 1 skin, 2 what is worn on top, 3 below it)
      const of = (i) => (part && own ? Math.floor(part.getX(i) + 0.5) : 0);
      const tint = (i) => { if (!part || !own) return [m.color.r, m.color.g, m.color.b]; const k = of(i), c = k < 1 ? null : k < 2 ? own.P_SKIN.value : k < 3 ? own.P_TOP.value : own.P_BOTTOM.value; return c ? [c.r, c.g, c.b] : [1, 1, 1]; };
      o.skeleton.update();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        o.applyBoneTransform(i, v);
        v.applyMatrix4(M);
        P.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4));
        W.push(of(i) === 2 ? 1 : 0);
        let c = [1, 1, 1];
        if (im && uv) {
          let x = uv.getX(i), y = uv.getY(i);
          x -= Math.floor(x); y -= Math.floor(y);
          if (im.t.flipY) y = 1 - y;
          const q = (Math.min(511, (y * 512) | 0) * 512 + Math.min(511, (x * 512) | 0)) * 4;
          c = [lin(im.d[q] / 255), lin(im.d[q + 1] / 255), lin(im.d[q + 2] / 255)];
        }
        const t = tint(i);
        C.push(...c.map((q, k) => +(q * t[k] * (col ? [col.getX(i), col.getY(i), col.getZ(i)][k] : 1)).toFixed(4)));
      }
      res.push({ name: o.name, mat: m.name, P, C, W, I: Array.from(g.index ? g.index.array : [...Array(p.count).keys()]) });
    });
    return res;
  }, PEOPLE[who]);
  fs.writeFileSync(`raw-${who}.json`, JSON.stringify(out));
  console.log(who, ...out.map((o) => `${o.name}/${o.mat} ${o.P.length / 3} ${o.I.length / 3} top ${o.W.filter(Boolean).length}`));
}
await b.close();
