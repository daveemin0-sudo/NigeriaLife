import * as THREE from 'three';
import { dropBoards } from '../kit/ArchKit';
import { forgetAtNight } from '../street/NightGlow';
import type { Rect } from '../plan/CityPlan';
import type { Solid, Solids, Standing } from '../plan/Solids';
import type { Paint } from '../street/real/RealBlocks';
import { SIGHT, type Quarter } from './Quarter';

/** How the photographs are put on a length, and taken off again (street/real/RealStreet) */
export interface Dresser<T> {
  open(quarter: Quarter, seed: number, paint?: Paint): Promise<T | null>;
  close(it: T): void;
}

/** One length: made a step at a time */
export interface Length extends Quarter {
  /** Does the next step of building it. True once it is whole */
  build(): boolean;
}

interface There<T, Q> { quarter: Q; worn: Promise<T | null> | null }

/**
 * A long road and its towns, kilometres of it, of which only the lengths near the player are there at all: each is
 * planned, built, dressed in the photographs and made solid as the player comes to it, and put away again once it
 * is well behind, so the road costs a phone no more than one quarter does however long it is.
 */
export abstract class InLengths<T, P, Q extends Length> {
  public readonly group = new THREE.Group();
  public dresser: Dresser<T> | null = null;
  /** Changes whenever a length comes or goes */
  public version = 0;
  private readonly there = new Map<number, There<T, Q>>();
  /** The one being made: planned, then built a step a frame */
  private making: { i: number; plan?: P; quarter?: Q } | null = null;
  private held: { in: Solids; of: Map<Q, Solid[]> } | null = null;

  /** How many lengths there are */
  protected abstract readonly count: number;
  /** How far a spot is from a length; 0 in it */
  protected abstract off(i: number, pos: { x: number; z: number }): number;
  /** The length nearest a spot */
  protected abstract nearest(pos: { x: number; z: number }): number;
  protected abstract plan(i: number): P;
  /** `plain`: its buildings drawn as plain blocks (until the photographs have come) */
  protected abstract begin(plan: P, plain: boolean): Q;
  /** What luck its houses are painted with, and in what colours */
  protected abstract paint(i: number): { seed: number; paint?: Paint };

  public get lengths(): Q[] {
    return [...this.there.values()].map((l) => l.quarter);
  }

  public update(pos: { x: number; z: number }): void {
    for (const [i, l] of this.there) if (this.off(i, pos) > SIGHT + 200) this.remove(i, l);
    // One length a time, the nearest first, a step of it a frame, unless the player stands at it
    const mine = this.nearest(pos);
    const missing = () => {
      for (let d = 0; d < 4; d++) for (const i of [mine + d, mine - d]) if (i >= 0 && i < this.count && !this.there.has(i) && this.off(i, pos) < SIGHT + 60) return i;
      return -1;
    };
    // (set down there by a ride: every length right round them at once)
    let now = true;
    for (let next = missing(); next >= 0 && now; next = missing()) {
      now = this.off(next, pos) < 90;
      do {
        if (this.making?.i !== next) this.making = { i: next, plan: this.plan(next) };
        else if (!this.making.quarter) this.making.quarter = this.begin(this.making.plan!, !this.dresser);
        else if (this.making.quarter.build()) {
          this.add(next, this.making.quarter);
          this.making = null;
        }
      } while (now && this.making);
    }
    for (const [i, l] of this.there) {
      // (those that were there before the photographs had come wear them now)
      if (!l.worn && this.dresser) {
        const { seed, paint } = this.paint(i);
        l.worn = this.dresser.open(l.quarter, seed, paint);
      }
      l.quarter.update(pos);
    }
  }

  private add(i: number, quarter: Q): void {
    this.group.add(quarter.group);
    this.there.set(i, { quarter, worn: null });
    this.version++;
  }

  private remove(i: number, l: There<T, Q>): void {
    this.there.delete(i);
    this.version++;
    this.group.remove(l.quarter.group);
    void (l.worn ?? Promise.resolve(null)).then((it) => {
      if (it) this.dresser!.close(it);
      forgetAtNight(l.quarter.group);
      dropBoards(l.quarter.group);
      l.quarter.group.traverse((o) => {
        const mesh = o as THREE.InstancedMesh;
        if (mesh.isInstancedMesh || (o as unknown as THREE.BatchedMesh).isBatchedMesh) mesh.dispose();
        mesh.geometry?.dispose();
      });
    });
  }

  /** What stands in the lengths there now, put among the city's solids; and what has gone, taken out */
  public keep(solids: Solids): void {
    if (this.held?.in !== solids) this.held = { in: solids, of: new Map() };
    const { of } = this.held;
    const now = new Set(this.lengths);
    for (const [length, list] of of) if (!now.has(length)) {
      solids.take(list);
      of.delete(length);
    }
    for (const length of now) if (!of.has(length)) of.set(length, solids.add(length.obstructions as Standing[]));
  }

  /** The dropped kerbs of the lengths there now */
  public mouths(): Rect[] {
    return this.lengths.flatMap((l) => l.mouths());
  }
}
