import * as THREE from 'three';

/**
 * What a driver who is hooted at says back, out of the window: a few words over their car for a moment. Every line
 * is drawn once and kept; at most a handful show at a time.
 */

const LINES = {
  moves: ['Okay, okay, pass!', 'Oya, dey go!', "I'm coming out, calm down!", 'Pass, my oga!'],
  hurries: ['I dey move na!', "Okay, I'm going!", 'No vex, I dey go!'],
  stays: ['Where you want make I enter?', 'Fly go na!', 'Oga, calm down!', 'Go-slow dey front!'],
} as const;
export type Answer = keyof typeof LINES;

const SHOWN = 4;
const SECONDS = 2.6;
/** How high over the road the words hang, over each kind of vehicle */
const HEIGHT: Record<string, number> = { danfo: 2.9, brt: 3.8, truck: 3.6, tanker: 3.8, delivery_van: 3, okada: 2.3, keke: 2.4 };

export class DriversTalk {
  public readonly group = new THREE.Group();
  private readonly pictures = new Map<string, THREE.CanvasTexture>();
  private readonly bubbles: Array<{ sprite: THREE.Sprite; of: object | null; left: number; seen: boolean }> = [];

  constructor() {
    this.group.name = 'drivers talk';
    for (let i = 0; i < SHOWN; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false }));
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

  public update(delta: number, from?: THREE.Vector3): void {
    for (const b of this.bubbles) {
      if (!b.of) continue;
      b.left -= delta;
      if (b.left <= 0) {
        b.of = null;
        b.sprite.visible = false;
        continue;
      }
      b.sprite.visible = b.seen;
      b.seen = false;
      // Read as easily far off as near
      const away = from ? b.sprite.position.distanceTo(from) : 10;
      const wide = THREE.MathUtils.clamp(away * 0.24, 3, 7);
      b.sprite.scale.set(wide, (wide * 112) / 512, 1);
    }
  }
}
