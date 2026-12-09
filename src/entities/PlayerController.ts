import * as THREE from 'three';
import { CollisionWorld } from '../core/SpatialGrid';
import { AvatarConfig } from '../data/characters';
import { WeaponDef } from '../data/weapons';
import { ArtifactDef } from '../data/artifacts';
import {
  SWIM_DEPTH_THRESHOLD,
  WATER_LEVEL,
  WORLD_PLAYABLE_LIMIT,
  clamp,
  getInsideInterior,
  getTerrainHeight,
  getWalkableHeight,
} from '../world/terrainMath';
import { AnimState, AvatarAnimator } from './AvatarAnimator';
import { AvatarJoints, createAvatarRig } from './AvatarRig';

export class PlayerController {
  readonly joints: AvatarJoints;
  readonly animator = new AvatarAnimator();
  readonly pos = new THREE.Vector3(0, 4.0, 14);
  readonly vel = new THREE.Vector3();

  yaw = Math.PI; // Facing North toward Fountain at (0,0)
  camYaw = Math.PI;
  camPitch = 0.28;
  camDistance = 5.8;

  grounded = true;
  swimming = false;
  sprinting = false;
  guarding = false;
  dodgeTimer = 0;
  dodgeDir = new THREE.Vector3();
  pointerLocked = false;

  private readonly keys = new Set<string>();
  private readonly moveDir = new THREE.Vector3();
  private readonly camTarget = new THREE.Vector3();
  private smoothCamDist = 5.8;
  private isDraggingCam = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private inputEnabled = false;

  constructor(
    scene: THREE.Scene,
    config: AvatarConfig,
    mainWeapon: WeaponDef,
    offhandWeapon: WeaponDef | null,
    artifacts: ArtifactDef[],
    private readonly canvas: HTMLCanvasElement
  ) {
    this.joints = createAvatarRig(config, mainWeapon, offhandWeapon, artifacts);
    this.joints.root.position.copy(this.pos);
    this.joints.root.rotation.y = this.yaw;
    scene.add(this.joints.root);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.guarding = false;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
  }

  togglePointerLock(): void {
    if (!this.inputEnabled) return;
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    } else {
      this.canvas.requestPointerLock?.();
    }
  }

  isKeyDown(code: string): boolean {
    return this.keys.has(code);
  }

  triggerDodge(staminaOk: boolean): boolean {
    if (this.dodgeTimer > 0 || this.swimming || !staminaOk) return false;
    this.dodgeTimer = 0.34;
    if (this.moveDir.lengthSq() > 0.01) {
      this.dodgeDir.copy(this.moveDir).normalize();
    } else {
      this.dodgeDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    }
    this.animator.triggerAction('dodge', 0.34);
    return true;
  }

  teleport(x: number, z: number): void {
    const y = getWalkableHeight(x, z);
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.joints.root.position.copy(this.pos);
  }

  rebuildVisuals(
    config: AvatarConfig,
    mainWeapon: WeaponDef,
    offhandWeapon: WeaponDef | null,
    artifacts: ArtifactDef[]
  ): void {
    this.joints.rebuild(config, mainWeapon, offhandWeapon, artifacts);
  }

  update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    collisions: CollisionWorld,
    moveSpeedMultiplier: number,
    swimSpeedMultiplier: number,
    isDead: boolean
  ): void {
    if (isDead) {
      this.animator.update(this.joints, dt, 'dead', 0);
      this.updateCamera(dt, camera);
      return;
    }

    // Q/E optional camera rotation for trackpad friendliness
    if (this.inputEnabled) {
      if (this.keys.has('KeyQ')) this.camYaw += dt * 2.1;
      if (this.keys.has('KeyE')) this.camYaw -= dt * 2.1;
    }

    // Compute camera-relative movement vector
    let inputX = 0;
    let inputZ = 0;
    if (this.inputEnabled) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    }

    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    this.moveDir.set(fwdX * inputZ + rightX * inputX, 0, fwdZ * inputZ + rightZ * inputX);
    const hasInput = this.moveDir.lengthSq() > 0.001;
    if (hasInput) this.moveDir.normalize();

    this.sprinting =
      this.inputEnabled &&
      hasInput &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      !this.guarding &&
      this.dodgeTimer <= 0;

    // Horizontal motion
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const dodgeSpeed = 14.5 * moveSpeedMultiplier;
      this.pos.x += this.dodgeDir.x * dodgeSpeed * dt;
      this.pos.z += this.dodgeDir.z * dodgeSpeed * dt;
      this.yaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    } else if (hasInput) {
      const baseSpeed = this.swimming ? 5.6 * swimSpeedMultiplier : this.sprinting ? 10.6 : 7.0;
      const speed = baseSpeed * (this.guarding ? 0.55 : 1.0) * moveSpeedMultiplier;
      this.pos.x += this.moveDir.x * speed * dt;
      this.pos.z += this.moveDir.z * speed * dt;

      const targetYaw = Math.atan2(this.moveDir.x, this.moveDir.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 14);
    }

    // Clamp to playable world bounds
    this.pos.x = clamp(this.pos.x, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
    this.pos.z = clamp(this.pos.z, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);

    // Resolve smooth obstacle & enterable wall collisions
    collisions.resolveMovement(this.pos, 0.48);

    // Vertical physics: Terrain, Bridges, Interiors & Water Swimming
    const groundY = getWalkableHeight(this.pos.x, this.pos.z);
    const inDeepWater = groundY < SWIM_DEPTH_THRESHOLD;
    this.swimming = inDeepWater && this.pos.y <= WATER_LEVEL + 0.15;

    if (this.swimming) {
      const targetSwimY = WATER_LEVEL - 0.85;
      if (this.inputEnabled && this.keys.has('Space')) {
        this.vel.y = 4.2;
      } else {
        this.vel.y += (targetSwimY - this.pos.y) * 10 * dt;
        this.vel.y *= Math.exp(-5 * dt);
      }
      this.pos.y += this.vel.y * dt;
      if (this.pos.y < groundY) {
        this.pos.y = groundY;
        this.vel.y = 0;
      }
      this.grounded = false;
    } else {
      if (this.inputEnabled && this.keys.has('Space') && this.grounded) {
        this.vel.y = 8.4;
        this.grounded = false;
      }
      this.vel.y -= 22.0 * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.vel.y = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
    }

    this.joints.root.position.copy(this.pos);
    this.joints.root.rotation.y = this.yaw;

    let loco: AnimState = 'idle';
    if (this.swimming) loco = 'swim';
    else if (!this.grounded) loco = 'jump';
    else if (this.guarding) loco = 'guard';
    else if (hasInput) loco = this.sprinting ? 'sprint' : 'run';

    this.animator.update(this.joints, dt, loco, hasInput ? (this.sprinting ? 1 : 0.65) : 0);
    this.updateCamera(dt, camera);
  }

  private updateCamera(dt: number, camera: THREE.PerspectiveCamera): void {
    const inside = getInsideInterior(this.pos.x, this.pos.z);
    const targetDist = inside ? Math.min(this.camDistance, 3.1) : this.camDistance;
    this.smoothCamDist += (targetDist - this.smoothCamDist) * (1 - Math.exp(-10 * dt));

    this.camTarget.set(this.pos.x, this.pos.y + 1.48, this.pos.z);
    const horizDist = Math.cos(this.camPitch) * this.smoothCamDist;
    const vertDist = Math.sin(this.camPitch) * this.smoothCamDist;

    const camX = this.camTarget.x + Math.sin(this.camYaw) * horizDist;
    const camZ = this.camTarget.z + Math.cos(this.camYaw) * horizDist;
    let camY = this.camTarget.y + vertDist;

    const terrainUnderCam = getTerrainHeight(camX, camZ);
    if (!inside && camY < terrainUnderCam + 0.65) {
      camY = terrainUnderCam + 0.65;
    }
    if (inside && camY > inside.ceilingY - 0.6) {
      camY = inside.ceilingY - 0.6;
    }

    camera.position.set(camX, camY, camZ);
    camera.lookAt(this.camTarget);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.inputEnabled) return;
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.inputEnabled) return;
    if (e.button === 1 || (e.button === 0 && !this.pointerLocked && e.shiftKey)) {
      this.isDraggingCam = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    } else if (e.button === 2 && !this.pointerLocked) {
      this.isDraggingCam = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private onPointerUp = (): void => {
    this.isDraggingCam = false;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.inputEnabled) return;
    if (this.pointerLocked) {
      this.camYaw -= e.movementX * 0.0032;
      this.camPitch = clamp(this.camPitch + e.movementY * 0.0028, -0.18, 1.15);
    } else if (this.isDraggingCam) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw -= dx * 0.0052;
      this.camPitch = clamp(this.camPitch + dy * 0.0045, -0.18, 1.15);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.inputEnabled) return;
    this.camDistance = clamp(this.camDistance + e.deltaY * 0.006, 2.8, 14.0);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.joints.dispose();
  }
}
