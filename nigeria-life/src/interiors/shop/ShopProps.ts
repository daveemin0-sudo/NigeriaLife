import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Product, ShelfSectionDef } from './ShopCatalog';
import { GOODS, type GoodName, type Placed, type Unit, goodShape, goodSize, goodsMaterial, stockShelves, takeable } from '../real/Goods';
import { assemble, fromKit } from '../real/RoomKit';

export const SHELF = { width: 4.4, depth: 0.7, height: 2.1 };
export const COUNTER = { width: 3.4, depth: 0.9, height: 0.95 };
/** Units of each product on show when the shop opens */
export const STOCK_PER_PRODUCT = 6;
/** Most things one basket takes */
export const BASKET_LIMIT = 8;

/** What each thing the shop sells looks like (real/Goods.ts) */
const LOOKS: Record<string, GoodName> = { gala: 'sausage', plantain_chips: 'chips', power_bank: 'powerbank' };
const lookOf = (product: Product): GoodName => LOOKS[product.id] ?? (product.id in GOODS ? (product.id as GoodName) : 'biscuits');
const centred = new Map<GoodName, THREE.BufferGeometry>();

/** One unit of a product, as it is in the basket and on the counter: its middle at its origin */
export function createProductMesh(product: Product): THREE.Mesh {
  const look = lookOf(product);
  const tall = goodSize(look)[1];
  let geo = centred.get(look);
  if (!geo) centred.set(look, (geo = goodShape(look).clone().translate(0, -tall / 2, 0)));
  const mesh = new THREE.Mesh(geo, goodsMaterial());
  mesh.name = `product_${product.id}`;
  mesh.userData.height = tall;
  return mesh;
}

/** A name board: white letters on the shop's blue, a yellow line under them */
function sign(text: string, w: number, h: number, ground: string, bothSides = false): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * h) / w);
  const ctx = canvas.getContext('2d')!;
  const H = canvas.height;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 512, H);
  ctx.fillStyle = '#f2c200';
  ctx.fillRect(0, H * 0.86, 512, H * 0.14);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(H * 0.62)}px Inter, system-ui, sans-serif`;
  ctx.fillText(text.toUpperCase(), 256, H * 0.46, 490);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // (read from the aisle behind as well: a second face, not the first one seen through, which reads backwards)
  const face = new THREE.PlaneGeometry(w, h).translate(0, 0, 0.008);
  return new THREE.Mesh(bothSides ? mergeGeometries([face, face.clone().rotateY(Math.PI)]) : face, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5 }));
}

export interface ShelfUnit {
  group: THREE.Group;
  /** Units on show for each product, in the order they are taken */
  stock: Map<string, Unit[]>;
  /** Puts the shelf itself under the goods, once the furniture is here */
  dress: (parts: Map<string, THREE.BufferGeometry>) => void;
}

/** How each kind of shelf stands: the part, its boards (the two that are taken from first, top one first), where its back and its front edge are, and its name board */
const STANDS = {
  fridge: { part: 'chiller', take: [0.89, 0.53], others: [0.17, 1.25], z: -0.45, front: 0.15, sign: { w: 2.6, h: 0.22, y: 1.95, z: 0.278 } },
  wall: { part: 'wallshelf', take: [1.22, 0.86], others: [0.13, 0.5, 1.58], z: -0.4, front: 0.12, sign: { w: 2.6, h: 0.25, y: 2.06, z: 0.165 } },
  island: { part: 'gondola', take: [1.22, 0.86], others: [0.13, 0.5], z: -0.05, front: 0.3, sign: { w: 1.9, h: 0.26, y: 1.94, z: -0.05 } },
};
/** What else stands on each shelf, that is not for sale one by one */
const BESIDE: Record<string, GoodName[]> = {
  drinks: ['juice', 'beer', 'butter', 'juice'],
  food: ['spaghetti', 'oats', 'tomato', 'rice', 'cocoa', 'oil', 'cubes', 'garri', 'sugar', 'sardine'],
  snacks: ['tea', 'cocoa', 'sugar', 'oats', 'butter', 'cubes'],
  household: ['soap', 'powder', 'bleach', 'toothpaste', 'spray', 'tissue'],
};

/**
 * A shelf holding one section of the shop. It faces local +Z; what can be taken stands in four columns on two boards,
 * three of each to a board, so what is left of each can be seen; other goods fill the boards round them.
 */
export function createShelfUnit(section: ShelfSectionDef, fridge: boolean): ShelfUnit {
  const group = new THREE.Group();
  group.name = `shop_shelf_${section.id}`;
  const stand = fridge ? STANDS.fridge : section.id === 'food' ? STANDS.wall : STANDS.island;
  const { width } = SHELF;
  const beside = BESIDE[section.id] ?? BESIDE.food;
  const taken: Placed[] = [];
  const edge = width / 2 - 0.08;
  const rest: Placed[] = stockShelves(beside, stand.others, -edge, edge, stand.front);
  if (stand === STANDS.island) rest.push(...stockShelves(['cereal', 'tissue', 'rice', 'powder', 'garri', 'oats', 'diapers'], [0.13, 0.5, 0.86, 1.22], -edge, edge, 0.38, -1).map(([n, x, y, z, turn]): Placed => [n, x, y, z, turn]));
  const column = (2 * edge) / section.products.length;
  const perBoard = STOCK_PER_PRODUCT / stand.take.length;
  section.products.forEach((product, c) => {
    const look = lookOf(product);
    const [w, , d] = goodSize(look);
    const middle = -edge + column * (c + 0.5), step = w + 0.012, half = (perBoard * step) / 2;
    for (const y of stand.take) {
      for (let i = 0; i < perBoard; i++) taken.push([look, middle + (i - (perBoard - 1) / 2) * step, y, stand.front - d / 2 - 0.012, (i - 1) * 0.03]);
      rest.push(...stockShelves(beside, [y], middle - column / 2, middle - half, stand.front), ...stockShelves(beside, [y], middle + half, middle + column / 2, stand.front));
    }
  });
  const { mesh, units } = takeable(taken, rest);
  mesh.name = 'goods';
  group.add(mesh);
  const board = sign(section.name, stand.sign.w, stand.sign.h, fridge ? '#0d5c9c' : '#1d5fae', stand === STANDS.island);
  board.position.set(0, stand.sign.y, stand.sign.z);
  group.add(board);

  const stock = new Map(section.products.map((product, i) => [product.id, units.slice(i * STOCK_PER_PRODUCT, (i + 1) * STOCK_PER_PRODUCT)]));
  let dressed = false;
  return {
    group, stock,
    dress(parts) {
      if (dressed) return;
      dressed = true;
      group.add(assemble(parts, 'shelf', [[stand.part, 0, stand.z]]));
    },
  };
}

/** A hand basket. Things put in it sit in two layers of six. */
export interface Basket {
  group: THREE.Group;
  /** Where the nth thing in the basket goes, relative to the basket */
  slot: (index: number) => THREE.Vector3;
}

export function createBasket(): Basket {
  const group = new THREE.Group();
  group.name = 'shop_basket';
  const made = fromKit('basket');
  if (made) group.add(made);

  return {
    group,
    slot(index: number) {
      const layer = Math.floor(index / 6);
      const cell = index % 6;
      return new THREE.Vector3(-0.15 + (cell % 3) * 0.15, 0.03 + layer * 0.12, -0.07 + Math.floor(cell / 3) * 0.14);
    },
  };
}

/** A carrier bag, what the cashier hands over once everything is paid for. */
export function createShoppingBag(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shop_bag';
  const made = fromKit('bag');
  if (made) group.add(made);
  return group;
}

export interface CheckoutCounter {
  group: THREE.Group;
  /** Shows the running total on the till's screen */
  setDisplay: (text: string) => void;
  dress: (parts: Map<string, THREE.BufferGeometry>) => void;
}

/** The till: a counter that faces local +Z (the customer's side), with a screen the customer can read. */
export function createCheckoutCounter(): CheckoutCounter {
  const group = new THREE.Group();
  group.name = 'shop_checkout';
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.set(0.72, COUNTER.height + 0.463, -0.18);
  screen.rotation.x = -0.16;
  group.add(screen);

  const setDisplay = (text: string) => {
    ctx.fillStyle = '#052e16';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#4ade80';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 44px ui-monospace, Consolas, monospace';
    ctx.fillText(text, 128, 50, 240);
    texture.needsUpdate = true;
  };
  setDisplay('WELCOME');

  return { group, setDisplay, dress: (parts) => void group.add(assemble(parts, 'till', [['till', 0, 0]])) };
}
