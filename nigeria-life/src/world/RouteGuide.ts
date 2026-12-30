import * as THREE from 'three';
import type { Zone } from './plan/CityPlan';
import { roundBarrier, type Divided } from './AutoDrive';
import { crossingsOf, driveRoute, measured, nextCrossing, turnsOf, type Turn, type TurnKind } from './Streets';

/**
 * Directions to a place the player chose: glowing arrows on their side of the road for the stretch
 * ahead, moving the way to go, and at the top what to do next as a person would say it ("Next
 * junction, turn left", the street it goes into, how far), then which side the place is on. On
 * arrival it says so and clears. If they leave the way, it finds a new one from where they are; if
 * they face the wrong way, it says where to turn round.
 */

const SPACING = 4.5;
const AHEAD = 95;
const MAX_ARROWS = Math.ceil(AHEAD / SPACING) + 2;
const ARRIVE = 14;
/** How far out from the middle the way is drawn on a road with a barrier down it, so the way up and the way back are two lines */
const OUT = 4.4;

const ARROW: Record<TurnKind | 'there', string> = {
  left: '<path d="M17 21V11a3 3 0 0 0-3-3H6M10 3.5 5.5 8l4.5 4.5"/>',
  right: '<path d="M7 21V11a3 3 0 0 1 3-3h8M14 3.5 18.5 8 14 12.5"/>',
  round: '<path d="M18 21V9.5a5 5 0 0 0-10 0V17M3.8 13 8 17.4 12.2 13"/>',
  straight: '<path d="M12 21V4M6.5 9.5 12 4l5.5 5.5"/>',
  there: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
};

/** "Ozumba Mbadiwe Ave": a long street's name cut the way the signs cut it, so it fits a phone */
const brief = (name: string) => (name.length < 16 ? name : name.replace(/ Avenue$/, ' Ave').replace(/ Street$/, ' St').replace(/ Road$/, ' Rd').replace(/ Crescent$/, ' Cres'));

const far = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : m >= 200 ? `${Math.round(m / 50) * 50} m` : `${Math.max(10, Math.round(m / 10) * 10)} m`);

export class RouteGuide {
  public readonly group = new THREE.Group();
  private readonly arrows: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly quat = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly spot = new THREE.Vector3();
  private readonly here = new THREE.Vector3();
  private path: THREE.Vector3[] = [];
  /** The way along the middle of the roads, for the car that drives itself (empty when none is shown) */
  public get way(): readonly THREE.Vector3[] {
    return this.path;
  }
  /** The way as it is driven: round the barrier of a divided road where that has to be; for the arrows and the small map */
  private line: THREE.Vector3[] = [];
  public get shown(): readonly THREE.Vector3[] {
    return this.line;
  }
  private along: number[] = [];
  private turns: Turn[] = [];
  private crossings: number[] = [];
  /** Where the next turn is, for the small map */
  public turnAt: THREE.Vector3 | null = null;
  /** The road with a barrier down its middle, if the city has one */
  public divided: (() => Divided | null) | null = null;
  /** Whether the player is on foot: no barrier to drive round then */
  public onFoot: (() => boolean) | null = null;
  private laidOnFoot = false;
  /** Seconds facing the wrong way */
  private wrong = 0;
  private saidAt = 0;
  /** "Quilox, 1.4 km", for the line beside the street's name */
  public trip = '';
  private target: { x: number; z: number; name: string } | null = null;
  /** For this trip only: told on arrival instead of `onArrived` */
  private arrived: ((name: string) => void) | null = null;
  private roads: (() => readonly Zone[] | null) | null = null;
  private clock = 0;
  private rethink = 0;
  private readonly bar: HTMLDivElement;
  /** Told when the place is reached */
  public onArrived: ((name: string) => void) | null = null;
  /** Told when the player closes the directions with ✕ */
  public onCancelled: (() => void) | null = null;

  /** Told when the player presses Auto drive in the bar */
  public onAuto: (() => void) | null = null;

  /** The Auto drive button: shown at the wheel, lit while the car drives itself; `why` says what it waits for */
  public showAuto(shown: boolean, on: boolean, why = ''): void {
    const b = this.bar.querySelector('.rg-auto') as HTMLButtonElement;
    b.hidden = !shown;
    const text = on ? 'Auto on' : 'Auto drive';
    if (b.textContent !== text) b.textContent = text;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
    this.waiting = on ? why : '';
  }
  private waiting = '';

  constructor() {
    // A chevron laid flat on the road, pointing along +z
    const shape = new THREE.Shape();
    shape.moveTo(-0.9, -0.5);
    shape.lineTo(0, 0.55);
    shape.lineTo(0.9, -0.5);
    shape.lineTo(0.55, -0.5);
    shape.lineTo(0, 0.12);
    shape.lineTo(-0.55, -0.5);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI);
    const mat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.92, depthWrite: false });
    this.arrows = new THREE.InstancedMesh(geo, mat, MAX_ARROWS);
    this.arrows.name = 'route arrows';
    this.arrows.frustumCulled = false;
    this.arrows.renderOrder = 2;
    this.arrows.count = 0;
    this.group.add(this.arrows);
    this.group.visible = false;

    this.bar = document.createElement('div');
    this.bar.id = 'route-guide';
    this.bar.className = 'route-guide';
    this.bar.hidden = true;
    this.bar.innerHTML = '<span class="rg-turn"><svg id="route-guide-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg><b id="route-guide-metres"></b></span><span class="rg-text" aria-live="polite"><strong id="route-guide-say"></strong><em id="route-guide-into"></em><em class="rg-trip"><span id="route-guide-name"></span> · <span id="route-guide-left"></span></em></span><button type="button" class="rg-auto" id="route-guide-auto" hidden>Auto drive</button><button type="button" class="rg-x" aria-label="Stop the directions">✕</button>';
    this.bar.querySelector('.rg-auto')!.addEventListener('click', () => this.onAuto?.());
    this.bar.querySelector('.rg-x')!.addEventListener('click', () => {
      this.stop();
      this.onCancelled?.();
    });
    document.body.appendChild(this.bar);
  }

  public get active(): boolean {
    return !!this.target;
  }

  public get destination(): string | null {
    return this.target?.name ?? null;
  }

  /** Directions from here to there along the streets. False if there is no way by road. */
  public start(roads: () => readonly Zone[] | null, from: { x: number; z: number }, to: { x: number; z: number }, name: string, arrived?: (name: string) => void): boolean {
    const list = roads();
    const path = list ? driveRoute(list, from, to) : null;
    if (!path) return false;
    path.push(new THREE.Vector3(to.x, 0, to.z));
    this.roads = roads;
    this.target = { ...to, name };
    this.lay(path, from);
    this.arrived = arrived ?? null;
    this.group.visible = true;
    this.bar.hidden = false;
    this.say(new THREE.Vector3(from.x, 0, from.z), 0, this.along[this.along.length - 1], null);
    return true;
  }

  /** Takes a way: how it is driven, and what there is to say along it */
  private lay(path: THREE.Vector3[], from: { x: number; z: number }): void {
    this.path = path;
    const door = path[path.length - 1];
    this.laidOnFoot = this.onFoot?.() ?? false;
    const road = this.laidOnFoot ? null : this.divided?.() ?? null;
    let line = path;
    if (road) {
      const round = roundBarrier(path.slice(0, -1), new THREE.Vector3(from.x, 0, from.z), road, door);
      const [lo, hi] = [Math.min(road.from, road.to), Math.max(road.from, road.to)];
      const middle = (p: THREE.Vector3) => Math.abs(p.x) < 0.6 && p.z >= lo - 5 && p.z <= hi + 5;
      // Each piece on the divided road over to its own side of the barrier, the turn between two of them going across
      line = [];
      const put = (x: number, z: number) => {
        const was = line[line.length - 1];
        if (!was || Math.hypot(was.x - x, was.z - z) > 0.5) line.push(new THREE.Vector3(x, 0, z));
      };
      for (let i = 0; i < round.length; i++) {
        const [p, q] = [round[i], round[i + 1]];
        const x = q && middle(p) && middle(q) && Math.abs(q.z - p.z) > 1 ? (q.z > p.z ? -OUT : OUT) : null;
        if (x === null) {
          if (!(i > 0 && middle(p) && middle(round[i - 1]))) put(p.x, p.z);
        } else {
          put(x, p.z);
          put(x, q.z);
        }
      }
      line.push(door);
    }
    this.line = line;
    this.along = measured(line);
    const roads = this.roads?.() ?? [];
    this.turns = turnsOf(roads, line);
    this.crossings = crossingsOf(roads, line);
    this.wrong = 0;
    this.saidAt = 0;
  }

  public stop(): void {
    this.target = null;
    this.arrived = null;
    this.path = [];
    this.line = [];
    this.turns = [];
    this.turnAt = null;
    this.trip = '';
    this.arrows.count = 0;
    this.group.visible = false;
    this.bar.hidden = true;
  }

  private readonly parts = new Map<string, HTMLElement>();
  /** Writes into the bar only what has changed */
  private put(id: string, text: string): void {
    let el = this.parts.get(id);
    if (!el) this.parts.set(id, (el = this.bar.querySelector<HTMLElement>(`#route-guide-${id}`)!));
    if (el.dataset.is === text) return;
    el.dataset.is = text;
    if (id === 'arrow') el.innerHTML = ARROW[text as TurnKind];
    else el.textContent = text;
  }

  /** What to do next, `gone` metres along the way with `left` to go; `yaw` is the way the car points */
  private say(at: THREE.Vector3, gone: number, left: number, yaw: number | null): void {
    const roads = this.roads?.() ?? [];
    const name = this.target!.name;
    this.trip = `${name}, ${far(left)}`;
    this.put('name', name);
    this.put('left', `${far(left)} to go`);
    const turn = this.turns.find((t) => t.kind !== 'straight' && t.at > gone + 1.5);
    this.turnAt = turn ? this.line[this.along.findIndex((m) => m >= turn.at - 0.01)] ?? null : null;
    if (this.waiting) {
      this.put('arrow', 'straight');
      this.put('metres', '');
      this.put('say', this.waiting);
      this.put('into', '');
      return;
    }
    // The car points away from the way: where it can turn round
    if (this.wrong > 0.8 && yaw !== null) {
      const next = nextCrossing(roads, at.x, at.z, yaw);
      this.put('arrow', 'round');
      this.put('metres', next && next.metres < 600 ? far(next.metres) : '');
      this.put('say', 'Make a U-turn');
      this.put('into', next && next.metres < 600 ? `at ${brief(next.name)}` : 'where the road is clear');
      return;
    }
    const door = this.line[this.line.length - 1];
    if (turn) {
      const metres = turn.at - gone;
      const what = turn.kind === 'round' ? 'make a U-turn' : `turn ${turn.kind}`;
      const passed = this.crossings.some((m) => m > gone + 5 && m < turn.at - 9);
      if (metres > 400) {
        this.put('arrow', 'straight');
        this.put('say', 'Straight on');
        this.put('into', `then ${what}${turn.into ? (turn.kind === 'round' ? '' : ` into ${brief(turn.into)}`) : ''}`);
      } else {
        this.put('arrow', turn.kind);
        this.put('say', turn.kind === 'round' ? 'Make a U-turn' : passed ? `Turn ${turn.kind}` : `Next junction, turn ${turn.kind}`);
        this.put('into', turn.kind === 'round' ? 'at the gap in the barrier' : turn.into ? `into ${brief(turn.into)}` : '');
      }
      this.put('metres', far(metres));
      return;
    }
    // The last stretch: which side of the road the place is on
    const [p, q] = [this.line[this.line.length - 3], this.line[this.line.length - 2]];
    let side = 'ahead';
    if (p && q) {
      const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      const over = ((door.x - q.x) * -(q.z - p.z) + (door.z - q.z) * (q.x - p.x)) / len;
      if (Math.abs(over) > 3) side = over > 0 ? 'on the right' : 'on the left';
    }
    this.put('arrow', left > 60 ? 'straight' : 'there');
    this.put('metres', far(left));
    this.put('say', left > 60 ? 'Straight on' : 'You are nearly there');
    this.put('into', side === 'ahead' ? (left > 150 ? 'all the way there' : 'It is just ahead') : `It is ${side}`);
  }

  /** Each frame: the arrows for the stretch ahead of `at`, what to do next, arrival. `yaw`: the way the car points, if in one */
  public update(delta: number, at: THREE.Vector3, yaw: number | null = null): void {
    if (!this.target) return;
    this.clock += delta;
    const target = this.target;
    if (Math.hypot(at.x - target.x, at.z - target.z) < ARRIVE) {
      const name = target.name;
      const told = this.arrived ?? this.onArrived;
      this.stop();
      told?.(name);
      return;
    }
    // Drop the corners already passed: the nearest point of the way, and on from there
    const line = this.line;
    let best = 0;
    let bestD = Infinity;
    let bestT = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((at.x - a.x) * abx + (at.z - a.z) * abz) / (abx * abx + abz * abz || 1)));
      const d = Math.hypot(at.x - a.x - abx * t, at.z - a.z - abz * t);
      if (d < bestD) {
        bestD = d;
        best = i;
        bestT = t;
      }
    }
    // Off the way, or into a car or out of it: a new one from here, now and then
    this.rethink -= delta;
    const changed = (this.onFoot?.() ?? false) !== this.laidOnFoot;
    if ((changed || bestD > (yaw === null ? 22 : 15)) && this.rethink <= 0 && this.roads) {
      this.rethink = 2;
      const list = this.roads();
      const fresh = list ? driveRoute(list, at, target) : null;
      if (fresh) {
        fresh.push(new THREE.Vector3(target.x, 0, target.z));
        this.lay(fresh, at);
        return;
      }
    }
    const [from, to] = [line[best], line[best + 1]];
    const bestPoint = this.here.copy(from).lerp(to, bestT);
    const gone = this.along[best] + from.distanceTo(bestPoint);
    // How far is left along it
    const left = this.along[this.along.length - 1] - gone;
    // Pointing back the way it came (not on the last few steps to the door, nor in the middle of a turn)
    const facing = yaw === null ? 1 : (Math.sin(yaw) * (to.x - from.x) + Math.cos(yaw) * (to.z - from.z)) / (from.distanceTo(to) || 1);
    this.wrong = facing < -0.6 && best < line.length - 2 ? this.wrong + delta : 0;
    this.saidAt -= delta;
    if (this.saidAt <= 0) {
      this.saidAt = 0.2;
      this.say(at, gone, left, yaw);
    }
    const ahead = [bestPoint, ...line.slice(best + 1)];
    // Arrows every few metres for the next stretch, on the right-hand side of the road, drifting forward
    const phase = (this.clock * 5) % SPACING;
    let n = 0;
    let walked = 0;
    // How far along the way the next arrow stands
    let next = SPACING - phase;
    for (let i = 0; i < ahead.length - 1 && n < MAX_ARROWS && next < AHEAD; i++) {
      const a = ahead[i];
      const b = ahead[i + 1];
      const len = a.distanceTo(b);
      if (len < 0.01) continue;
      const dx = (b.x - a.x) / len;
      const dz = (b.z - a.z) / len;
      // On the right of the way travelled, (-dz, dx); in the middle for the last bit to the door
      const off = i === ahead.length - 2 || Math.abs(Math.abs(b.x) - OUT) < 0.01 ? 0 : 2.0;
      while (next <= walked + len && n < MAX_ARROWS && next < AHEAD) {
        const s = next - walked;
        if (next >= 3) {
          this.spot.set(a.x + dx * s - dz * off, 0.13, a.z + dz * s + dx * off);
          this.quat.setFromAxisAngle(this.up, Math.atan2(dx, dz));
          // Nearer arrows a little bigger
          const k = 1.45 - Math.min(0.5, (next / AHEAD) * 0.5);
          this.scale.set(k, 1, k);
          this.matrix.compose(this.spot, this.quat, this.scale);
          this.arrows.setMatrixAt(n++, this.matrix);
        }
        next += SPACING;
      }
      walked += len;
    }
    this.arrows.count = n;
    this.arrows.instanceMatrix.needsUpdate = true;
  }
}
