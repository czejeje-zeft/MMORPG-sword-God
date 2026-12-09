import { AvatarJoints } from './AvatarRig';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'swim'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'skill'
  | 'guard'
  | 'dodge'
  | 'dead';

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export class AvatarAnimator {
  private time = 0;
  private attackTimer = 0;
  private slashTimer = 0;
  private state: AnimState = 'idle';

  triggerAction(state: AnimState, duration = 0.38): void {
    this.state = state;
    this.attackTimer = duration;
    if (state === 'attack1' || state === 'attack2' || state === 'attack3' || state === 'skill') {
      this.slashTimer = Math.min(0.28, duration);
    }
  }

  getState(): AnimState {
    return this.state;
  }

  update(
    joints: AvatarJoints,
    dt: number,
    locomotion: AnimState,
    moveSpeedRatio = 0,
    isDualWield = false
  ): void {
    this.time += dt;
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      if (this.attackTimer <= 0) {
        this.state = locomotion;
      }
    } else if (this.state !== 'dead') {
      this.state = locomotion;
    }

    // Slash arc fade
    const slashMat = joints.slashArc.material as { opacity: number };
    if (this.slashTimer > 0) {
      this.slashTimer -= dt;
      slashMat.opacity = Math.max(0, (this.slashTimer / 0.25) * 0.85);
      joints.slashArc.rotation.y += dt * 14;
    } else {
      slashMat.opacity = 0;
    }

    // Orbit artifact crystals gently
    joints.artifactOrbit.rotation.y += dt * 1.8;

    let bodyRotX = 0;
    let bodyY = 0;
    let torsoRotX = 0;
    let torsoRotY = 0;
    let rArmX = -0.15;
    let rArmZ = 0.08;
    let lArmX = 0.1;
    let lArmZ = -0.08;
    let lLegX = 0;
    let rLegX = 0;
    let capeX = 0.14;

    if (this.state === 'idle') {
      bodyY = Math.sin(this.time * 2.2) * 0.025;
      rArmX = -0.18 + Math.sin(this.time * 2.2) * 0.04;
      lArmX = 0.08 - Math.sin(this.time * 2.2) * 0.04;
      capeX = 0.12 + Math.sin(this.time * 2.0) * 0.04;
    } else if (this.state === 'walk' || this.state === 'run' || this.state === 'sprint') {
      const freq = this.state === 'sprint' ? 12.5 : this.state === 'run' ? 9.5 : 6.5;
      const amp = this.state === 'sprint' ? 0.85 : this.state === 'run' ? 0.65 : 0.42;
      const s = Math.sin(this.time * freq);
      lLegX = s * amp;
      rLegX = -s * amp;
      rArmX = -s * amp * 0.65 - 0.18;
      lArmX = s * amp * 0.65;
      bodyY = Math.abs(s) * 0.055;
      torsoRotX = 0.12 + moveSpeedRatio * 0.14;
      capeX = 0.38 + moveSpeedRatio * 0.42 + Math.sin(this.time * freq) * 0.08;
    } else if (this.state === 'jump') {
      rArmX = -0.7;
      lArmX = -0.45;
      lLegX = 0.35;
      rLegX = -0.25;
      capeX = 0.6;
    } else if (this.state === 'swim') {
      bodyRotX = 1.15;
      bodyY = 0.45 + Math.sin(this.time * 4.2) * 0.07;
      const stroke = Math.sin(this.time * 6.0);
      rArmX = -1.6 + stroke * 0.85;
      lArmX = -1.6 - stroke * 0.85;
      lLegX = stroke * 0.45;
      rLegX = -stroke * 0.45;
      capeX = 0.15;
    } else if (this.state === 'guard') {
      torsoRotY = -0.35;
      lArmX = -1.15;
      lArmZ = 0.55;
      rArmX = -0.75;
      rArmZ = -0.25;
    } else if (this.state === 'dodge') {
      bodyRotX = 0.65;
      torsoRotX = 0.5;
      bodyY = 0.25;
      capeX = 0.9;
    } else if (this.state === 'attack1' || this.state === 'attack2' || this.state === 'attack3' || this.state === 'skill') {
      const p = 1 - Math.max(0, this.attackTimer) / 0.38;
      if (this.state === 'attack1') {
        torsoRotY = -0.55 + p * 1.25;
        rArmX = -1.9 + p * 2.1;
        rArmZ = 0.4 - p * 0.7;
        if (isDualWield) {
          lArmX = -0.9 + p * 1.1;
          lArmZ = -0.45;
        }
      } else if (this.state === 'attack2') {
        torsoRotY = 0.65 - p * 1.3;
        if (isDualWield) {
          lArmX = -1.95 + p * 2.15;
          lArmZ = -0.45 + p * 0.8;
          rArmX = -0.6;
        } else {
          rArmX = -1.4 + p * 1.6;
          rArmZ = -0.6 + p * 1.1;
        }
      } else if (this.state === 'attack3') {
        torsoRotX = 0.35;
        rArmX = -2.4 + p * 2.7;
        lArmX = isDualWield ? -2.3 + p * 2.6 : -1.1 + p * 1.4;
      } else {
        // Skill burst
        torsoRotY = Math.sin(p * Math.PI * 2) * 0.85;
        rArmX = -2.1 + p * 2.4;
        lArmX = isDualWield ? -2.1 + p * 2.4 : -1.7 + p * 2.0;
        capeX = 0.75;
      }
      lLegX = -0.28;
      rLegX = 0.32;
    } else if (this.state === 'dead') {
      bodyRotX = -1.48;
      bodyY = 0.22;
    }

    const rate = 18;
    joints.bodyPivot.rotation.x = damp(joints.bodyPivot.rotation.x, bodyRotX, rate, dt);
    joints.bodyPivot.position.y = damp(joints.bodyPivot.position.y, bodyY, rate, dt);
    joints.torso.rotation.x = damp(joints.torso.rotation.x, torsoRotX, rate, dt);
    joints.torso.rotation.y = damp(joints.torso.rotation.y, torsoRotY, rate, dt);
    joints.rightArm.rotation.x = damp(joints.rightArm.rotation.x, rArmX, rate, dt);
    joints.rightArm.rotation.z = damp(joints.rightArm.rotation.z, rArmZ, rate, dt);
    joints.leftArm.rotation.x = damp(joints.leftArm.rotation.x, lArmX, rate, dt);
    joints.leftArm.rotation.z = damp(joints.leftArm.rotation.z, lArmZ, rate, dt);
    joints.leftLeg.rotation.x = damp(joints.leftLeg.rotation.x, lLegX, rate, dt);
    joints.rightLeg.rotation.x = damp(joints.rightLeg.rotation.x, rLegX, rate, dt);
    if (joints.cape) {
      joints.cape.rotation.x = damp(joints.cape.rotation.x, capeX, rate, dt);
    }
  }
}
