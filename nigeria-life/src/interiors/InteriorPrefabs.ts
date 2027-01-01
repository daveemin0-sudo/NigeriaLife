import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import { finishShell, type ShellLook } from './real/RoomShell';
import { HingedDoor } from '../interactions/Door';
import { InteractionDirector } from '../interactions/InteractionDirector';

export class InteriorPrefabs {
  // Shared materials for efficient draw calls
  private static matDoorLeaf = new THREE.MeshStandardMaterial({ color: 0x55321a, roughness: 0.42 });

  private static tileImage: HTMLCanvasElement | null = null;

  /** Floor tiles with grout lines, tinted by the floor's own colour. One tile is 1.5 m square. */
  private static tileTexture(width: number, length: number): THREE.CanvasTexture {
    if (!this.tileImage) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 128);
      // A faint sheen across each tile, and the grout between them
      const sheen = ctx.createLinearGradient(0, 0, 128, 128);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.05)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(40, 40, 50, 0.2)';
      ctx.fillRect(0, 0, 128, 3);
      ctx.fillRect(0, 0, 3, 128);
      this.tileImage = canvas;
    }
    const texture = new THREE.CanvasTexture(this.tileImage);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(width / 1.5, length / 1.5);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  /**
   * Build a modular room with floor, cutaway low front walls (for isometric camera clarity),
   * and high back/side walls.
   */
  /**
   * Open-air ground: sand / grass / promenade with no walls or ceiling.
   * Soft invisible rails keep the player on the plot without a tower-box feel.
   * Horizon skirts (sea, sand apron) are attached by venue helpers past these rails.
   */
  public static createOpenGround(
    width: number,
    length: number,
    floorColor: number = 0xe8d5a3,
  ): THREE.Group {
    const ground = new THREE.Group();
    ground.name = 'interior_open_ground';
    ground.userData.size = { width, length, height: 0.5 };
    ground.userData.openAir = true;

    const floorGeo = new THREE.BoxGeometry(width, 0.35, length);
    const floorMat = new THREE.MeshStandardMaterial({
      color: floorColor,
      roughness: 0.92,
      metalness: 0.02,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.name = 'interior_floor_mesh';
    floor.position.set(0, -0.17, 0);
    floor.receiveShadow = true;
    ground.add(floor);

    // Invisible soft bounds (knee-high). No back rail — beaches/lakes open to the waterline.
    const railMat = new THREE.MeshBasicMaterial({ visible: false });
    const railH = 1.2;
    const thick = 0.5;
    const mk = (w: number, l: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, railH, l), railMat);
      m.position.set(x, railH / 2, z);
      m.name = 'open_air_rail';
      ground.add(m);
    };
    mk(width + thick * 2, thick, 0, length / 2 + thick / 2);
    mk(thick, length, -width / 2 - thick / 2, 0);
    mk(thick, length, width / 2 + thick / 2, 0);

    return ground;
  }

  public static createRoom(
    width: number,
    length: number,
    height: number = 4.2,
    floorColor: number = 0xf1f5f9,
    wallColor: number = 0x334155,
    look: ShellLook = {}
  ): THREE.Group {
    const room = new THREE.Group();
    room.name = 'interior_room_shell';
    room.userData.size = { width, length, height };

    // Floor
    const floorGeo = new THREE.BoxGeometry(width, 0.4, length);
    const floorMat = new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.3, map: this.tileTexture(width, length) });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.name = 'interior_floor_mesh';
    floor.position.set(0, -0.2, 0);
    floor.receiveShadow = true;
    room.add(floor);

    // Wall Material
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.7 });
    const wallThick = 0.4;

    // Back wall (Z = -length / 2)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, wallThick), wallMat);
    backWall.name = 'shell_wall_back';
    backWall.position.set(0, height / 2, -length / 2);
    backWall.receiveShadow = true;
    room.add(backWall);

    // Left wall (X = -width / 2)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, height, length), wallMat);
    leftWall.name = 'shell_wall_left';
    leftWall.position.set(-width / 2, height / 2, 0);
    leftWall.receiveShadow = true;
    room.add(leftWall);

    // Right wall (X = width / 2)
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, height, length), wallMat);
    rightWall.name = 'shell_wall_right';
    rightWall.position.set(width / 2, height / 2, 0);
    rightWall.receiveShadow = true;
    room.add(rightWall);

    // A painted lower band with a rail above it runs round the three tall walls. Each piece is
    // part of its wall, so it comes down with the wall when the camera looks over it.
    const bandColor = new THREE.Color(wallColor).multiplyScalar(0.7);
    const bandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const railColor = new THREE.Color(wallColor).lerp(new THREE.Color(0xffffff), 0.55);
    const coloured = (g: THREE.BufferGeometry, c: THREE.Color) => {
      const n = g.getAttribute('position').count;
      return g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    };
    const bandH = 1.1;
    const inner = wallThick / 2 + 0.015;
    const dress = (wall: THREE.Mesh, span: number, alongX: boolean, inward: number) => {
      const piece = (thick: number, high: number, y: number, out: number, c: THREE.Color) =>
        coloured(new THREE.BoxGeometry(alongX ? span : thick, high, alongX ? thick : span).translate(alongX ? 0 : inward * out, -height / 2 + y, alongX ? inward * out : 0), c);
      wall.add(new THREE.Mesh(mergeGeometries([piece(0.03, bandH, bandH / 2, inner, bandColor), piece(0.06, 0.08, bandH + 0.04, inner + 0.015, railColor)]), bandMat));
    };
    // (left out where the room's own tiles or gloss paint go there: see real/Dado.ts)
    if (look?.band !== false) {
      dress(backWall, width - wallThick, true, 1);
      dress(leftWall, length - wallThick, false, 1);
      dress(rightWall, length - wallThick, false, -1);
    }

    // Front Low Cutaway Wall (Z = length / 2, height = 1.0) with door opening
    const halfFrontW = (width - 3.2) / 2;
    const low = (side: number) => new THREE.BoxGeometry(halfFrontW, 1.2, wallThick).translate(side * (width / 2 - halfFrontW / 2), 0.6, length / 2);
    const lowFront = new THREE.Mesh(mergeGeometries([low(-1), low(1)]), wallMat);
    lowFront.name = 'low front wall';
    room.add(lowFront);

    // Skirting baseboard along back wall
    const skirting = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.12, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x6b6862, roughness: 0.5 })
    );
    skirting.position.set(0, 0.06, -length / 2 + wallThick / 2 + 0.03);
    if (look?.band !== false) room.add(skirting);

    finishShell(room, { width, length, height }, wallColor, look);
    return room;
  }

  /**
   * Exit door glowing portal with clear green emergency exit signage.
   */
  public static createExitDoor(pos: THREE.Vector3, rotY: number = Math.PI): THREE.Group {
    const doorGroup = new THREE.Group();
    doorGroup.position.copy(pos);
    doorGroup.rotation.y = rotY;

    doorGroup.name = 'interior_exit_door';

    // A real door in a wooden frame, door-sized: the big black frame, glowing sign and bright green mat it had
    // stood in the middle of every room's view like a stage set (the front wall is cut away, the door is not)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a2c17, roughness: 0.55 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.45, 0.22), frameMat);
      post.position.set(side * 0.62, 1.225, 0);
      post.castShadow = true;
      doorGroup.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.22), frameMat);
    lintel.position.y = 2.37;
    doorGroup.add(lintel);

    // A panelled wooden door on a hinge; it swings outward, away from the room
    const door = new HingedDoor({ width: 1.08, height: 2.3, material: this.matDoorLeaf, swing: 1.75, thickness: 0.05, panelled: true });
    doorGroup.add(door.group);
    doorGroup.userData.door = InteractionDirector.get().addDoor(door);

    // A small lit EXIT plate over it
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.16, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.9 }),
    );
    sign.position.set(0, 2.58, 0.06);
    doorGroup.add(sign);

    // A coir mat inside the door
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.65), new THREE.MeshStandardMaterial({ color: 0x9a7b4f, roughness: 0.95 }));
    mat.position.set(0, 0.015, 0.55);
    mat.receiveShadow = true;
    doorGroup.add(mat);

    return doorGroup;
  }

  // =========================================================================
  // HOSPITAL PREFABS
  // =========================================================================





  // =========================================================================
  // BANK PREFABS
  // =========================================================================



  // =========================================================================
  // RESTAURANT / BUKA PREFABS
  // =========================================================================



  // =========================================================================
  // POLICE STATION PREFABS
  // =========================================================================



  // =========================================================================
  // LIGHTING PREFAB
  // =========================================================================
  public static createCeilingLight(pos: THREE.Vector3, color: number = 0xf8fafc): THREE.Group {
    const lightGroup = new THREE.Group();
    lightGroup.name = 'ceiling_light';
    lightGroup.position.copy(pos);

    // Fluorescent fixture box
    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.1, 0.6),
      new THREE.MeshBasicMaterial({ color: color })
    );
    lightGroup.add(fixture);

    // PointLight source
    const light = new THREE.PointLight(color, 1.5, 12, 1.2);
    light.position.y = -0.3;
    lightGroup.add(light);

    return lightGroup;
  }
}
