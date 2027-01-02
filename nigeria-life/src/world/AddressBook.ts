import * as THREE from 'three';
import type { DestinationDefinition } from '../destinations/DestinationTypes';
import { DestinationRegistry } from '../destinations/DestinationRegistry';
import type { GoToPlace } from '../ui/GoToSheet';
import { HouseNumbers, type Given } from './HouseNumbers';
import type { Zone } from './plan/CityPlan';

/**
 * Everywhere in the city the player is in, by name or by address: one list that "Where to?", the big map's
 * search and the phone's Ride app all ask, so a place found in one is found in all three. The player's own
 * houses and land, the areas, the streets, every place with a name, the plots, and any number on any street.
 *
 * It is put together when somebody opens one of them, never while the game is being played.
 */

export interface AddressHooks {
  city(): string;
  roads(): readonly Zone[];
  /** The places with a name, and the areas */
  places(): GoToPlace[];
  /** The plots of this city, and the houses of its estates: their numbers are given */
  given(): Given[];
  plots(): GoToPlace[];
  /** What the player owns or rents, in every city; `away` names the city when it is another one */
  mine(): GoToPlace[];
  /** What the area round a spot is called */
  area(x: number, z: number): string;
  /** The middles of the buildings that stand near a spot */
  buildings(x: number, z: number, reach: number): Array<{ x: number; z: number }>;
  /** Changes when what is owned or built does */
  version(): string;
}

const SHORT: Array<[RegExp, string]> = [[/\bstr?\b/g, 'street'], [/\brd\b/g, 'road'], [/\bave?\b/g, 'avenue'], [/\bcres\b/g, 'crescent'], [/\bcl\b/g, 'close'], [/\bexpy\b/g, 'expressway'], [/\bvi\b/g, 'victoria island']];
/** As it is compared: small letters, no marks, the short forms written out */
export function plain(text: string): string {
  let t = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  for (const [short, whole] of SHORT) t = t.replace(short, whole);
  return t;
}

/** One letter wrong, missing, extra or swapped with its neighbour */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [p, q] = [a.slice(i), b.slice(i)];
  return p.slice(1) === q.slice(1) || p.slice(1) === q || p === q.slice(1) || (p[0] === q[1] && p[1] === q[0] && p.slice(2) === q.slice(2));
}

interface Entry { place: GoToPlace; name: string; words: string[]; more: string; order: number }

export class AddressBook {
  private made: { key: string; list: Entry[]; numbers: HouseNumbers; mine: GoToPlace[] } | null = null;
  /** The places handed to the map and to the drivers, by id */
  private readonly given = new Map<string, DestinationDefinition>();
  private readonly hooks: AddressHooks;

  constructor(hooks: AddressHooks) {
    this.hooks = hooks;
  }

  private book() {
    const city = this.hooks.city();
    const places = this.hooks.places();
    const key = `${city}|${places.length}|${this.hooks.version()}`;
    if (this.made?.key === key) return this.made;
    const numbers = new HouseNumbers(this.hooks.roads(), this.hooks.given());
    const mine = this.hooks.mine();
    const list: Entry[] = [];
    const seen = new Set<string>();
    const add = (place: GoToPlace, order: number) => {
      const name = plain(place.name);
      if (seen.has(name)) return;
      seen.add(name);
      const where = place.where ?? (place.id.startsWith('area-') ? 'The area' : this.whereIs(numbers, place));
      // ("my house", "my land")
      const own = order ? '' : ` my your mine property ${/duplex|bungalow|apartment|home|rent/.test(where) ? 'house home' : 'business'}`;
      list.push({ place: { ...place, where }, name, words: name.split(' '), more: plain(where) + own, order });
    };
    for (const p of mine) add(p, 0);
    for (const p of places) add(p, 1);
    for (const s of numbers.names()) add({ id: `at-${plain(s.name).replace(/ /g, '-')}`, name: s.name, icon: '🛣️', x: s.x, z: s.z, where: [/Bridge/.test(s.name) ? 'Bridge' : 'Street', this.hooks.area(s.x, s.z)].filter((t) => t !== s.name).join(', ') }, 2);
    for (const p of this.hooks.plots()) add(p, 3);
    for (const g of this.hooks.given()) add(this.door(g.name, g.x, g.z), 4);
    return (this.made = { key, list, numbers, mine: list.filter((e) => e.order === 0).map((e) => e.place) });
  }

  private whereIs(numbers: HouseNumbers, p: { x: number; z: number; name: string }): string {
    const area = this.hooks.area(p.x, p.z);
    const label = numbers.at(p.x, p.z)?.label;
    return [label, area].filter((t, i, all) => t && t !== p.name && all.indexOf(t) === i).join(', ');
  }

  private door(label: string, x: number, z: number): GoToPlace {
    return { id: `at-${plain(label).replace(/ /g, '-')}`, name: label, icon: '📍', x, z, where: this.hooks.area(x, z) };
  }

  /** The player's own houses and land: those in this city first */
  public mine(): GoToPlace[] {
    return this.book().mine;
  }

  /** The address and the area of a place, for the line under its name */
  public whereOf(place: GoToPlace): string {
    const { list, numbers } = this.book();
    return place.where ?? list.find((e) => e.place.name === place.name)?.place.where ?? this.whereIs(numbers, place);
  }

  /** The address of a spot, or null off the streets */
  public at(x: number, z: number): GoToPlace | null {
    const a = this.book().numbers.at(x, z);
    return a && this.door(a.label, a.x, a.z);
  }

  /** The doors next to a spot, the nearest first */
  public near(x: number, z: number, most = 3): GoToPlace[] {
    const { numbers } = this.book();
    const here = numbers.at(x, z)?.label;
    const found = new Map<string, GoToPlace>();
    for (const b of this.hooks.buildings(x, z, 60).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))) {
      const a = numbers.at(b.x, b.z);
      if (!a || a.label === here || found.has(a.label)) continue;
      found.set(a.label, this.door(a.label, a.x, a.z));
      if (found.size >= most) break;
    }
    return [...found.values()];
  }

  /** What answers to what was typed: a name, part of one, a street, or a number on a street */
  public find(text: string, from: { x: number; z: number }, most = 12): GoToPlace[] {
    const wanted = plain(text).replace(/^(?:no|number|plot|house) (?=\d)/, '');
    if (!wanted) return [];
    const { list, numbers } = this.book();
    const asked = wanted.split(' ');
    const score = (e: Entry): number => {
      if (e.name === wanted) return 0;
      if (e.name.startsWith(wanted)) return 1;
      if (asked.every((w) => e.words.some((n) => n.startsWith(w)))) return 2;
      if (e.name.includes(wanted) || (wanted.length > 4 && e.name.replace(/ /g, '').startsWith(wanted.replace(/ /g, '')))) return 3;
      const more = e.more.split(' ');
      if (asked.every((w) => e.words.some((n) => n.startsWith(w)) || more.some((n) => n.startsWith(w)))) return 4;
      if (asked.every((w) => e.words.some((n) => n.startsWith(w) || (w.length > 4 && !/\d/.test(w) && nearly(w, n))))) return 5;
      return 9;
    };
    const metres = (p: GoToPlace) => (p.away ? 1e7 : Math.hypot(p.x - from.x, p.z - from.z));
    const scored = list.map((e) => ({ e, s: score(e) })).filter((h) => h.s < 9)
      .sort((a, b) => a.s - b.s || a.e.order - b.e.order || metres(a.e.place) - metres(b.e.place));
    const hits = scored.map((h) => h.e.place);
    // "45 Allen Avenue": the number on that street, or on each that the name could be
    const [, number, street] = /^(\d+ ?[a-z]?) (\D.*)$/.exec(wanted) ?? [];
    if (number) {
      const words = street.split(' ');
      const streets = new Set([...numbers.names().map((s) => s.name), ...this.hooks.given().map((g) => g.name.replace(/^\d+\w?\s+/, ''))]);
      const fits = [...streets].filter((name) => {
        const own = plain(name).split(' ');
        return words.every((w) => own.some((n) => n.startsWith(w) || (w.length > 4 && nearly(w, n))));
      }).sort((a, b) => a.length - b.length);
      const doors = fits.map((name) => numbers.find(number.replace(' ', ''), name)).filter((d) => d !== null)
        .filter((d) => !hits.some((h) => h.name === d.label || h.where?.startsWith(d.label))).map((d) => this.door(d.label, d.x, d.z));
      // (the street itself where it has no such number)
      const roads = doors.length || hits.length ? [] : list.filter((e) => fits.includes(e.place.name)).map((e) => e.place);
      // (after what is called just that, before what only has the words in it)
      hits.splice(scored.filter((h) => h.s <= 1).length, 0, ...doors.slice(0, 4), ...roads);
    }
    // ("Banana Island, Ikoyi": words past the ones it is known by are left off, the last first)
    if (!hits.length && asked.length > 1) return this.find(asked.slice(0, -1).join(' '), from, most);
    return hits.slice(0, most);
  }

  /** The place as the map's card, a driver and a bus know one */
  public destination(place: GoToPlace): DestinationDefinition {
    const registry = DestinationRegistry.getInstance();
    const known = registry.getById(place.id);
    if (known) return known;
    const at = new THREE.Vector3(place.x, 0, place.z);
    const city = (place.away ?? this.hooks.city()) as DestinationDefinition['city'];
    const where = place.where || this.hooks.area(place.x, place.z);
    const made: DestinationDefinition = {
      id: place.id, aliases: [], name: place.name, category: 'Residential', city, district: 'address', districtName: where,
      mapPosition: at.clone(), mapVisualType: 'address', mapIcon: place.icon, exteriorType: 'address', streetPosition: at.clone(),
      entrance: { position: at.clone(), promptLabel: place.name, triggerRadius: 3 }, interiorId: '',
      transportAvailability: registry.getDefaultTransportOptions(), npcPopulation: [], activities: [], services: [],
      openingHours: '', destinationDescription: where, shortDescription: 'Set down at the door', isEnterable: false,
    };
    this.given.set(place.id, made);
    return made;
  }

  /** A place handed out before, by its id */
  public byId(id: string): DestinationDefinition | null {
    return DestinationRegistry.getInstance().getById(id) ?? this.given.get(id) ?? null;
  }
}
