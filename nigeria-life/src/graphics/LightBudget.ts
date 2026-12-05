import * as THREE from 'three';

/**
 * A home may have a lamp in every corner, but a phone draws a picture with only a few real lights. Each
 * one makes every surface in view slower to draw, and a change in how many there are makes the game
 * rebuild every shader: the villa, with forty, froze on the way in.
 *
 * So the lamps of a place are kept as they are (named, placed, dimmed at night by whatever dims them)
 * but are never drawn. A few real lights are handed, moment to moment, to the lamps that matter most
 * where the player stands, made a little brighter so that spot is as bright as with every lamp lit.
 * The sky fills of the rooms become one. The number of real lights never changes, so nothing is
 * compiled again as they move from lamp to lamp.
 */
type Lamp = THREE.PointLight | THREE.SpotLight;

interface Slot {
  light: THREE.PointLight;
  lamp: Lamp | null;
  level: number;
}

/** Keeps a light as a lamp of a place with a budget: it is never drawn itself. */
export function parkLamp(light: THREE.Light): void {
  light.userData.parked = true;
  light.visible = false;
}

/** How much of a lamp reaches a point this far off: as the renderer works it out */
function reach(d: number, cutoff: number, decay: number): number {
  let fall = 1 / Math.max(Math.pow(d, decay), 0.01);
  if (cutoff > 0) {
    const r = Math.min(1, Math.max(0, 1 - Math.pow(d / cutoff, 4)));
    fall *= r * r;
  }
  return fall;
}

const at = new THREE.Vector3();
const where = new THREE.Vector3();
const tint = new THREE.Color();
const ground = new THREE.Color();

export class LightBudget {
  private lamps: Lamp[] = [];
  private skies: THREE.HemisphereLight[] = [];
  private slots: Slot[] = [];
  private sky: THREE.HemisphereLight;
  private scanIn = 1;
  private scored: Array<{ lamp: Lamp; score: number }> = [];

  private root: THREE.Object3D;

  constructor(root: THREE.Object3D, count = 4) {
    this.root = root;
    for (let i = 0; i < count; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 8, 2);
      light.name = 'budget lamp';
      light.userData.budget = true;
      root.add(light);
      this.slots.push({ light, lamp: null, level: 0 });
    }
    this.sky = new THREE.HemisphereLight(0xffffff, 0x444444, 0);
    this.sky.name = 'budget sky';
    this.sky.userData.budget = true;
    root.add(this.sky);
    this.adopt();
  }

  /** Takes in every light of the place not yet kept: call it whenever lights may have been added */
  public adopt(): void {
    // Found afresh each time, so a lamp taken out with its room is let go
    this.lamps = [];
    this.skies = [];
    this.root.traverse((o) => {
      const light = o as THREE.Light;
      if (!light.isLight || light.userData.budget) return;
      if ((light as THREE.HemisphereLight).isHemisphereLight) {
        this.skies.push(light as THREE.HemisphereLight);
      } else if ((light as THREE.PointLight).isPointLight || (light as THREE.SpotLight).isSpotLight) {
        this.lamps.push(light as Lamp);
      } else {
        return;
      }
      // A lamp something switched on again by showing it: on, and still not drawn
      if (light.visible || !light.userData.parked) parkLamp(light);
    });
  }

  /** Is this lamp's room (and everything it hangs in) shown? */
  private shown(lamp: THREE.Object3D): boolean {
    for (let o = lamp.parent; o; o = o.parent) {
      if (!o.visible) return false;
      if (o === this.root) return true;
    }
    return false;
  }

  /** Every frame: the real lights go to the lamps that light the player's spot most. `player` in the world */
  public update(delta: number, player: THREE.Vector3 | null): void {
    this.scanIn -= delta;
    if (this.scanIn <= 0) {
      this.scanIn = 1;
      this.adopt();
    }
    for (const lamp of this.lamps) if (lamp.visible) parkLamp(lamp);
    const mask = this.root.layers.mask;
    for (const s of this.slots) s.light.layers.mask = mask;
    this.sky.layers.mask = mask;

    // The rooms' sky fills: one light, as bright as all of them together
    let total = 0;
    tint.setRGB(0, 0, 0);
    ground.setRGB(0, 0, 0);
    for (const sky of this.skies) {
      if (sky.visible) parkLamp(sky);
      if (!this.shown(sky) || sky.intensity <= 0) continue;
      total += sky.intensity;
      tint.r += sky.color.r * sky.intensity; tint.g += sky.color.g * sky.intensity; tint.b += sky.color.b * sky.intensity;
      ground.r += sky.groundColor.r * sky.intensity; ground.g += sky.groundColor.g * sky.intensity; ground.b += sky.groundColor.b * sky.intensity;
    }
    this.sky.intensity = total;
    if (total > 0) {
      this.sky.color.setRGB(tint.r / total, tint.g / total, tint.b / total);
      this.sky.groundColor.setRGB(ground.r / total, ground.g / total, ground.b / total);
    }

    if (!player) return;
    at.set(player.x, player.y + 1.1, player.z);
    this.scored.length = 0;
    let all = 0;
    for (const lamp of this.lamps) {
      if (lamp.intensity <= 0 || !this.shown(lamp)) continue;
      lamp.getWorldPosition(where);
      const score = lamp.intensity * reach(where.distanceTo(at), lamp.distance, lamp.decay);
      if (score <= 0) continue;
      all += score;
      this.scored.push({ lamp, score });
    }
    this.scored.sort((a, b) => b.score - a.score);
    const chosen = this.scored.slice(0, this.slots.length);
    let kept = 0;
    for (const c of chosen) kept += c.score;
    // Made up so the player's spot is lit as by every lamp, within reason
    const boost = kept > 0 ? Math.min(2.5, Math.max(1, all / kept)) : 1;

    const wanted = chosen.map((c) => c.lamp);
    const free = wanted.filter((lamp) => !this.slots.some((s) => s.lamp === lamp));
    const ease = Math.min(1, delta * 6);
    for (const s of this.slots) {
      const keep = s.lamp !== null && wanted.includes(s.lamp);
      // A lamp no longer among the brightest fades out before its light goes to another
      if (!keep && (s.level < 0.03 || s.lamp === null) && free.length) {
        s.lamp = free.shift()!;
      }
      const on = s.lamp !== null && wanted.includes(s.lamp);
      s.level += ((on ? 1 : 0) - s.level) * ease;
      const lamp = s.lamp;
      if (!lamp) {
        s.light.intensity = 0;
        continue;
      }
      lamp.getWorldPosition(where);
      s.light.position.copy(this.root.worldToLocal(where));
      s.light.color.copy(lamp.color);
      s.light.distance = lamp.distance;
      s.light.decay = lamp.decay;
      s.light.intensity = lamp.intensity * boost * s.level;
    }
  }
}
