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
import { buildWeaponMesh, disposeObjectTree } from './WeaponMesh';

export type CameraMode = 'tpp' | 'fpp';

export class PlayerController {
  readonly joints: AvatarJoints;
  readonly animator = new AvatarAnimator();
  readonly pos = new THREE.Vector3(0, 4.0, 14);
  readonly vel = new THREE.Vector3();

  // Unified eye-direction angles:
  // forward = (sin(lookYaw), 0, cos(lookYaw)); PI = facing North (-Z toward Fountain)
  yaw = Math.PI;
  lookYaw = Math.PI;
  lookPitch = -0.1; // Slight comfortable downward angle in TPP, 0 = horizon
  camMode: CameraMode = 'tpp';
  camDistance = 4.6;

  grounded = true;
  swimming = false;
  sprinting = false;
  guarding = false;
  dodgeTimer = 0;
  dodgeDir = new THREE.Vector3();
  pointerLocked = false;

  // Screen shake impulse
  shakeIntensity = 0;

  // First-person 3D weapon viewmodel attached to camera
  private readonly fppGroup = new THREE.Group();
  private readonly fppMainSlot = new THREE.Group();
  private readonly fppOffSlot = new THREE.Group();
  private fppSwingTimer = 0;
  private fppSwingMax = 0.24;
  private fppSwingDir = 1;
  private bobPhase = 0;
  private isDualWield = false;

  // Callbacks for clean click-vs-drag attack & guard
  onQuickAttack?: () => void;
  onGuardChange?: (guarding: boolean) => void;
  onCameraModeChange?: (mode: CameraMode) => void;

  private readonly keys = new Set<string>();
  private readonly moveDir = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private smoothCamDist = 4.6;
  private inputEnabled = false;

  // Pointer drag vs click state
  private pointerDownBtn: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private movedDist = 0;
  private holdingAttack = false;
  private holdAttackTime = 0;

  constructor(
    scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    config: AvatarConfig,
    mainWeapon: WeaponDef,
    offhandWeapon: WeaponDef | null,
    artifacts: ArtifactDef[],
    private readonly canvas: HTMLCanvasElement,
    mainUpgrade = 0,
    offUpgrade = 0
  ) {
    this.isDualWield =
      (Boolean(offhandWeapon) && offhandWeapon!.category !== 'shield') ||
      mainWeapon.category === 'twin_daggers';
    this.joints = createAvatarRig(config, mainWeapon, offhandWeapon, artifacts, mainUpgrade, offUpgrade);
    this.joints.root.position.copy(this.pos);
    this.joints.root.rotation.y = this.yaw;
    scene.add(this.joints.root);

    // Setup First-Person Viewmodel attached to camera
    this.fppMainSlot.position.set(0.36, -0.34, -0.62);
    this.fppOffSlot.position.set(-0.38, -0.36, -0.58);
    this.fppGroup.add(this.fppMainSlot, this.fppOffSlot);
    this.fppGroup.visible = false;
    this.camera.add(this.fppGroup);
    if (!scene.children.includes(this.camera)) {
      scene.add(this.camera);
    }
    this.rebuildFppViewmodel(mainWeapon, offhandWeapon, mainUpgrade, offUpgrade);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  getForwardXZ(): { x: number; z: number } {
    return { x: Math.sin(this.lookYaw), z: Math.cos(this.lookYaw) };
  }

  setCameraMode(mode: CameraMode): void {
    if (this.camMode === mode) return;
    this.camMode = mode;
    if (mode === 'fpp') {
      this.joints.root.visible = false;
      this.fppGroup.visible = true;
      this.lookPitch = clamp(this.lookPitch, -0.85, 0.85);
    } else {
      this.joints.root.visible = true;
      this.fppGroup.visible = false;
      if (this.camDistance < 2.4) this.camDistance = 4.2;
      this.lookPitch = clamp(this.lookPitch, -0.95, 0.42);
    }
    this.onCameraModeChange?.(mode);
  }

  toggleCameraMode(): CameraMode {
    const next: CameraMode = this.camMode === 'tpp' ? 'fpp' : 'tpp';
    this.setCameraMode(next);
    return next;
  }

  triggerFppSwing(isSkill = false): void {
    this.fppSwingMax = isSkill ? 0.34 : 0.24;
    this.fppSwingTimer = this.fppSwingMax;
    this.fppSwingDir = -this.fppSwingDir;
    this.shakeIntensity = Math.max(this.shakeIntensity, isSkill ? 0.12 : 0.045);
  }

  addShake(amount: number): void {
    this.shakeIntensity = Math.min(0.32, Math.max(this.shakeIntensity, amount));
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.guarding = false;
      this.holdingAttack = false;
      this.pointerDownBtn = null;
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
    this.dodgeTimer = 0.32;
    if (this.moveDir.lengthSq() > 0.01) {
      this.dodgeDir.copy(this.moveDir).normalize();
    } else {
      this.dodgeDir.set(Math.sin(this.lookYaw), 0, Math.cos(this.lookYaw));
    }
    this.animator.triggerAction('dodge', 0.32);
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
    artifacts: ArtifactDef[],
    mainUpgrade = 0,
    offUpgrade = 0
  ): void {
    this.isDualWield =
      (Boolean(offhandWeapon) && offhandWeapon!.category !== 'shield') ||
      mainWeapon.category === 'twin_daggers';
    this.joints.rebuild(config, mainWeapon, offhandWeapon, artifacts, mainUpgrade, offUpgrade);
    this.rebuildFppViewmodel(mainWeapon, offhandWeapon, mainUpgrade, offUpgrade);
  }

  private rebuildFppViewmodel(
    mainWeapon: WeaponDef,
    offhandWeapon: WeaponDef | null,
    mainUpgrade = 0,
    offUpgrade = 0
  ): void {
    while (this.fppMainSlot.children.length > 0) {
      const c = this.fppMainSlot.children[0];
      this.fppMainSlot.remove(c);
      disposeObjectTree(c);
    }
    while (this.fppOffSlot.children.length > 0) {
      const c = this.fppOffSlot.children[0];
      this.fppOffSlot.remove(c);
      disposeObjectTree(c);
    }

    const mwMesh = buildWeaponMesh(mainWeapon, mainUpgrade);
    mwMesh.scale.setScalar(0.62);
    mwMesh.rotation.set(-0.35, 0.25, 0.15);
    this.fppMainSlot.add(mwMesh);

    if (offhandWeapon) {
      const owMesh = buildWeaponMesh(offhandWeapon, offUpgrade);
      owMesh.scale.setScalar(0.56);
      if (offhandWeapon.category === 'shield') {
        owMesh.rotation.set(0, 0.35, 0);
        owMesh.position.set(0.05, 0.08, 0.08);
      } else {
        owMesh.rotation.set(-0.35, -0.25, -0.15);
      }
      this.fppOffSlot.add(owMesh);
    } else if (mainWeapon.category === 'twin_daggers') {
      const offDagger = buildWeaponMesh(mainWeapon, mainUpgrade);
      offDagger.scale.setScalar(0.6);
      offDagger.rotation.set(-0.35, -0.25, -0.15);
      this.fppOffSlot.add(offDagger);
    }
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
      this.joints.root.visible = true;
      this.fppGroup.visible = false;
      this.animator.update(this.joints, dt, 'dead', 0);
      this.updateCamera(dt, camera, false);
      return;
    }

    // Smooth hold-to-attack continuous combo
    if (this.inputEnabled && this.holdingAttack) {
      this.holdAttackTime += dt;
      if (this.holdAttackTime >= 0.22) {
        this.onQuickAttack?.();
      }
    }

    // Arrow keys smoothly rotate camera 360° for laptop/trackpad comfort
    if (this.inputEnabled) {
      const turnRate = 2.25;
      if (this.keys.has('ArrowLeft')) this.lookYaw += turnRate * dt;
      if (this.keys.has('ArrowRight')) this.lookYaw -= turnRate * dt;
      if (this.keys.has('ArrowUp')) {
        this.lookPitch = clamp(this.lookPitch + 1.45 * dt, -0.9, this.camMode === 'fpp' ? 0.85 : 0.42);
      }
      if (this.keys.has('ArrowDown')) {
        this.lookPitch = clamp(this.lookPitch - 1.45 * dt, -0.9, this.camMode === 'fpp' ? 0.85 : 0.42);
      }
    }

    // Camera-aligned WASD movement (forward = avatar eye direction!)
    let inputForward = 0;
    let inputRight = 0;
    if (this.inputEnabled) {
      if (this.keys.has('KeyW')) inputForward += 1;
      if (this.keys.has('KeyS')) inputForward -= 1;
      if (this.keys.has('KeyD')) inputRight += 1;
      if (this.keys.has('KeyA')) inputRight -= 1;
    }

    const fwdX = Math.sin(this.lookYaw);
    const fwdZ = Math.cos(this.lookYaw);
    const rightX = -Math.cos(this.lookYaw);
    const rightZ = Math.sin(this.lookYaw);

    this.moveDir.set(fwdX * inputForward + rightX * inputRight, 0, fwdZ * inputForward + rightZ * inputRight);
    const hasInput = this.moveDir.lengthSq() > 0.001;
    if (hasInput) this.moveDir.normalize();

    this.sprinting =
      this.inputEnabled &&
      hasInput &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      !this.guarding &&
      this.dodgeTimer <= 0;

    // Horizontal motion + Avatar facing matches eye direction cleanly
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const dodgeSpeed = 15.0 * moveSpeedMultiplier;
      this.pos.x += this.dodgeDir.x * dodgeSpeed * dt;
      this.pos.z += this.dodgeDir.z * dodgeSpeed * dt;
      this.yaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    } else if (hasInput) {
      const baseSpeed = this.swimming ? 5.8 * swimSpeedMultiplier : this.sprinting ? 11.0 : 7.4;
      const speed = baseSpeed * (this.guarding ? 0.58 : 1.0) * moveSpeedMultiplier;
      this.pos.x += this.moveDir.x * speed * dt;
      this.pos.z += this.moveDir.z * speed * dt;

      // In FPP or while strafing/moving forward, avatar aligns with eye direction (lookYaw)
      const targetYaw =
        this.camMode === 'fpp' || this.pointerLocked || this.guarding || inputForward >= 0
          ? this.lookYaw
          : Math.atan2(this.moveDir.x, this.moveDir.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 16);
    } else {
      // Gently turn avatar toward current view direction so eyes match camera!
      let diff = this.lookYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 10);
    }

    // Clamp to playable world bounds
    this.pos.x = clamp(this.pos.x, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
    this.pos.z = clamp(this.pos.z, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);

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
    this.joints.root.visible = this.camMode === 'tpp';
    this.fppGroup.visible = this.camMode === 'fpp';

    let loco: AnimState = 'idle';
    if (this.swimming) loco = 'swim';
    else if (!this.grounded) loco = 'jump';
    else if (this.guarding) loco = 'guard';
    else if (hasInput) loco = this.sprinting ? 'sprint' : 'run';

    if (this.camMode === 'tpp') {
      this.animator.update(
        this.joints,
        dt,
        loco,
        hasInput ? (this.sprinting ? 1 : 0.65) : 0,
        this.isDualWield
      );
    } else {
      this.updateFppViewmodel(dt, hasInput);
    }

    this.updateCamera(dt, camera, hasInput);
  }

  private updateFppViewmodel(dt: number, moving: boolean): void {
    if (moving && this.grounded) {
      this.bobPhase += dt * (this.sprinting ? 13 : 9);
    } else {
      this.bobPhase += dt * 1.8;
    }
    const bobX = Math.cos(this.bobPhase) * (moving ? 0.025 : 0.004);
    const bobY = Math.abs(Math.sin(this.bobPhase)) * (moving ? 0.028 : 0.005);

    if (this.fppSwingTimer > 0) {
      this.fppSwingTimer = Math.max(0, this.fppSwingTimer - dt);
      const p = 1 - this.fppSwingTimer / Math.max(0.05, this.fppSwingMax);
      const swing = Math.sin(p * Math.PI);
      this.fppMainSlot.position.set(
        0.36 - swing * 0.32 * this.fppSwingDir,
        -0.34 + swing * 0.14,
        -0.62 - swing * 0.22
      );
      this.fppMainSlot.rotation.set(
        -swing * 1.2,
        swing * 0.8 * this.fppSwingDir,
        swing * 0.65 * this.fppSwingDir
      );
      if (this.isDualWield) {
        this.fppOffSlot.position.set(
          -0.38 + swing * 0.3 * this.fppSwingDir,
          -0.36 + swing * 0.12,
          -0.58 - swing * 0.2
        );
        this.fppOffSlot.rotation.set(
          -swing * 1.05,
          -swing * 0.7 * this.fppSwingDir,
          -swing * 0.55 * this.fppSwingDir
        );
      } else {
        this.fppOffSlot.position.set(-0.38 - bobX, -0.36 + bobY, -0.58);
        this.fppOffSlot.rotation.set(0, 0, 0);
      }
    } else if (this.guarding) {
      this.fppMainSlot.position.set(0.16, -0.22, -0.52);
      this.fppMainSlot.rotation.set(0.25, 0.75, 0.85);
      this.fppOffSlot.position.set(-0.18, -0.2, -0.48);
      this.fppOffSlot.rotation.set(0.12, -0.35, -0.35);
    } else {
      this.fppMainSlot.position.set(0.36 + bobX, -0.34 + bobY, -0.62);
      this.fppMainSlot.rotation.set(0, 0, 0);
      this.fppOffSlot.position.set(-0.38 - bobX, -0.36 + bobY, -0.58);
      this.fppOffSlot.rotation.set(0, 0, 0);
    }
  }

  private updateCamera(dt: number, camera: THREE.PerspectiveCamera, _moving: boolean): void {
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 0.85);
    }
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;

    const eyeY = this.pos.y + (this.swimming ? 1.1 : 1.66);
    const cosP = Math.cos(this.lookPitch);
    const sinP = Math.sin(this.lookPitch);
    const dirX = Math.sin(this.lookYaw) * cosP;
    const dirY = sinP;
    const dirZ = Math.cos(this.lookYaw) * cosP;

    if (this.camMode === 'fpp') {
      camera.position.set(this.pos.x + sx * 0.3, eyeY + sy * 0.3, this.pos.z);
      this.lookTarget.set(
        this.pos.x + dirX * 20,
        eyeY + dirY * 20,
        this.pos.z + dirZ * 20
      );
      camera.lookAt(this.lookTarget);
      return;
    }

    // TPP Over-The-Shoulder: Camera positioned BEHIND avatar looking in avatar's exact eye direction!
    const inside = getInsideInterior(this.pos.x, this.pos.z);
    const targetDist = inside ? Math.min(this.camDistance, 2.75) : this.camDistance;
    this.smoothCamDist += (targetDist - this.smoothCamDist) * (1 - Math.exp(-12 * dt));

    const rightX = -Math.cos(this.lookYaw);
    const rightZ = Math.sin(this.lookYaw);
    const shoulderOffset = 0.42;

    const anchorX = this.pos.x + rightX * shoulderOffset;
    const anchorY = eyeY - 0.06;
    const anchorZ = this.pos.z + rightZ * shoulderOffset;

    const camX = anchorX - dirX * this.smoothCamDist + sx;
    let camY = anchorY - dirY * this.smoothCamDist + sy;
    const camZ = anchorZ - dirZ * this.smoothCamDist;

    const terrainUnderCam = getTerrainHeight(camX, camZ);
    if (!inside && camY < terrainUnderCam + 0.55) {
      camY = terrainUnderCam + 0.55;
    }
    if (inside && camY > inside.ceilingY - 0.55) {
      camY = inside.ceilingY - 0.55;
    }

    camera.position.set(camX, camY, camZ);
    // Look forward ahead along avatar's eye direction!
    this.lookTarget.set(
      anchorX + dirX * 14,
      anchorY + dirY * 14,
      anchorZ + dirZ * 14
    );
    camera.lookAt(this.lookTarget);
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
    this.pointerDownBtn = e.button;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.movedDist = 0;

    if (this.pointerLocked) {
      if (e.button === 0) {
        this.holdingAttack = true;
        this.holdAttackTime = 0;
        this.onQuickAttack?.();
      } else if (e.button === 2) {
        this.onGuardChange?.(true);
      }
      return;
    }

    // Even without pointer-lock: LMB starts potential hold-attack (canceled if dragged to look!),
    // RMB starts guard OR right-drag look!
    if (e.button === 0) {
      this.holdingAttack = true;
      this.holdAttackTime = 0;
    } else if (e.button === 2) {
      this.onGuardChange?.(true);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.inputEnabled) return;
    const minPitch = this.camMode === 'fpp' ? -0.95 : -0.85;
    const maxPitch = this.camMode === 'fpp' ? 0.88 : 0.42;

    if (this.pointerLocked) {
      this.lookYaw -= e.movementX * 0.0028;
      this.lookPitch = clamp(this.lookPitch - e.movementY * 0.0025, minPitch, maxPitch);
      return;
    }

    if (this.pointerDownBtn !== null) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.movedDist += Math.hypot(dx, dy);

      if (this.movedDist > 5) {
        // User is dragging to look around 360°! Cancel attack/guard so looking around stays fluid
        this.holdingAttack = false;
        if (this.pointerDownBtn === 2 && this.guarding) {
          this.onGuardChange?.(false);
        }
        this.lookYaw -= dx * 0.0052;
        this.lookPitch = clamp(this.lookPitch - dy * 0.0046, minPitch, maxPitch);
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.button === 0) {
      // Short click without drag -> immediate crisp Light Attack!
      if (this.inputEnabled && !this.pointerLocked && this.pointerDownBtn === 0 && this.movedDist <= 5) {
        this.onQuickAttack?.();
      }
      this.holdingAttack = false;
    } else if (e.button === 2) {
      this.onGuardChange?.(false);
    }
    if (this.pointerDownBtn === e.button) {
      this.pointerDownBtn = null;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.inputEnabled) return;
    if (this.camMode === 'fpp') {
      if (e.deltaY > 0) {
        this.camDistance = 2.4;
        this.setCameraMode('tpp');
      }
      return;
    }
    this.camDistance = clamp(this.camDistance + e.deltaY * 0.0055, 1.4, 9.5);
    if (this.camDistance <= 1.65) {
      this.setCameraMode('fpp');
    }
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
    this.camera.remove(this.fppGroup);
    this.joints.dispose();
  }
}
