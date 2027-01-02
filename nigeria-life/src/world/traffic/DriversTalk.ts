import * as THREE from 'three';

/**
 * What a driver who is hooted at says back, out of the window: a few words over their car for a moment. Every line
 * is drawn once and kept; at most two show at a time.
 */

const LINES = {
  moves: ['Okay, okay, pass!', 'Oya, dey go!', "I'm coming out, calm down!", 'Pass, my oga!'],
  hurries: ['I dey move na!', "Okay, I'm going!", 'No vex, I dey go!'],
  lets: ['Oya, enter!', 'Enter, my oga!', 'I don see you, enter!', 'Okay, come in!'],
  refuses: ['Wait your turn na!', 'I dey rush too o!', 'No space here!'],
  stays: ['Where you want make I enter?', 'Fly go na!', 'Oga, calm down!', 'Go-slow dey front!'],
} as const;
export type Answer = keyof typeof LINES;

const SHOWN = 2;
const SECONDS = 2.6;
/** How wide a line's picture is on the screen, px: read as easily far off as near, on any phone */
const WIDE = 190;
/** How high over the road the words hang, over each kind of vehicle */
const HEIGHT: Record<string, number> = { danfo: 2.9, brt: 3.8, truck: 3.6, tanker: 3.8, delivery_van: 3, okada: 2.3, keke: 2.4 };

export class DriversTalk {
  public readonly group = new THREE.Group();
  private readonly pictures = new Map<string, THREE.CanvasTexture>();
  private readonly bubbles: Array<{ sprite: THREE.Sprite; of: object | null; left: number; seen: boolean }> = [];

  constructor() {
    this.group.name = 'drivers talk';
    // (a picture from the start, so the first words build no new shader)
    const blank = new THREE.CanvasTexture(document.createElement('canvas'));
    blank.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < SHOWN; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: blank, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, toneMapped: false, fog: false }));
      // It stands on its point, over the roof
      sprite.center.set(0.5, 0.09);
      sprite.frustumCulled = false;
      sprite.onBeforeRender = (_r, _s, camera) => {
        const wide = (WIDE * 2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2))) / window.innerHeight;
        sprite.matrixWorld.makeScale(wide, (wide * 112) / 512, 1).setPosition(sprite.position);
      };
      sprite.visible = false;
      sprite.renderOrder = 5;
      this.group.add(sprite);
      this.bubbles.push({ sprite, of: null, left: 0, seen: false });
    }
  }

  private picture(line: string): THREE.CanvasTexture {
    const had = this.pictures.get(line);
    if (had) return had;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const g = c.getContext('2d')!;
    g.font = '600 40px Outfit Variable, Arial, sans-serif';
    const wide = Math.min(500, g.measureText(line).width + 56);
    const x = (512 - wide) / 2;
    g.fillStyle = 'rgba(17,20,26,0.82)';
    g.beginPath();
    g.roundRect(x, 8, wide, 72, 30);
    g.fill();
    g.beginPath();
    g.moveTo(244, 78);
    g.lineTo(268, 78);
    g.lineTo(256, 102);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(line, 256, 46, wide - 36);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.pictures.set(line, t);
    return t;
  }

  /** `who` says something back; `roll` (0 to 1) picks which of the lines for it */
  public say(who: object, answer: Answer, roll: number): void {
    const lines = LINES[answer];
    const bubble = this.bubbles.find((b) => b.of === who) ?? this.bubbles.find((b) => !b.of);
    if (!bubble) return;
    bubble.of = who;
    bubble.left = SECONDS;
    bubble.seen = false;
    const material = bubble.sprite.material;
    material.map = this.picture(lines[Math.floor(roll * lines.length) % lines.length]);
  }

  /** Where one of the vehicles is this frame: words of its driver go with it */
  public follow(who: object, x: number, z: number, kind: string): void {
    for (const b of this.bubbles) {
      if (b.of !== who) continue;
      b.sprite.position.set(x, HEIGHT[kind] ?? 2.5, z);
      b.seen = true;
    }
  }

  public update(delta: number): void {
    for (const b of this.bubbles) {
      if (!b.of) continue;
      b.left -= delta;
      if (b.left <= 0) b.of = null;
      b.sprite.visible = !!b.of && b.seen;
      b.seen = false;
    }
  }
}
