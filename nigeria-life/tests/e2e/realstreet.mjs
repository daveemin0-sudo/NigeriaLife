// Broad Street made from photographs (src/world/street/real): that it comes, costs little, keeps every door and
// pavement open, is lit by the hour, and that a phone which cannot fetch it keeps the street it had.
import { closeDialogs, newPlayer, open, wait } from './lib.mjs';

const VERY_LOW = `try{localStorage.setItem('nigerialife.graphics',JSON.stringify({level:'veryLow',chosen:true,version:2}))}catch{}`;
const settled = "window.game.world.realStreet.ready && window.game.world.realStreet.group.visible || window.game.world.realStreet.failed";

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx, { w: 360, h: 780, before: VERY_LOW });
  await closeDialogs(page).catch(() => {});
  const gl = [];
  page.on('console', (m) => /GL_INVALID|Shader Error/.test(m.text()) && gl.push(m.text().slice(0, 160)));
  await page.waitForFunction(settled, { timeout: 90000 });
  // The rest of Lagos follows it: its shade is the last thing to come
  await page.waitForFunction('window.game.world.realStreet.shadeTriangles > 0 || window.game.world.realStreet.failed', { timeout: 60000 }).catch(() => {});
  await wait(1500);

  const cost = await page.evaluate(() => {
    const s = window.game.world.realStreet;
    let triangles = 0;
    const own = s.group.children.filter((m) => m.name !== 'real city' && m.name !== 'building sites');
    own.forEach((m) => (triangles += m.geometry.index.count / 3));
    return { ready: s.ready, failed: s.failed, meshes: own.length, triangles, inScene: own.every((m) => m.visible) };
  });
  check('realstreet: the photographed Broad Street comes once the game is open, in at most a dozen draws and 150,000 triangles', cost.ready && !cost.failed && cost.meshes <= 12 && cost.triangles < 150000, cost);

  const city = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const { realStreet: s, cityDensity } = g.world;
    const { fabric } = cityDensity;
    const all = s.group.children.find((m) => m.name === 'real city');
    if (!all) return { missing: true };
    const draws = [];
    all.traverse((o) => o.isMesh && draws.push(o.name));
    const walls = draws.length && all.getObjectByName('real blocks').children.find((m) => m.name === 'real blocks');
    // Each building fills the plot its plain one stood on: no more, or people would walk into walls that are not there
    const m = new T.Matrix4();
    const box = new T.Box3();
    const off = [];
    const open = fabric.bodies.filter((b) => !(Math.abs((b.minX + b.maxX) / 2) < 30 && (b.minZ + b.maxZ) / 2 > -47 && (b.minZ + b.maxZ) / 2 < 43));
    for (const b of open) {
      const [x, z] = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
      let best = null;
      for (let i = 0; i < walls.instanceCount; i++) {
        walls.getMatrixAt(i, m);
        if (Math.hypot(m.elements[12] - x, m.elements[14] - z) < 0.05) best = i;
      }
      if (best === null) { off.push(['none at', Math.round(x), Math.round(z)]); continue; }
      walls.getMatrixAt(best, m);
      walls.getBoundingBoxAt(walls.getGeometryIdAt(best), box).applyMatrix4(m);
      // (eaves, balconies and hoods hang out over the pavement, above anybody's head)
      const short = Math.min(b.maxX - b.minX - (box.max.x - box.min.x), b.maxZ - b.minZ - (box.max.z - box.min.z));
      const past = Math.max(b.minX - box.min.x, box.max.x - b.maxX, b.minZ - box.min.z, box.max.z - b.maxZ);
      if (short > 0.5 || past > 2.2) off.push([Math.round(x), Math.round(z), +short.toFixed(2), +past.toFixed(2)]);
    }
    return { buildings: open.length, off: off.slice(0, 5), draws, old: [...fabric.houses, ...fabric.paved].filter((o) => o.visible).length, shade: s.shadeTriangles };
  });
  check('realstreet: the rest of Lagos follows in at most six draws, each building on the plot of the plain one it takes the place of', !city.missing && city.buildings > 40 && !city.off.length && city.draws.length <= 6 && !city.old && city.shade < 30000, city);

  const same = await page.evaluate(() => {
    const w = window.game.world;
    const inside = () => true;
    const now = w.standingOnTheGround().filter((o) => inside(o) && !/^Broad Street #/.test(o.owner));
    // What was taken out of sight, counted again as if nothing had been: the solids must be the same
    const hidden = [];
    w.scene.traverse((o) => { if (o.userData?.redrawn) { hidden.push(o); o.visible = true; } });
    const then = w.standingOnTheGround().filter((o) => inside(o) && !/^Broad Street #/.test(o.owner));
    hidden.forEach((o) => (o.visible = false));
    return { hidden: hidden.length, now: now.length, then: then.length };
  });
  check('realstreet: the street drawn before is out of sight, and everything solid in the city is solid still', same.hidden > 100 && same.now === same.then && same.now > 10, same);

  const doors = await page.evaluate(() => {
    const w = window.game.world;
    const list = w.planInput().doors.filter((d) => Math.abs(d.x) < 14 && d.z > -46 && d.z < 42);
    const mine = w.realStreet.obstructions();
    const shut = list.filter((d) => mine.some((o) => d.x > o.minX - 0.35 && d.x < o.maxX + 0.35 && d.z > o.minZ - 0.35 && d.z < o.maxZ + 0.35));
    // The lane people walk in, both sides
    const lane = mine.filter((o) => o.height > 0.4 && ((o.minX < 11.6 && o.maxX > 9.2) || (o.maxX > -11.6 && o.minX < -9.2)));
    return { doors: list.length, shut: shut.map((d) => d.name), lane: lane.length };
  });
  check('realstreet: nothing new stands in front of a door or in the lane people walk', doors.doors >= 8 && !doors.shut.length && !doors.lane, doors);

  const light = await page.evaluate(async () => {
    const g = window.game;
    const at = async (hour) => {
      g.world.skyEnvironment.setHour(hour);
      const m = g.world.realStreet.group.children.find((c) => c.name.startsWith('main'));
      const u = g.renderer.properties.get(m.material).uniforms;
      for (let i = 0; i < 20 && u.uNight.value !== (hour > 19 ? 1 : 0); i++) await new Promise((r) => setTimeout(r, 300));
      await new Promise((r) => setTimeout(r, 600));
      return { night: u.uNight.value, lift: u.uSkyLift.value.r, shade: u.uSunShade.value };
    };
    return { noon: await at(13), night: await at(22) };
  });
  check('realstreet: sunlit with shade at one, its windows and shops lit at ten', light.noon.night === 0 && light.noon.shade > 0.9 && light.noon.lift > 1.5 && light.night.night === 1 && light.night.lift < 1.05, light);

  const drawn = await page.evaluate(async () => {
    const g = window.game;
    g.world.skyEnvironment.setHour(13);
    g.player.mesh.position.set(9, 0.28, -10);
    await new Promise((r) => setTimeout(r, 2500));
    let shadow = null;
    g.player.mesh.traverse((o) => { if (o.name === 'person shadow' && o.material.type === 'ShaderMaterial') shadow = o; });
    return { shadow: !!shadow, drawn: shadow?.visible, calls: g.renderer.info.render.calls };
  });
  check('realstreet: the player throws a shadow there, and nothing on the way failed to draw', drawn.shadow && drawn.drawn && !gl.length, { ...drawn, gl: gl.slice(0, 2) });
  // Seen by somebody standing in the road past either end of the new street: tarmac, not the bare ground under it
  const ends = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    g.world.skyEnvironment.setHour(13);
    const target = new T.WebGLRenderTarget(8, 8);
    const cam = new T.PerspectiveCamera(3, 1, 0.1, 900);
    cam.layers.mask = g.cameraManager.camera.layers.mask;
    const px = new Uint8Array(8 * 8 * 4);
    return [-105, -98, 70, 90].map((z) => {
      const seen = [-4.6, -2.6, 2.6, 4.6].map((x) => {
        cam.position.set(x, 1.7, z);
        cam.lookAt(x, 0, z + 12);
        cam.updateMatrixWorld();
        g.renderer.setRenderTarget(target);
        g.renderer.render(g.scene, cam);
        g.renderer.readRenderTargetPixels(target, 0, 0, 8, 8, px);
        g.renderer.setRenderTarget(null);
        let warm = 0;
        for (let i = 0; i < px.length; i += 4) warm += px[i] - px[i + 2];
        return Math.round(warm / 64);
      });
      return { z, warm: seen.sort((a, b) => a - b)[1] };
    });
  });
  check('realstreet: the road runs on past both ends of the new street', ends.every((e) => e.warm < 25), ends);
  await page.close();

  // A phone that cannot fetch it
  const poor = await newPlayer(browser);
  const second = await open(poor, { w: 360, h: 780, before: `${VERY_LOW};{const f=window.fetch;window.fetch=(u,...a)=>/models\\/street\\//.test(String(u.url??u))?Promise.reject(new TypeError('offline')):f(u,...a);window.Worker=undefined}` });
  await second.page.waitForFunction(settled, { timeout: 90000 }).catch(() => {});
  const kept = await second.page.evaluate(() => {
    const w = window.game.world;
    let hidden = 0;
    w.scene.traverse((o) => { if (o.userData?.redrawn) hidden += 1; });
    return { failed: w.realStreet.failed, shown: w.realStreet.group.visible, hidden, extra: w.realStreet.obstructions().length };
  });
  check('realstreet: a phone that cannot fetch it keeps the street as it was, with nothing hidden and nothing in the way', kept.failed && !kept.hidden && !kept.extra, kept);
  await second.page.close();

  // One that gets Broad Street and then loses its connection
  const third = await open(await newPlayer(browser), { w: 360, h: 780, before: `${VERY_LOW};{const f=window.fetch;window.fetch=(u,...a)=>/blocks\\.glb/.test(String(u.url??u))?Promise.reject(new TypeError('offline')):f(u,...a)}` });
  await third.page.waitForFunction(settled, { timeout: 90000 }).catch(() => {});
  await wait(4000);
  const half = await third.page.evaluate(() => {
    const { realStreet: s, cityDensity, roads } = window.game.world;
    return { street: s.ready && s.group.visible && !s.failed, city: s.group.children.some((m) => m.name === 'real city'), plain: cityDensity.fabric.houses.every((o) => o.visible) && roads.paved.every((o) => o.visible) };
  });
  check('realstreet: with Broad Street in and the rest out of reach, the rest stays as it was', half.street && !half.city && half.plain, half);
}
