import { ViewHint } from '../ui/ViewHint';
import * as THREE from 'three';
import { Player } from '../player/Player';
import { World, type InteractiveObject, type InteractionTarget } from '../world/World';
import { TOUCH_FROM, type EnterHere, type Ground } from './EnterHere';
import { HUD } from '../ui/HUD';
import type { GameCamera } from './Camera';
import { DestinationRegistry } from '../destinations/DestinationRegistry';
import { InteriorManager } from '../interiors/InteriorManager';
import { VirtualJoystick } from '../ui/VirtualJoystick';
import { NetworkManager } from '../multiplayer/NetworkManager';
import { InteractionDirector } from '../interactions/InteractionDirector';
import { Sequence, steps } from '../interactions/Sequence';
import { PointerScope } from './PointerScope';
import type { StreetTalk } from '../social/street/StreetTalk';

export class InputManager {
  private camera: THREE.Camera;
  private scene: THREE.Scene;
  private player: Player;
  private world: World;
  private hud: HUD;
  public cameraManager?: GameCamera;

  // Camera Orbit Drag State
  private isRotatingCamera: boolean = false;
  private isPointerDown: boolean = false;
  private hasDragged: boolean = false;
  private pointerDownPos = new THREE.Vector2();
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;

  private raycaster: THREE.Raycaster;
  private mouseCoords: THREE.Vector2;
  /** A tap arrives twice, as a mouse-style release and as a touch one; the first to act on it sets this */
  private tapHandled = false;
  private selfFeet = new THREE.Vector3();
  private selfHead = new THREE.Vector3();
  private selfNearest = new THREE.Vector3();

  // Visual Click Target Marker (Ripple ring on ground)
  private targetMarker: THREE.Mesh;
  private hoverReticle: THREE.Mesh;
  private markerAnimTime: number = 0;
  private hoverGroundPoint = new THREE.Vector3();
  private cursorState: 'default' | 'walk' | 'interact' | 'grab' = 'default';
  public hoveredObject: InteractiveObject | null = null;
  private pendingInteraction: InteractiveObject | null = null;
  /** The places that can be gone into from where the player is, and by touching their buildings (set by the game) */
  public enterHere: EnterHere | null = null;
  /** Passers-by who can be greeted, tapped, and are being talked to (set by the game) */
  public streetTalk: StreetTalk | null = null;
  private lastLoggedTargetId: string | null = null;

  public keys: Record<string, boolean> = {};
  public virtualJoystick: VirtualJoystick;
  /** Keys the joystick is holding down now, so they are let go of when it is released */
  private joystickHeld = new Set<string>();
  /** Parked at a place and going in: out of the vehicle first */
  public onEnterFromCar?: (ground: Ground) => void;
  public onToggleVehicle?: () => void;
  public onHonkVehicle?: () => void;
  public onAutoDrive?: () => void;
  /** The trafficators: , (<) for left and . (>) for right, while driving */
  public onSignal?: (side: -1 | 1) => void;
  /** J or G pressed while driving: buy from the hawker at the window, if one is there */
  public onBuyFromWindow?: (item: 'water' | 'gala') => void;
  public onRefuelVehicle?: () => void;
  public onToggleShowcase?: () => void;
  public onToggleGate?: () => boolean;
  /** A click landed on open ground. Return true to use it instead of walking there. */
  public onGroundClick?: (point: THREE.Vector3) => boolean;
  /** A click landed on the floor of a room. Return true to use it instead of walking there. */
  public onFloorClick?: (point: THREE.Vector3) => boolean;
  /** The player clicked their own character, at this point on the screen */
  public onSelfClicked?: (screen: { x: number; y: number }) => void;

  constructor(
    camera: THREE.Camera,
    scene: THREE.Scene,
    player: Player,
    world: World,
    hud: HUD,
    cameraManager?: GameCamera
  ) {
    this.camera = camera;
    this.scene = scene;
    this.player = player;
    this.world = world;
    this.hud = hud;
    this.cameraManager = cameraManager;

    // Mobile Virtual Joystick & Touch cluster
    this.virtualJoystick = new VirtualJoystick();
    this.virtualJoystick.onToggleVehicle = () => this.onToggleVehicle?.();
    this.virtualJoystick.onHonk = () => this.onHonkVehicle?.();
    this.virtualJoystick.onInteract = () => {
      if (this.hud.currentInteractionTarget) {
        this.hud.executeCurrentInteraction();
      } else if (this.hud.currentActiveObject) {
        const actionBtn = document.getElementById('card-action-btn') as HTMLButtonElement;
        actionBtn?.click();
      } else {
        const closest = this.findClosestInteractive(4.5);
        if (closest) {
          this.hud.showInteractionCard(closest);
        }
      }
    };

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.enableAll();
    this.mouseCoords = new THREE.Vector2();

    // 1. Click Ripple Ring
    const ringGeo = new THREE.RingGeometry(0.35, 0.65, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88, // Neon green / vibrant gold
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    this.targetMarker = new THREE.Mesh(ringGeo, ringMat);
    this.targetMarker.rotation.x = -Math.PI / 2;
    this.targetMarker.position.y = 0.04;
    this.scene.add(this.targetMarker);

    // 2. Subtle Ground Hover Reticle
    const hoverGeo = new THREE.RingGeometry(0.2, 0.35, 24);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.4,
    });
    this.hoverReticle = new THREE.Mesh(hoverGeo, hoverMat);
    this.hoverReticle.rotation.x = -Math.PI / 2;
    this.hoverReticle.position.y = 0.03;
    this.scene.add(this.hoverReticle);
    this.hoverReticle.visible = false; // (no ring lying in the road until a mouse points at the ground)

    // Setup Event Listeners
    window.addEventListener('pointermove', (event) => this.onPointerMove(event));
    window.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    window.addEventListener('pointerup', (event) => this.onPointerUp(event));
    window.addEventListener('pointercancel', (event) => {
      this.fingers.delete(event.pointerId);
      if (this.fingers.size === 0) this.isRotatingCamera = false;
    });

    window.addEventListener('touchend', (e: TouchEvent) => {
      const wasDragging = this.hasDragged;
      this.isPointerDown = false;
      this.isRotatingCamera = false;
      // The mouse-style release that comes with a tap has already dealt with it
      if (this.tapHandled || PointerScope.pressIgnored) return;
      if (!wasDragging && e.changedTouches.length > 0 && PointerScope.isGameView(e.target)) {
        const t = e.changedTouches[0];
        this.handleCanvasClick(t.clientX, t.clientY);
      }
    }, { passive: true });

    // Prevent context menu on right click so player can freely rotate camera
    window.addEventListener('contextmenu', (e) => {
      if (PointerScope.isGameView(e.target)) {
        e.preventDefault();
      }
    });

    // Mouse wheel zoom, only for wheel turns over the 3D view (see PointerScope)
    PointerScope.onGameWheel((pixels) => {
      if (this.hud.currentNavMode === 'map' || !this.cameraManager) return false;
      this.cameraManager.zoom(pixels * 0.005);
      return true;
    });

    // Keyboard driving controls
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.key.toLowerCase();
      this.keys[k] = true;
      this.keys[e.code] = true;

      if (e.key === 'F9') {
        e.preventDefault();
        this.onToggleShowcase?.();
        return;
      }

      // The handbrake: not a press of whichever button was clicked last, nor a scroll of the page
      if (k === ' ' && this.player.isDriving) {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur?.();
      }

      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.pendingInteraction = null;
      }

      if (k === 'f') {
        this.onToggleVehicle?.();
      } else if (k === 'h') {
        this.onHonkVehicle?.();
      } else if (k === 'k') {
        this.onAutoDrive?.();
      } else if ((k === ',' || k === '<' || k === '.' || k === '>') && this.player.isDriving) {
        if (!e.repeat) this.onSignal?.(k === ',' || k === '<' ? -1 : 1);
      } else if (k === 'g' || k === 'o') {
        if (!this.onToggleGate?.()) {
          this.onBuyFromWindow?.('gala');
        }
      } else if (k === 'j') {
        // On the key going down, so a quick tap between two frames is not lost
        this.onBuyFromWindow?.('water');
      } else if (k === 'r') {
        this.onRefuelVehicle?.();
      } else if (k === 'v' && this.player.isDriving && this.cameraManager) {
        // At the wheel: behind the car, or over its bonnet
        const view = this.cameraManager.toggleDriveView();
        ViewHint.done();
        this.hud.showNotification(view === 'bonnet' ? '📷 Bonnet view: the road as the driver sees it' : '📷 Chase view: behind the car');
      } else if (k === 'v') {
        // Toggle camera preset (Third-Person -> Street -> Isometric -> Aerial)
        if (this.cameraManager) {
          const next = this.cameraManager.cyclePreset();
          const names: Record<string, string> = {
            close: 'Third-Person Close',
            street: 'Street Normal',
            isometric: 'High Isometric',
            aerial: 'Aerial Overview',
            eye: 'Inside view (eye level)',
          };
          this.hud.showNotification(`📷 Camera View: ${names[next] || next}`);
        }
      } else if (k === 'e') {
        if (e.defaultPrevented) {
          // The HUD's own E handler already acted on this key press
        } else if (this.hud.currentInteractionTarget) {
          e.preventDefault();
          this.hud.executeCurrentInteraction();
        } else if (this.hud.currentActiveObject) {
          const actionBtn = document.getElementById('card-action-btn') as HTMLButtonElement;
          actionBtn?.click();
        } else {
          const closest = this.findClosestInteractive(4.0);
          if (closest) {
            this.hud.showInteractionCard(closest);
          }
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = false;
      this.keys[e.code] = false;
    });

    // Prevent stuck keys when browser window/tab loses focus
    window.addEventListener('blur', () => {
      for (const k of Object.keys(this.keys)) {
        this.keys[k] = false;
      }
    });
  }

  private onPointerMove(event: PointerEvent): void {
    if (this.hud.currentNavMode === 'map') {
      this.hoverReticle.visible = false;
      return;
    }

    if (event.pointerType === 'touch') {
      const finger = this.fingers.get(event.pointerId);
      if (!finger || !this.cameraManager) return;
      if (this.fingers.size >= 2) {
        finger.x = event.clientX;
        finger.y = event.clientY;
        const spread = this.spread();
        // Fingers apart: nearer; together: further away
        if (this.pinchSpread > 0) this.cameraManager.zoom((this.pinchSpread - spread) * 0.03);
        this.pinchSpread = spread;
        return;
      }
      const moved = Math.hypot(event.clientX - this.pointerDownPos.x, event.clientY - this.pointerDownPos.y);
      if (moved > 8 || this.hasDragged) {
        this.hasDragged = true;
        this.isRotatingCamera = true;
        this.cameraManager.rotate(-(event.clientX - finger.x) * 0.0065, -(event.clientY - finger.y) * 0.0045);
        finger.x = event.clientX;
        finger.y = event.clientY;
      }
      return;
    }

    // A drag with any button (on a touchpad, tap twice and drag) turns the view, in a room as in the
    // street. The body walks with the arrow keys or WASD, or to a spot clicked; a drag never moves it
    if (this.isPointerDown && this.cameraManager) {
      const dist = Math.hypot(event.clientX - this.pointerDownPos.x, event.clientY - this.pointerDownPos.y);
      if (dist > 4) {
        this.hasDragged = true;
        this.isRotatingCamera = true;
        const deltaX = event.clientX - this.lastMouseX;
        const deltaY = event.clientY - this.lastMouseY;
        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
        const rotSpeed = 0.0055;
        this.cameraManager.rotate(-deltaX * rotSpeed, -deltaY * rotSpeed * 0.7);
        this.hoverReticle.visible = false;
        this.setCursor('grab');
        return;
      }
    }

    if (this.isRotatingCamera) {
      return;
    }

    // Convert to normalized device coordinates (-1 to +1)
    this.mouseCoords.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouseCoords.y = -(event.clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.mouseCoords, this.camera);
    this.raycaster.layers.enableAll();

    const isInside = this.world.interiorManager.isPlayerInside();
    const activeObjects = isInside
      ? this.world.interiorManager.getActiveInteractiveObjects()
      : this.world.interactiveObjects;

    if (this.onSelfClicked && this.pointerOnSelf(activeObjects, event.clientX, event.clientY)) {
      this.hoveredObject = null;
      this.hoverReticle.visible = false;
      this.setCursor('interact');
      return;
    }

    // Check walkable terrain / interior floor
    const floorMesh = isInside
      ? this.world.interiorManager.getActiveFloorMesh()
      : this.world.groundMesh;
    const floorHits = floorMesh ? this.raycaster.intersectObject(floorMesh, false) : [];

    // Interactive object hover
    const interactiveMeshes = activeObjects.map((obj) => obj.mesh);
    const interactiveHits = this.raycaster.intersectObjects(interactiveMeshes, true);

    if (interactiveHits.length > 0) {
      const closestHit = interactiveHits[0];
      const floorHit = floorHits.length > 0 ? floorHits[0] : null;
      const isDirectInteractiveHit = !floorHit || (closestHit.distance < floorHit.distance - 0.05);

      if (isDirectInteractiveHit) {
        const hitRoot = this.findInteractiveParent(closestHit.object);
        if (hitRoot) {
          this.hoveredObject = hitRoot;
          this.setCursor('interact');
          this.hoverReticle.position.copy(hitRoot.interactionPoint);
          this.hoverReticle.position.y = isInside ? 0.04 : 0.03;
          this.hoverReticle.visible = true;
          (this.hoverReticle.material as THREE.MeshBasicMaterial).opacity = 0.55;
          return;
        }
      }
    }

    if (!isInside && this.enterHere?.touched(this.raycaster.ray, floorHits[0]?.distance ?? 400)) {
      this.hoveredObject = null;
      this.hoverReticle.visible = false;
      this.setCursor('interact');
      return;
    }

    this.hoveredObject = null;

    if (floorHits.length > 0) {
      this.hoverGroundPoint.copy(floorHits[0].point);
      this.hoverReticle.position.copy(this.hoverGroundPoint);
      this.hoverReticle.position.y = isInside ? 0.04 : 0.03;
      this.hoverReticle.visible = true;
      (this.hoverReticle.material as THREE.MeshBasicMaterial).opacity = 0.4;
      this.setCursor('walk');
      return;
    }

    this.hoverReticle.visible = false;
    this.setCursor('default');
  }

  /**
   * Fingers on the 3D view, by pointer id. One finger dragged turns the camera; two pinched
   * zoom it. A finger on the joystick is not on the view, so the other thumb can turn the
   * camera while walking.
   */
  private fingers = new Map<number, { x: number; y: number }>();
  private pinchSpread = 0;

  private spread(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private onPointerDown(event: PointerEvent): void {
    this.tapHandled = false;
    if (this.hud.currentNavMode === 'map') return;
    if (!PointerScope.isGameView(event.target)) return;
    // This press closed a menu; it does nothing else
    if (PointerScope.pressIgnored) return;
    if (event.pointerType === 'touch') {
      this.fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.fingers.size >= 2) {
        // A second finger: this is a pinch, never a tap
        this.pinchSpread = this.spread();
        this.hasDragged = true;
        return;
      }
    }

    this.isPointerDown = true;
    this.hasDragged = false;
    this.pointerDownPos.set(event.clientX, event.clientY);
    this.lastMouseX = event.clientX;
    this.lastMouseY = event.clientY;

    if (event.button === 2 || event.button === 1) {
      this.isRotatingCamera = true;
    }
  }

  private onPointerUp(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      const tracked = this.fingers.delete(event.pointerId);
      if (this.fingers.size > 0) {
        // One finger of a pinch lifted: the other carries on turning from where it is now
        const [rest] = [...this.fingers.values()];
        this.pointerDownPos.set(rest.x, rest.y);
        this.pinchSpread = 0;
        return;
      }
      if (!tracked) return;
    }
    const wasDragging = this.hasDragged || this.isRotatingCamera;
    this.isPointerDown = false;
    this.isRotatingCamera = false;

    if (this.hud.currentNavMode === 'map') return;
    if (!PointerScope.isGameView(event.target)) return;
    if (PointerScope.pressIgnored) return;

    // If the user dragged to rotate the view, do not trigger walk or interaction!
    if (wasDragging) {
      return;
    }

    // Only respond to primary left click
    if (event.button !== 0) return;
    if (this.player.isDriving) return;

    this.tapHandled = true;
    this.handleCanvasClick(event.clientX, event.clientY);
  }

  /**
   * Is the pointer on the player's own character? Judged on the screen: inside the shape the
   * body takes up from head to feet, a little wider than it is so a finger can find it, unless
   * someone or something to interact with is in front. The name above the head does not count,
   * and nor does the ground just past the body: that is where a player taps to walk forward.
   * (It used to be anything the line of sight passed within 0.42 m of, which on a phone took in
   * the street straight ahead of the character.) Expects the raycaster to be aimed already.
   */
  private pointerOnSelf(activeObjects: InteractiveObject[], clientX: number, clientY: number): boolean {
    if (!this.player.mesh.visible || this.player.isDriving) return false;
    const feet = this.selfFeet.copy(this.player.mesh.position);
    feet.y += 0.05;
    const head = this.selfHead.copy(this.player.mesh.position);
    head.y += this.player.actor.pose?.legs === 'lie' ? 0.5 : this.player.actor.hold ? 1.35 : 1.8;
    const toScreen = (v: THREE.Vector3) => {
      const p = v.clone().project(this.camera);
      return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
    };
    const top = toScreen(head);
    const bottom = toScreen(feet);
    const tall = Math.hypot(top.x - bottom.x, top.y - bottom.y);
    // How far along the body (0 at the feet, 1 at the head) the pointer is, and how far to the side
    const along = ((clientX - bottom.x) * (top.x - bottom.x) + (clientY - bottom.y) * (top.y - bottom.y)) / Math.max(1, tall * tall);
    const side = Math.abs((clientX - bottom.x) * (top.y - bottom.y) - (clientY - bottom.y) * (top.x - bottom.x)) / Math.max(1, tall);
    const slack = 6 / Math.max(1, tall);
    if (along < -slack || along > 1 + slack || side > Math.max(14, tall * 0.2)) return false;
    this.raycaster.ray.closestPointToPoint(head.clone().lerp(feet, 0.5), this.selfNearest);

    const reach = this.raycaster.ray.origin.distanceTo(this.selfNearest);
    const inFront = this.raycaster.intersectObjects(activeObjects.map((obj) => obj.mesh), true)[0];
    return !inFront || inFront.distance > reach - 0.3 || this.findInteractiveParent(inFront.object) === null;
  }

  private handleCanvasClick(clientX: number, clientY: number): void {
    const actor = this.player.actor;

    this.mouseCoords.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouseCoords.y = -(clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.mouseCoords, this.camera);
    this.raycaster.layers.enableAll();

    const isInside = this.world.interiorManager.isPlayerInside();
    const activeObjects = isInside
      ? this.world.interiorManager.getActiveInteractiveObjects()
      : this.world.interactiveObjects;

    // 0. The player's own character: their menu, whatever they are in the middle of
    if (this.onSelfClicked && this.pointerOnSelf(activeObjects, clientX, clientY)) {
      this.pendingInteraction = null;
      this.onSelfClicked({ x: clientX, y: clientY });
      return;
    }

    // Walking through a doorway cannot be interrupted
    if (actor.sequence && !actor.sequence.interruptible) return;

    // Someone walking past: called to, and talked with
    if (!isInside && !actor.hold && this.streetTalk?.tapped(clientX, clientY)) {
      this.pendingInteraction = null;
      return;
    }

    // 1. Raycast walkable terrain / interior floor FIRST
    const floorMesh = isInside
      ? this.world.interiorManager.getActiveFloorMesh()
      : this.world.groundMesh;
    const floorHits = floorMesh ? this.raycaster.intersectObject(floorMesh, false) : [];

    // 2. Raycast interactive buildings & objects
    const buildingMeshes = activeObjects.map((obj) => obj.mesh);
    const buildingHits = this.raycaster.intersectObjects(buildingMeshes, true);

    if (buildingHits.length > 0) {
      const closestBuildingHit = buildingHits[0];
      const floorHit = floorHits.length > 0 ? floorHits[0] : null;

      // An interactive object is only directly clicked if:
      // - There is no floor hit behind it, OR
      // - The interactive object is physically closer to the camera than the floor
      const isDirectInteractiveClick = !floorHit || (closestBuildingHit.distance < floorHit.distance - 0.05);

      if (isDirectInteractiveClick) {
        const hitObj = this.findInteractiveParent(closestBuildingHit.object);
        // A building touched goes straight in (its door's own card is for things with no inside)
        const own = !isInside && hitObj ? this.enterHere?.of(hitObj) : null;
        const body = !isInside ? this.enterHere?.touched(this.raycaster.ray, closestBuildingHit.distance - 0.2) : null;
        const plot = hitObj?.id.startsWith('plot_') ? this.enterHere?.touched(this.raycaster.ray, closestBuildingHit.distance + 3) : null;
        const into = plot?.ground.home ? plot.ground : own ?? body?.ground ?? null;
        if (into && !actor.hold) {
          this.goInto(into);
          return;
        }
        if (hitObj) {
          if (actor.hold) {
            // Seated: look at who or what was clicked without getting up (to wave across the room, say)
            this.hud.showInteractionCard(hitObj);
            return;
          }
          this.approachAndInteract(hitObj);
          return;
        }
      }
    }

    // 2b. The wall of a building with a way in: straight in, from any side of it
    if (!isInside && !actor.hold) {
      const body = this.enterHere?.touched(this.raycaster.ray, floorHits[0]?.distance ?? 400);
      if (body && body.point.y > 0.3) {
        this.goInto(body.ground);
        return;
      }
    }

    // 3. Click on ground / interior floor -> walk directly there!
    if (floorHits.length > 0) {
      const clickPoint = floorHits[0].point;
      if (!isInside && this.onGroundClick?.(clickPoint)) return;
      if (isInside && this.onFloorClick?.(clickPoint)) return;
      this.pendingInteraction = null;
      // A click on a table or bed means "go over there", not "walk into it"
      const nav = isInside ? this.world.interiorManager.getActiveNav() : null;
      this.walkPlayerTo(nav ? nav.closestFree(clickPoint) : clickPoint);
      this.spawnClickMarker(clickPoint, 0x00ff88); // Emerald target
      this.hud.hideInteractionCard();
    }
  }

  /** Into a place: at once when the player is anywhere near it, else walked to first */
  public goInto(ground: Ground): void {
    const at = this.player.position;
    this.pendingInteraction = null;
    this.hud.hideInteractionCard();
    if (this.player.isDriving) return;
    if ((this.enterHere?.distance(ground, at.x, at.z) ?? 0) <= TOUCH_FROM) {
      this.player.stopMoving();
      ground.go();
      return;
    }
    this.spawnClickMarker(ground.door, 0xfacc15);
    this.walkPlayerTo(ground.door, () => ground.go());
  }

  /**
   * Walk the player up to an object and open its card on arrival (or at once if already beside it).
   * Used by clicks in the 3D view and by on-screen shortcuts, so nothing needs the keyboard.
   */
  /** What the player last tapped to go to: while they are in reach of it, its card is the one shown */
  private chosen: InteractiveObject | null = null;

  /** This keeps the action button while the player is in reach of it, over anything nearer (the vehicle just got out of) */
  public prefer(obj: InteractiveObject | null): void {
    this.chosen = obj;
  }

  public approachAndInteract(obj: InteractiveObject): void {
    this.chosen = obj;
    const dist = this.player.position.distanceTo(obj.interactionPoint);
    const threshold = obj.id.startsWith('veh-') ? 3.5 : 2.8;

    if (dist <= threshold) {
      // Already within close proximity: face object and open immediately
      const lookDir = new THREE.Vector3().subVectors(obj.interactionPoint, this.player.position);
      if (lookDir.lengthSq() > 0.01) {
        this.player.mesh.rotation.y = Math.atan2(lookDir.x, lookDir.z);
      }
      this.pendingInteraction = null;
      this.hud.showInteractionCard(obj);
    } else {
      // Player is at a distance: approach the object first, then interact on arrival
      this.spawnClickMarker(obj.interactionPoint, 0xfacc15); // Golden approach target
      this.hud.hideInteractionCard();
      const show = () => {
        const lookDir = new THREE.Vector3().subVectors(obj.interactionPoint, this.player.position);
        if (lookDir.lengthSq() > 0.01) this.player.mesh.rotation.y = Math.atan2(lookDir.x, lookDir.z);
        this.pendingInteraction = null;
        this.hud.showInteractionCard(obj);
      };
      const routed = this.walkPlayerTo(obj.interactionPoint, show);
      // Outdoors: pendingInteraction is a backup if the walk ends short of the spot
      this.pendingInteraction = routed ? null : obj;
    }
  }

  /**
   * Sends the player to a point. In a room with a floor map they walk around the furniture
   * (and `onArrive` runs when they get there); elsewhere they walk straight, as before.
   * Returns true if the routed walk was used.
   */
  private walkPlayerTo(point: THREE.Vector3, onArrive?: () => void, retried = false): boolean {
    const interiors = this.world.interiorManager;
    const nav = interiors.isPlayerInside() ? interiors.getActiveNav() : null;
    const actor = this.player.actor;
    if (!nav) {
      if (actor.scripted && InteractionDirector.get().interrupt(actor) === 'locked') return false;
      this.player.setDestination(point, onArrive);
      // Still false: outdoors is not room-nav routing; callers may also keep pendingInteraction
      return false;
    }
    if (InteractionDirector.get().interrupt(actor) === 'locked') {
      // Getting up from a chair comes first; set off as soon as that is done
      const current = actor.sequence;
      if (current && !retried) current.finished.then(() => this.walkPlayerTo(point, onArrive, true));
      return true;
    }
    const walk = new Sequence('walk', [actor]).add(steps.walk(actor, point, { nav, speed: 5.5 }));
    walk.onEnd((reason) => {
      if (reason === 'done') onArrive?.();
    });
    InteractionDirector.get().run(walk);
    return true;
  }

  private setCursor(state: 'default' | 'walk' | 'interact' | 'grab'): void {
    if (this.cursorState === state) return;
    this.cursorState = state;

    document.body.style.cursor =
      state === 'interact' ? 'pointer' :
      state === 'walk' ? 'crosshair' :
      state === 'grab' ? 'grabbing' :
      'default';
  }


  private findInteractiveParent(obj: THREE.Object3D): InteractiveObject | null {
    // Ground, terrain, interior floor and room root should NEVER be matched as interactive!
    if (
      obj.name === 'interior_floor_mesh' ||
      obj.name === 'ground' ||
      obj === this.world.groundMesh ||
      obj === this.world.interiorManager.getActiveFloorMesh() ||
      obj === this.world.interiorManager.getActiveInteriorGroup()
    ) {
      return null;
    }

    let curr: THREE.Object3D | null = obj;
    const isInside = this.world.interiorManager.isPlayerInside();
    const list = isInside
      ? this.world.interiorManager.getActiveInteractiveObjects()
      : this.world.interactiveObjects;
    const activeGroup = this.world.interiorManager.getActiveInteriorGroup();

    while (curr) {
      if (isInside && curr === activeGroup) break;
      const match = list.find((item) => item.mesh === curr);
      if (match) return match;
      curr = curr.parent;
    }
    return null;
  }

  private spawnClickMarker(position: THREE.Vector3, colorHex: number): void {
    this.targetMarker.position.x = position.x;
    this.targetMarker.position.z = position.z;
    (this.targetMarker.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.targetMarker.material as THREE.MeshBasicMaterial).opacity = 0.9;
    this.targetMarker.scale.set(0.6, 0.6, 0.6);
    this.markerAnimTime = 0.45; // Seconds duration
  }

  /** Each thing's reach, kept for a few seconds: worked out from its id, for hundreds of things every frame */
  private readonly radii = new Map<string, number>();
  private radiiAt = 0;

  private getInteractionRadius(id: string): number {
    const now = performance.now();
    if (now - this.radiiAt > 5000) {
      this.radiiAt = now;
      this.radii.clear();
    }
    let radius = this.radii.get(id);
    if (radius === undefined) {
      radius = this.workOutRadius(id);
      this.radii.set(id, radius);
    }
    return radius;
  }

  private workOutRadius(id: string): number {
    const dest = DestinationRegistry.getInstance().getById(id);
    if (dest) {
      return dest.entrance.triggerRadius || 6.5;
    }
    if (['lagos-hospital', 'hospital', 'lagos-bank', 'bank', 'mama-put', 'buka', 'police-station', 'police', 'villa-compound', 'palm-view-flats', 'unilag-campus', 'mma-airport', 'barber-shop'].includes(id)) {
      return 6.5;
    }
    if (id === 'interior_exit_door') return 3.5;
    if (id.startsWith('veh-')) return 4.5;
    if (id.startsWith('interior_npc_')) return 3.2;
    if (id.startsWith('remote_player_')) return 3.8;
    return 3.8;
  }

  private createInteractionTarget(obj: InteractiveObject, dist: number): InteractionTarget {
    const id = obj.id;

    // 1. Canonical Destination Registry Match (Single source of truth)
    const dest = DestinationRegistry.getInstance().getById(id);
    if (dest && dest.isEnterable) {
      // A place that keeps hours says so at its door when it is shut
      const shut = !InteriorManager.getInstance().isOpenNow(dest.interiorId);
      return {
        id: dest.id,
        name: dest.name,
        category: dest.category,
        label: shut ? `🔒 ${dest.name} is closed (${dest.openingHours})` : dest.entrance.promptLabel,
        action: 'enter-interior',
        interiorId: dest.interiorId,
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }

    if (id === 'lagos-hospital' || id === 'hospital') {
      return {
        id: 'st_nicholas_hospital',
        name: 'St. Nicholas General Hospital',
        category: obj.category,
        label: 'Enter St. Nicholas General Hospital',
        action: 'enter-interior',
        interiorId: 'hospital',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'lagos-bank' || id === 'bank') {
      return {
        id: 'lagos_bank',
        name: 'Eko Commercial Bank',
        category: obj.category,
        label: 'Enter Eko Commercial Bank',
        action: 'enter-interior',
        interiorId: 'bank',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'mama-put' || id === 'buka') {
      return {
        id: 'mama_put_buka',
        name: 'Mama Put Buka',
        category: obj.category,
        label: 'Enter Mama Put Buka',
        action: 'enter-interior',
        interiorId: 'restaurant',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'police-station' || id === 'police') {
      return {
        id: 'area_command_police',
        name: 'Area Command Police Station',
        category: obj.category,
        label: 'Enter Area Command Police Station',
        action: 'enter-interior',
        interiorId: 'police',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'villa-compound') {
      return {
        id: 'villa-compound',
        name: 'Victoria Residence Estate',
        category: obj.category,
        label: 'Enter Victoria Residence Apartment',
        action: 'enter-interior',
        interiorId: 'residence',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'palm-view-flats') {
      return {
        id: 'palm-view-flats',
        name: 'Palm View Residence',
        category: obj.category,
        label: 'Enter Palm View Residence',
        action: 'enter-interior',
        interiorId: 'residence',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'barber-shop') {
      return {
        id: 'barber-shop',
        name: 'Lagos Executive Barbershop',
        category: obj.category,
        label: 'Enter Lagos Barbers',
        action: 'enter-interior',
        interiorId: 'barber-shop',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'building',
      };
    }
    if (id === 'interior_exit_door') {
      return {
        id: 'interior_exit_door',
        name: obj.exitLabel ?? 'Exit to Street',
        category: obj.category,
        label: obj.exitLabel ?? 'Exit to Street',
        action: 'exit-interior',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'door',
      };
    }
    if (id.startsWith('plot_')) {
      return {
        id: obj.id,
        name: obj.name,
        category: obj.category,
        label: `📋 The plot at ${obj.name}`,
        action: 'interact',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'station',
      };
    }
    if (id.startsWith('gate_')) {
      return {
        id: obj.id,
        name: obj.name,
        category: obj.category,
        label: `🚪 Open / Close Gate (${obj.name})`,
        action: 'interact',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'station',
      };
    }
    if (id.startsWith('veh-')) {
      return {
        id: obj.id,
        name: obj.name,
        category: obj.category,
        label: `Board & Drive ${obj.name}`,
        action: 'enter-vehicle',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'vehicle',
      };
    }
    if (id.startsWith('interior_npc_')) {
      return {
        id: obj.id,
        name: obj.name,
        category: obj.category,
        label: `Talk to ${obj.name}`,
        action: 'interact',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'npc',
      };
    }
    if (id.startsWith('remote_player_')) {
      return {
        id: obj.id,
        name: obj.name,
        category: 'Online Citizen',
        label: `Interact with ${obj.name} [E]`,
        action: 'interact',
        distance: dist,
        interactionPoint: obj.interactionPoint,
        interactiveObject: obj,
        type: 'npc',
      };
    }

    // Specific Stations inside interiors
    const stationLabels: Record<string, string> = {
      hosp_reception: '📋 Register & Vital Signs Check',
      hosp_doctor_desk: '🩺 Full Medical Diagnosis & Treatment',
      hosp_ward_bed: '🛏️ Rest on Clinical Ward Bed',
      hosp_pharmacy: '💊 Purchase Coartem Malaria Medicine',
      bank_atm_station: '🏧 Instant ATM Cash Withdrawal',
      bank_teller_station: '💱 Foreign Remittance Wire Pickup',
      bank_manager_desk: '💼 Apply for Lagos SME Loan',
      buka_food_counter: '🍲 Order Firewood Party Jollof',
      buka_table_vip: '🍽️ Sit Down & Chop Life',
      shop_shelf_drinks: '🥤 Look in the drinks fridge',
      shop_shelf_food: '🍞 Look along the food shelf',
      shop_shelf_snacks: '🍪 Look along the snacks shelf',
      shop_shelf_household: '🔦 Look along the household shelf',
      shop_checkout: '🧾 Pay at the till',
      police_front_desk: '📝 File Citizen Incident Report',
      police_holding_cell: '⚖️ Pay Citizen Bail Bond',
      unilag_lecture_podium: '🎓 Attend Faculty Lecture',
      unilag_library_desk: '📚 Deep Academic Research',
      unilag_admin_portal: '📝 Register Semester Courses',
      unilag_quad_gist: '💬 Socialize at Student Quad',
      airport_checkin_desk: '🎫 Flight Check-In & Boarding Pass',
      airport_security_gate: '🛡️ Aviation Security Screening',
      airport_flight_abuja: '✈️ Board Flight to Abuja FCT',
      airport_flight_ph: '✈️ Board Flight to Port Harcourt',
      airport_vip_lounge: '🥂 Relax in Executive VIP Lounge',
      airport_baggage_carousel: '🧳 Claim Checked Luggage',
      'flat-workstation': '💻 Complete Remote Tech Sprint',
    };

    const label = stationLabels[id] || `Interact with ${obj.name}`;

    return {
      id: obj.id,
      name: obj.name,
      category: obj.category,
      label,
      action: 'interact',
      distance: dist,
      interactionPoint: obj.interactionPoint,
      interactiveObject: obj,
      type: id.startsWith('npc-') ? 'npc' : 'station',
    };
  }

  /** The street's own interactive things, sorted out of the world's list (see updateProximityTarget) */
  private streetObjects: InteractiveObject[] = [];
  private streetFrom: InteractiveObject[] | null = null;
  private streetFromLength = -1;
  private streetAt = 0;

  public updateProximityTarget(): void {
    if (this.hud.currentNavMode === 'map') {
      this.hud.setEnterHere(null);
      if (this.hud.currentInteractionTarget) {
        this.hud.setProximityTarget(null);
      }
      return;
    }

    // In the middle of a talk in the street: what can be said back has the button's place
    if (this.streetTalk?.talking) {
      this.hud.setEnterHere(null);
      if (this.hud.currentInteractionTarget) this.hud.setProximityTarget(null);
      return;
    }

    // No prompt while walking through a doorway or sitting at a table
    const actor = this.player.actor;
    if ((actor.sequence && !actor.sequence.interruptible) || actor.hold) {
      this.hud.setEnterHere(null);
      if (this.hud.currentInteractionTarget) this.hud.setProximityTarget(null);
      return;
    }

    const isInside = this.world.interiorManager.isPlayerInside();
    let candidates: InteractiveObject[] = [];

    if (isInside) {
      candidates = this.world.interiorManager.getActiveInteractiveObjects();
    } else {
      // In street mode, exclude interior objects (the list is sorted out again only when the world's list changes)
      const all = this.world.interactiveObjects;
      if (all !== this.streetFrom || all.length !== this.streetFromLength || performance.now() - this.streetAt > 2000) {
        this.streetFrom = all;
        this.streetFromLength = all.length;
        this.streetAt = performance.now();
        this.streetObjects = all.filter((o) => {
        return (
          o.id !== 'interior_exit_door' &&
          !o.id.startsWith('interior_npc_') &&
          !o.id.startsWith('hosp_') &&
          !o.id.startsWith('bank_') &&
          !o.id.startsWith('buka_') &&
          !o.id.startsWith('shop_') &&
          !o.id.startsWith('police_') &&
          !o.id.startsWith('unilag_') &&
          !o.id.startsWith('airport_')
        );
        });
      }
      candidates = this.streetObjects.slice();

      const netMgr = NetworkManager.getInstance();
      if (netMgr) {
        netMgr.remotePlayers.forEach((rp, rId) => {
          candidates.push({
            mesh: rp.mesh,
            id: `remote_player_${rId}`,
            name: rp.name || `@${rId.substring(0, 8)}`,
            category: 'Online Citizen',
            description: `Live Lagos Citizen strolling Broad Street. Emote: ${rp.currentEmote}. Press [E] to interact!`,
            interactionPoint: rp.mesh.position.clone(),
          });
        });
      }
    }

    let nearestCandidate: InteractiveObject | null = null;
    let minDistance = Infinity;
    let bestRank = Infinity;
    // Walked away from it, or it is gone from this place: the nearest thing has the prompt again
    if (this.chosen && (!candidates.includes(this.chosen) || this.player.position.distanceTo(this.chosen.interactionPoint) > this.getInteractionRadius(this.chosen.id) + 0.5) && !this.player.isMoving && !this.player.actor.sequence) this.chosen = null;

    for (const obj of candidates) {
      const radius = this.getInteractionRadius(obj.id);
      const dist = this.player.position.distanceTo(obj.interactionPoint);
      // Some staffed stations share their exact standing spot with the attendant. The station
      // carries the action, so it wins the tie; attendants standing apart keep their own prompt.
      // Someone walking past does not take the prompt from the door or desk the player is standing at
      // What the player chose to go to keeps the prompt over a door that happens to be nearer
      const rank = obj === this.chosen ? -1 : obj.moving ? dist + 6 : obj.id.startsWith('interior_npc_') ? dist + 0.3 : dist;
      if (dist <= radius && rank < bestRank) {
        bestRank = rank;
        minDistance = dist;
        nearestCandidate = obj;
      }
    }

    // The place whose grounds these are: its button is always there, beside whatever else is close
    const driving = this.player.isDriving;
    const standing = !driving || Math.abs(this.player.currentVehicle?.currentSpeed ?? 0) < 1.2;
    const ground = !isInside && standing ? this.enterHere?.at(this.player.position.x, this.player.position.z) ?? null : null;
    const sameDoor = !!ground && !!nearestCandidate && (ground.object === nearestCandidate || (ground.home && /^(plot_|villa-compound|palm-view)/.test(nearestCandidate.id)));
    // Someone beside the player: the second button when a door or a thing has the first
    const passer = isInside || driving ? null : this.streetTalk?.target() ?? null;
    const hello = passer && { label: passer.label, home: false, icon: '💬', run: passer.run! };
    if (ground && !driving && (!nearestCandidate || sameDoor)) {
      this.hud.setEnterHere(hello);
      this.hud.setProximityTarget({
        id: ground.object?.id ?? ground.id, name: ground.name, category: ground.object?.category ?? 'Home', label: ground.label, action: 'enter-interior',
        distance: nearestCandidate ? minDistance : 0, interactionPoint: ground.door, interactiveObject: ground.object ?? nearestCandidate!, type: 'building', run: () => this.goInto(ground),
      });
      return;
    }
    this.hud.setEnterHere(ground ? { label: ground.label, home: ground.home, run: () => (driving ? this.onEnterFromCar?.(ground) : this.goInto(ground)) } : nearestCandidate ? hello : null);

    if (nearestCandidate) {
      const target = this.createInteractionTarget(nearestCandidate, minDistance);
      this.hud.setProximityTarget(target);

      if (this.lastLoggedTargetId !== target.id) {
        this.lastLoggedTargetId = target.id;
        console.log(`[Interaction] mode: ${isInside ? 'interior' : 'street'}`);
        console.log(`[Interaction] nearest target: ${target.name}`);
        console.log(`[Interaction] distance: ${target.distance.toFixed(1)}`);
        console.log(`[Interaction] prompt: ${target.label}`);
      }
    } else if (passer) {
      this.hud.setProximityTarget(passer);
    } else {
      if (this.hud.currentInteractionTarget) {
        this.hud.setProximityTarget(null);
        this.lastLoggedTargetId = null;
      }
    }
  }

  public update(delta: number): void {
    // The joystick holds keys down while it is pushed, and lets go of exactly those when it is
    // released. (It used to only ever press them: once pushed forward the player walked on for
    // good, forward and back cancelled each other, and a tap on the ground or a station was
    // undone at once by the "held" key.)
    if (this.virtualJoystick) {
      const joystick = this.virtualJoystick.isVisible ? this.virtualJoystick.activeKeys : {};
      for (const k of ['w', 'a', 's', 'd', 'shift']) {
        const pushed = !!(joystick as Record<string, boolean>)[k];
        if (pushed) {
          this.keys[k] = true;
          this.joystickHeld.add(k);
        } else if (this.joystickHeld.has(k)) {
          this.keys[k] = false;
          this.joystickHeld.delete(k);
        }
      }
    }

    // Pushing a movement key or the joystick breaks out of a scripted action that allows it
    if (this.player.actor.scripted) {
      const k = this.keys;
      if (k['w'] || k['a'] || k['s'] || k['d'] || k['arrowup'] || k['arrowdown'] || k['arrowleft'] || k['arrowright']) {
        InteractionDirector.get().interrupt(this.player.actor);
      }
    }

    // Continuously evaluate nearest proximity interactive target
    this.updateProximityTarget();

    // Check pending interaction approach arrival
    if (this.pendingInteraction) {
      const dist = this.player.position.distanceTo(this.pendingInteraction.interactionPoint);
      const threshold = this.pendingInteraction.id.startsWith('veh-') ? 3.5 : 2.5;

      if (dist <= threshold || !this.player.isMoving) {
        const hitObj = this.pendingInteraction;
        this.pendingInteraction = null;
        this.player.stopMoving();

        // Turn smoothly towards the interaction point
        const lookDir = new THREE.Vector3().subVectors(hitObj.interactionPoint, this.player.position);
        if (lookDir.lengthSq() > 0.01) {
          this.player.mesh.rotation.y = Math.atan2(lookDir.x, lookDir.z);
        }

        this.hud.showInteractionCard(hitObj);
      }
    }

    // Auto-dismiss interaction card if player moves far away
    if (this.hud.currentActiveObject && !this.pendingInteraction && !this.player.actor.hold) {
      const activeDist = this.player.position.distanceTo(this.hud.currentActiveObject.interactionPoint);
      if (activeDist > 6.0) {
        this.hud.hideInteractionCard();
      }
    }

    // Animate click ripple marker
    if (this.markerAnimTime > 0) {
      this.markerAnimTime -= delta;
      const progress = 1 - this.markerAnimTime / 0.45;
      const scale = 0.6 + progress * 0.9;
      this.targetMarker.scale.set(scale, scale, scale);
      (this.targetMarker.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.9 * (1 - progress)
      );
    }

    // Hover reticle pulse
    if (this.hoverReticle.visible) {
      const pulse = 1 + Math.sin(Date.now() * 0.006) * 0.08;
      this.hoverReticle.scale.set(pulse, pulse, pulse);
    }

    // Keyboard Camera Rotation [Q] = Turn Left, [R] = Turn Right
    if (this.cameraManager && this.hud.currentNavMode !== 'map') {
      const rotRate = delta * 2.4;
      if (this.keys['q'] || this.keys['[']) {
        this.cameraManager.rotate(rotRate);
      }
      if (this.keys['r'] || this.keys[']']) {
        this.cameraManager.rotate(-rotRate);
      }
    }
  }

  public findClosestInteractive(maxDist: number = 3.5): InteractiveObject | null {
    let closest: InteractiveObject | null = null;
    let minDist = maxDist;
    const isInside = this.world.interiorManager.isPlayerInside();
    const list: InteractiveObject[] = isInside
      ? [...this.world.interiorManager.getActiveInteractiveObjects()]
      : [...this.world.interactiveObjects];

    if (!isInside) {
      const netMgr = NetworkManager.getInstance();
      if (netMgr) {
        netMgr.remotePlayers.forEach((rp, rId) => {
          list.push({
            mesh: rp.mesh,
            id: `remote_player_${rId}`,
            name: rp.name || `@${rId.substring(0, 8)}`,
            category: 'Online Citizen',
            description: `Live Lagos Citizen strolling Broad Street. Emote: ${rp.currentEmote}. Press [E] to interact!`,
            interactionPoint: rp.mesh.position.clone(),
          });
        });
      }
    }

    for (const obj of list) {
      const d = this.player.position.distanceTo(obj.interactionPoint);
      if (d < minDist) {
        minDist = d;
        closest = obj;
      }
    }
    return closest;
  }
}
