import * as THREE from 'three';
import { SwordSkillDef, getSkillsForWeapon } from '../data/weapons';
import { InventorySystem } from './InventorySystem';
import { LootAndVfxManager } from '../entities/LootDrop';
import { MonsterInstance, MonsterManager } from '../entities/MonsterEntity';
import { PlayerController } from '../entities/PlayerController';
import { getWalkableHeight, isSafeZone } from '../world/terrainMath';

export interface FloatingDamage {
  text: string;
  color: string;
  worldPos: THREE.Vector3;
  life: number;
  el: HTMLDivElement;
}

interface EnergyWaveProjectile {
  mesh: THREE.Mesh;
  dir: THREE.Vector3;
  speed: number;
  life: number;
  dmgMult: number;
  hitIds: Set<string>;
}

interface ExpandingShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

export class CombatSystem {
  hp: number;
  sp: number;
  stamina: number;
  soulGauge = 35; // 0..100 for SAO Ultimate Burst [X / 4]!

  lockedTarget: MonsterInstance | null = null;
  lastDamagedTarget: MonsterInstance | null = null;
  skillCooldowns = [0, 0, 0, 0, 0, 0, 0]; // 6 Active Skills + 1 Ultimate

  // Active Tactical Buff Timers
  overdriveTimer = 0; // +40% ATK & +25% Speed
  barrierDomeTimer = 0; // -50% Incoming DMG

  private comboStep = 0;
  private comboResetTimer = 0;
  private attackCooldown = 0;
  private hitCounter = 0;
  private switchBonusTimer = 0;

  private guardStartTime = -999;
  private aegisShieldReady = true;
  private aegisShieldTimer = 0;
  private phoenixCooldown = 0;

  isDead = false;
  respawnTimer = 0;

  readonly lockReticle: THREE.Mesh;
  private readonly barrierDomeMesh: THREE.Mesh;
  private readonly floatingDmgs: FloatingDamage[] = [];
  private readonly projectiles: EnergyWaveProjectile[] = [];
  private readonly shockRings: ExpandingShockRing[] = [];
  private readonly waveGeo = new THREE.TorusGeometry(0.9, 0.12, 6, 16, Math.PI);
  private readonly shockGeo = new THREE.RingGeometry(0.6, 1.0, 28);

  constructor(
    private readonly scene: THREE.Scene,
    private readonly uiLayer: HTMLElement,
    private readonly inventory: InventorySystem,
    private readonly loot: LootAndVfxManager,
    private readonly onLog: (msg: string, color?: string) => void,
    private readonly onKill: (mob: MonsterInstance, isLastAttackBoss: boolean) => void,
    private readonly onSfx?: (sfx: 'slash' | 'skill' | 'parry' | 'levelup') => void,
    private readonly onSwitchTrigger?: () => void
  ) {
    const stats = this.inventory.computeStats();
    this.hp = stats.maxHp;
    this.sp = stats.maxSp;
    this.stamina = stats.maxStamina;

    this.shockGeo.rotateX(-Math.PI / 2);

    const retGeo = new THREE.RingGeometry(0.85, 1.15, 24);
    retGeo.rotateX(-Math.PI / 2);
    const retMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.lockReticle = new THREE.Mesh(retGeo, retMat);
    this.lockReticle.visible = false;
    this.scene.add(this.lockReticle);

    // Translucent Sacred Aegis Barrier Dome visual around player
    const domeGeo = new THREE.SphereGeometry(1.35, 16, 12);
    const domeMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.2,
      wireframe: true,
    });
    this.barrierDomeMesh = new THREE.Mesh(domeGeo, domeMat);
    this.barrierDomeMesh.visible = false;
    this.scene.add(this.barrierDomeMesh);
  }

  getOverdriveSpeedBonus(): number {
    return this.overdriveTimer > 0 ? 1.25 : 1.0;
  }

  activateSwitchBuff(): void {
    this.switchBonusTimer = 6.0;
  }

  setGuarding(guarding: boolean, player: PlayerController): void {
    if (guarding && !player.guarding) {
      this.guardStartTime = performance.now() / 1000;
    }
    player.guarding = guarding;
  }

  fullRestore(): void {
    const stats = this.inventory.computeStats();
    this.hp = stats.maxHp;
    this.sp = stats.maxSp;
    this.stamina = stats.maxStamina;
    this.isDead = false;
  }

  getActiveSkills(): SwordSkillDef[] {
    const stats = this.inventory.computeStats();
    const mainDef = this.inventory.getMainWeaponDef();
    return getSkillsForWeapon(mainDef.category, stats.isDualWield);
  }

  cycleLockTarget(player: PlayerController, monsters: MonsterManager): void {
    const candidates = monsters
      .getActiveMonsters()
      .filter((m) => m.state !== 'dead' && m.pos.distanceTo(player.pos) < 34)
      .sort((a, b) => a.pos.distanceToSquared(player.pos) - b.pos.distanceToSquared(player.pos));

    if (candidates.length === 0) {
      this.lockedTarget = null;
      return;
    }
    if (!this.lockedTarget) {
      this.lockedTarget = candidates[0];
    } else {
      const idx = candidates.indexOf(this.lockedTarget);
      this.lockedTarget = candidates[(idx + 1) % candidates.length];
    }
  }

  performLightAttack(player: PlayerController, monsters: MonsterManager): void {
    if (this.isDead || this.attackCooldown > 0 || player.swimming) return;
    if (isSafeZone(player.pos.x, player.pos.z)) {
      player.animator.triggerAction('attack1', 0.3);
      player.triggerFppSwing(false);
      this.onSfx?.('slash');
      this.attackCooldown = 0.34;
      return;
    }

    const stats = this.inventory.computeStats();
    const mainDef = this.inventory.getMainWeaponDef();
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.3;
    this.attackCooldown = 0.34 / stats.attackSpeed;

    const animName = this.comboStep === 1 ? 'attack1' : this.comboStep === 2 ? 'attack2' : 'attack3';
    player.animator.triggerAction(animName, 0.32);
    player.triggerFppSwing(false);
    this.onSfx?.('slash');

    // Natural eye-direction aim + light auto-assist toward nearby enemy in front
    this.alignTowardEyeOrTarget(player, monsters, mainDef.reach + 2.2);

    const mult = this.comboStep === 3 ? 1.45 : 1.05;
    const hitCount = this.applyMeleeConeHit(player, monsters, mainDef.reach + 1.0, 145, mult, 1);
    if (hitCount > 0) {
      this.sp = Math.min(stats.maxSp, this.sp + 11);
      this.soulGauge = Math.min(100, this.soulGauge + 9);
    }
  }

  performSwordSkill(slotIndex: number, player: PlayerController, monsters: MonsterManager): boolean {
    if (this.isDead || player.swimming) return false;
    const skills = this.getActiveSkills();
    const skill = skills[slotIndex];
    if (!skill) return false;

    if (this.skillCooldowns[slotIndex] > 0) {
      return false;
    }

    if (skill.kind === 'ultimate') {
      if (this.soulGauge < 100) {
        this.onLog(`Soul Gauge ${Math.floor(this.soulGauge)}% — Charge to 100% via combos & parries!`, '#fbbf24');
        return false;
      }
    } else if (this.sp < skill.spCost) {
      this.onLog(`Need ${skill.spCost} SP for ${skill.name}.`, '#f87171');
      return false;
    }

    // Defensive heal & buff skills work even inside Safe Zone!
    const isCombatOnly = skill.kind !== 'heal_barrier' && skill.kind !== 'overdrive_switch';
    if (isCombatOnly && isSafeZone(player.pos.x, player.pos.z)) {
      this.onLog('Safe Zone: Combat skills activate outside Sword Haven.', '#94a3b8');
      return false;
    }

    const stats = this.inventory.computeStats();
    if (skill.kind === 'ultimate') {
      this.soulGauge = 0;
    } else {
      this.sp -= skill.spCost;
    }
    this.skillCooldowns[slotIndex] = skill.cooldown * (1 - stats.cooldownReduction);

    (player.joints.slashArc.material as THREE.MeshBasicMaterial).color.set(skill.trailColor);
    player.animator.triggerAction('skill', 0.45);
    player.triggerFppSwing(true);
    this.onSfx?.('skill');

    const switchBoost = this.switchBonusTimer > 0 ? 1.35 : 1.0;
    const overdriveBoost = this.overdriveTimer > 0 ? 1.4 : 1.0;
    const totalMult = skill.damageMultiplier * (1 + stats.skillDmgBonus) * switchBoost * overdriveBoost;
    if (this.switchBonusTimer > 0 && isCombatOnly) this.switchBonusTimer = 0;

    // 1. Sacred Healing & Aegis Barrier Aura
    if (skill.kind === 'heal_barrier') {
      const healAmt = Math.round(stats.maxHp * 0.35);
      this.hp = Math.min(stats.maxHp, this.hp + healAmt);
      this.barrierDomeTimer = 6.5;
      this.spawnShockRing(player.pos.x, player.pos.y, player.pos.z, '#34d399', 4.2, 0.55);
      this.spawnFloatingText(`+${healAmt} HP · AEGIS!`, '#34d399', player.pos.x, player.pos.y + 2.2, player.pos.z);
      this.onLog(`${skill.name}: +${healAmt} HP & 6.5s Aegis Barrier!`, '#34d399');
      return true;
    }

    // 2. Crimson Overdrive + Party Switch!
    if (skill.kind === 'overdrive_switch') {
      this.overdriveTimer = 8.0;
      this.spawnShockRing(player.pos.x, player.pos.y, player.pos.z, '#f43f5e', 5.0, 0.5);
      this.spawnFloatingText('OVERDRIVE +40% ATK!', '#f43f5e', player.pos.x, player.pos.y + 2.3, player.pos.z);
      this.onSwitchTrigger?.();
      this.onLog(`${skill.name} activated! +40% ATK & +25% Speed for 8s!`, '#f43f5e');
      return true;
    }

    // 3. Ranged Energy Sword Wave Projectile (flies in exact eye direction!)
    if (skill.kind === 'projectile') {
      player.yaw = player.lookYaw;
      const fwd = player.getForwardXZ();
      this.spawnEnergyWave(player.pos.x, player.pos.y + 1.2, player.pos.z, fwd.x, fwd.z, skill.trailColor, totalMult);
      this.soulGauge = Math.min(100, this.soulGauge + 8);
      return true;
    }

    // 4. Shadow Blink Strike (teleports instantly behind/near nearest target in eye cone!)
    if (skill.kind === 'blink_strike') {
      const target = this.findBestForwardTarget(player, monsters, 12.0);
      if (target) {
        const dx = target.pos.x - player.pos.x;
        const dz = target.pos.z - player.pos.z;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        const destX = target.pos.x - (dx / d) * 1.7;
        const destZ = target.pos.z - (dz / d) * 1.7;
        player.pos.set(destX, getWalkableHeight(destX, destZ), destZ);
        player.yaw = Math.atan2(target.pos.x - destX, target.pos.z - destZ);
        player.lookYaw = player.yaw;
      } else {
        const fwd = player.getForwardXZ();
        const destX = player.pos.x + fwd.x * 6.5;
        const destZ = player.pos.z + fwd.z * 6.5;
        player.pos.set(destX, getWalkableHeight(destX, destZ), destZ);
        player.yaw = player.lookYaw;
      }
      player.dodgeTimer = 0.4; // Brief i-frame blink
      this.spawnShockRing(player.pos.x, player.pos.y, player.pos.z, skill.trailColor, 3.8, 0.4);
      const hits = this.applyMeleeConeHit(player, monsters, 4.4, 220, totalMult, skill.hits);
      if (hits > 0) this.soulGauge = Math.min(100, this.soulGauge + 14);
      return true;
    }

    // 5. 360° AoE Shockwave or SAO Ultimate Burst!
    if (skill.kind === 'aoe_ring' || skill.kind === 'ultimate') {
      this.alignTowardEyeOrTarget(player, monsters, skill.range + 2.0);
      const fwd = player.getForwardXZ();
      if (skill.lungeDist > 0) {
        player.pos.x += fwd.x * Math.min(skill.lungeDist, 2.5);
        player.pos.z += fwd.z * Math.min(skill.lungeDist, 2.5);
      }
      this.spawnShockRing(
        player.pos.x,
        player.pos.y,
        player.pos.z,
        skill.trailColor,
        skill.range,
        skill.kind === 'ultimate' ? 0.75 : 0.48
      );
      if (skill.kind === 'ultimate') {
        this.spawnShockRing(player.pos.x, player.pos.y + 0.5, player.pos.z, '#38bdf8', skill.range * 1.15, 0.9);
        player.addShake(0.26);
        this.onLog(`SAO ULTIMATE: ${skill.name.toUpperCase()}!!`, '#fbbf24');
      }
      const hits = this.applyMeleeConeHit(player, monsters, skill.range, 360, totalMult, skill.hits);
      if (hits > 0 && skill.kind !== 'ultimate') this.soulGauge = Math.min(100, this.soulGauge + 12);
      return true;
    }

    // 6. Standard Fast Lunge Skill (Q)
    this.alignTowardEyeOrTarget(player, monsters, skill.range + 2.2);
    player.pos.x += Math.sin(player.yaw) * Math.min(skill.lungeDist, 2.8);
    player.pos.z += Math.cos(player.yaw) * Math.min(skill.lungeDist, 2.8);
    const hits = this.applyMeleeConeHit(player, monsters, skill.range, skill.arcDeg, totalMult, skill.hits);
    if (hits > 0) this.soulGauge = Math.min(100, this.soulGauge + 10);
    return true;
  }

  private spawnEnergyWave(x: number, y: number, z: number, dx: number, dz: number, color: string, dmgMult: number): void {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(this.waveGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.rotation.x = Math.PI / 2;
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      dir: new THREE.Vector3(dx, 0, dz).normalize(),
      speed: 24,
      life: 0.9,
      dmgMult,
      hitIds: new Set(),
    });
  }

  private spawnShockRing(x: number, y: number, z: number, color: string, maxRadius: number, maxLife: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockGeo, mat);
    mesh.position.set(x, y + 0.14, z);
    this.scene.add(mesh);
    this.shockRings.push({ mesh, life: maxLife, maxLife, maxRadius });
  }

  private findBestForwardTarget(player: PlayerController, monsters: MonsterManager, range: number): MonsterInstance | null {
    if (this.lockedTarget && this.lockedTarget.state !== 'dead' && this.lockedTarget.pos.distanceTo(player.pos) <= range) {
      return this.lockedTarget;
    }
    const fwd = player.getForwardXZ();
    let best: MonsterInstance | null = null;
    let bestScore = Infinity;
    for (const m of monsters.getActiveMonsters()) {
      if (m.state === 'dead') continue;
      const dx = m.pos.x - player.pos.x;
      const dz = m.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const dot = dist > 0.01 ? (dx / dist) * fwd.x + (dz / dist) * fwd.z : 1;
      if (dot < 0.25 && dist > 2.6) continue;
      const score = dist * (1.5 - dot * 0.5);
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  private alignTowardEyeOrTarget(player: PlayerController, monsters: MonsterManager, range: number): void {
    const target = this.findBestForwardTarget(player, monsters, range);
    if (target) {
      player.yaw = Math.atan2(target.pos.x - player.pos.x, target.pos.z - player.pos.z);
    } else {
      player.yaw = player.lookYaw;
    }
  }

  private applyDamageToMonster(m: MonsterInstance, dmgMult: number, hits: number): void {
    const stats = this.inventory.computeStats();
    const overdriveAtk = this.overdriveTimer > 0 ? 1.4 : 1.0;

    this.lastDamagedTarget = m;
    if (!this.lockedTarget || this.lockedTarget.state === 'dead') {
      this.lockedTarget = m;
    }
    if (m.state === 'idle') m.state = 'chase';

    let totalDmg = 0;
    let anyCrit = false;
    for (let h = 0; h < hits; h++) {
      const isCrit = Math.random() < stats.critChance;
      if (isCrit) anyCrit = true;
      const raw = (stats.atk * overdriveAtk * dmgMult) / Math.max(1, hits);
      const mit = Math.max(3, raw - m.def.def * 0.45);
      const staggerBonus = m.state === 'staggered' ? 1.5 : 1.0;
      totalDmg += Math.round(mit * (isCrit ? 1.65 : 1.0) * staggerBonus * (0.94 + Math.random() * 0.12));
    }

    this.hitCounter++;
    if (stats.hasThunderArc && this.hitCounter % 4 === 0) {
      const arcDmg = Math.round(stats.atk * 0.95);
      totalDmg += arcDmg;
      this.spawnFloatingText(`⚡ ${arcDmg}`, '#facc15', m.pos.x, m.pos.y + 2.5, m.pos.z);
    }
    if (stats.hasFrostChill) {
      m.chillTimer = 3.5;
    }

    m.hp = Math.max(0, m.hp - totalDmg);
    m.hitFlashTimer = 0.12;

    if (stats.lifesteal > 0) {
      const heal = Math.max(1, Math.round(totalDmg * stats.lifesteal));
      this.hp = Math.min(stats.maxHp, this.hp + heal);
    }

    this.spawnFloatingText(
      anyCrit ? `CRIT ${totalDmg}!` : `${totalDmg}`,
      anyCrit ? '#fbbf24' : '#ffffff',
      m.pos.x,
      m.pos.y + 1.8 * m.def.scale,
      m.pos.z
    );

    if (m.hp <= 0) {
      this.handleMonsterDeath(m, stats.dropLuckBonus, stats.xpBonus, stats.colBonus);
    }
  }

  dealAllyDamage(m: MonsterInstance, allyLevel: number): void {
    if (m.state === 'dead') return;
    const stats = this.inventory.computeStats();
    const dmg = Math.max(5, Math.round(10 + allyLevel * 3.5 - m.def.def * 0.35));
    m.hp = Math.max(0, m.hp - dmg);
    m.hitFlashTimer = 0.1;
    if (m.state === 'idle') m.state = 'chase';
    this.spawnFloatingText(`${dmg}`, '#7dd3fc', m.pos.x, m.pos.y + 1.6 * m.def.scale, m.pos.z);
    if (m.hp <= 0) {
      this.handleMonsterDeath(m, stats.dropLuckBonus, stats.xpBonus, stats.colBonus);
    }
  }

  private applyMeleeConeHit(
    player: PlayerController,
    monsters: MonsterManager,
    range: number,
    arcDeg: number,
    dmgMult: number,
    hits: number
  ): number {
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);
    const cosHalfArc = Math.cos(((arcDeg * 0.5) * Math.PI) / 180);

    let struck = 0;
    for (const m of monsters.getActiveMonsters()) {
      if (m.state === 'dead') continue;
      const dx = m.pos.x - player.pos.x;
      const dz = m.pos.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      const effectiveRange = range + m.def.scale * 0.65;
      if (dist > effectiveRange) continue;

      const dot = dist > 0.01 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
      if (arcDeg < 350 && dot < cosHalfArc && dist > 1.6) continue;

      struck++;
      this.applyDamageToMonster(m, dmgMult, hits);
    }
    return struck;
  }

  private handleMonsterDeath(m: MonsterInstance, dropLuck: number, xpBonus: number, colBonus: number): void {
    m.state = 'dead';
    m.respawnTimer = m.def.respawnTime;
    m.root.visible = false;
    (m.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;

    if (this.lockedTarget === m) this.lockedTarget = null;

    this.loot.spawnPolygonShatter(m.pos.x, m.pos.y, m.pos.z, m.def.glowColor, m.def.tier === 'boss' ? 30 : 14);
    this.soulGauge = Math.min(100, this.soulGauge + (m.def.tier === 'boss' ? 50 : 16));

    const xpGain = Math.round(m.def.xpReward * (1 + xpBonus));
    const colGain = Math.round(m.def.colReward * (1 + colBonus));
    const lvRes = this.inventory.grantXp(xpGain);
    this.inventory.monstersSlain++;

    this.loot.spawnLootDrop(m.pos.x, m.pos.z, 'col', 'col', colGain);

    for (const rule of m.def.drops) {
      const rollChance = Math.min(1, rule.chance * (1 + dropLuck));
      if (Math.random() <= rollChance) {
        this.loot.spawnLootDrop(m.pos.x, m.pos.z, rule.kind, rule.itemId, 1);
      }
    }

    if (lvRes.leveledUp) {
      const newStats = this.inventory.computeStats();
      this.hp = newStats.maxHp;
      this.sp = newStats.maxSp;
      this.onSfx?.('levelup');
      this.onLog(`LEVEL UP! Reached Level ${this.inventory.level}!`, '#fbbf24');
    }

    const isBoss = m.def.tier === 'boss';
    if (isBoss) {
      this.inventory.bossCleared = true;
      this.onLog(`FLOOR 1 CLEARED! Last Attack Bonus on ${m.def.name}!`, '#fbbf24');
    }
    this.onKill(m, isBoss);
  }

  handleMonsterStrike(m: MonsterInstance, player: PlayerController): void {
    if (this.isDead || isSafeZone(player.pos.x, player.pos.z)) return;
    const dist = m.pos.distanceTo(player.pos);
    if (dist > m.def.attackRange + 0.85) return;

    if (player.dodgeTimer > 0.05) {
      this.spawnFloatingText('DODGED', '#38bdf8', player.pos.x, player.pos.y + 2.0, player.pos.z);
      return;
    }

    const stats = this.inventory.computeStats();
    const nowSec = performance.now() / 1000;

    if (player.guarding && nowSec - this.guardStartTime <= 0.34) {
      m.state = 'staggered';
      m.stateTimer = 2.4;
      this.sp = Math.min(stats.maxSp, this.sp + 24);
      this.soulGauge = Math.min(100, this.soulGauge + 25);
      this.onSfx?.('parry');
      player.addShake(0.14);
      this.spawnFloatingText('PARRY!', '#fbbf24', player.pos.x, player.pos.y + 2.2, player.pos.z);
      this.onLog(`Timed Parry! ${m.def.name} staggered (+1.5x DMG & +25% Soul)!`, '#fbbf24');
      return;
    }

    if (stats.hasAegisShield && this.aegisShieldReady) {
      this.aegisShieldReady = false;
      this.aegisShieldTimer = 18.0;
      this.spawnFloatingText('AEGIS BLOCK', '#a855f7', player.pos.x, player.pos.y + 2.1, player.pos.z);
      return;
    }

    let dmg = Math.max(2, m.def.atk - stats.def * 0.55);
    if (this.barrierDomeTimer > 0) dmg *= 0.5;
    if (player.guarding) {
      const hasShield = this.inventory.getOffhandWeaponDef()?.category === 'shield';
      dmg = Math.max(1, Math.round(dmg * (hasShield ? 0.14 : 0.3)));
      this.stamina = Math.max(0, this.stamina - 12);
      this.spawnFloatingText(`BLOCK -${dmg}`, '#94a3b8', player.pos.x, player.pos.y + 1.9, player.pos.z);
    } else {
      dmg = Math.round(dmg);
      player.addShake(0.12);
      this.spawnFloatingText(`-${dmg}`, '#f87171', player.pos.x, player.pos.y + 2.0, player.pos.z);
    }

    this.hp = Math.max(0, this.hp - dmg);
    if (this.hp <= 0) {
      if (stats.hasPhoenixRevive && this.phoenixCooldown <= 0) {
        this.phoenixCooldown = 90.0;
        this.hp = Math.round(stats.maxHp * 0.45);
        this.sp = Math.round(stats.maxSp * 0.6);
        this.onLog('PHOENIX TEAR ACTIVATED! Revived with 45% HP!', '#fb923c');
        this.spawnFloatingText('PHOENIX REVIVE!', '#fb923c', player.pos.x, player.pos.y + 2.4, player.pos.z);
      } else {
        this.isDead = true;
        this.respawnTimer = 2.6;
        this.loot.spawnPolygonShatter(player.pos.x, player.pos.y, player.pos.z, '#38bdf8', 22);
        this.onLog('HP reached 0! Respawning at Sword Haven Monument of Life...', '#f87171');
      }
    }
  }

  spawnFloatingText(text: string, color: string, x: number, y: number, z: number): void {
    const el = document.createElement('div');
    el.className = 'floating-dmg';
    el.style.color = color;
    el.textContent = text;
    this.uiLayer.appendChild(el);
    this.floatingDmgs.push({
      text,
      color,
      worldPos: new THREE.Vector3(x + (Math.random() - 0.5) * 0.4, y, z),
      life: 0.9,
      el,
    });
  }

  update(
    dt: number,
    player: PlayerController,
    camera: THREE.PerspectiveCamera,
    monsters?: MonsterManager
  ): void {
    const stats = this.inventory.computeStats();
    const safe = isSafeZone(player.pos.x, player.pos.z);

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.switchBonusTimer > 0) this.switchBonusTimer -= dt;
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.barrierDomeTimer > 0) this.barrierDomeTimer = Math.max(0, this.barrierDomeTimer - dt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    for (let i = 0; i < this.skillCooldowns.length; i++) {
      if (this.skillCooldowns[i] > 0) this.skillCooldowns[i] = Math.max(0, this.skillCooldowns[i] - dt);
    }
    if (!this.aegisShieldReady) {
      this.aegisShieldTimer -= dt;
      if (this.aegisShieldTimer <= 0) this.aegisShieldReady = true;
    }
    if (this.phoenixCooldown > 0) this.phoenixCooldown -= dt;

    // Aegis barrier dome mesh visual
    this.barrierDomeMesh.visible = this.barrierDomeTimer > 0 && player.camMode === 'tpp';
    if (this.barrierDomeMesh.visible) {
      this.barrierDomeMesh.position.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
      this.barrierDomeMesh.rotation.y += dt * 1.4;
    }

    // Update Ranged Energy Wave Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.dir, p.speed * dt);
      if (monsters) {
        for (const m of monsters.getActiveMonsters()) {
          if (m.state === 'dead' || p.hitIds.has(m.uid)) continue;
          const dist = Math.hypot(m.pos.x - p.mesh.position.x, m.pos.z - p.mesh.position.z);
          if (dist <= 1.7 + m.def.scale * 0.65) {
            p.hitIds.add(m.uid);
            this.applyDamageToMonster(m, p.dmgMult, 1);
          }
        }
      }
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // Update Expanding Ground Shockwave Rings
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.shockRings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const sc = 0.5 + prog * r.maxRadius;
      r.mesh.scale.setScalar(sc);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
    }

    if (this.isDead) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.isDead = false;
        this.hp = stats.maxHp;
        this.sp = stats.maxSp;
        this.stamina = stats.maxStamina;
        player.teleport(0, 12);
        this.onLog('Respawned safely at Monument of Life.', '#38bdf8');
      }
    } else {
      const hpRegen = safe ? stats.maxHp * 0.12 : stats.hpRegenPerSec;
      this.hp = Math.min(stats.maxHp, this.hp + hpRegen * dt);
      this.sp = Math.min(stats.maxSp, this.sp + (safe ? 18 : 4.8) * dt);

      if (player.sprinting) {
        this.stamina = Math.max(0, this.stamina - 14 * dt);
      } else if (!player.guarding) {
        this.stamina = Math.min(stats.maxStamina, this.stamina + 24 * stats.staminaRegen * dt);
      }
    }

    // Lock-On Reticle update
    if (
      this.lockedTarget &&
      this.lockedTarget.state !== 'dead' &&
      this.lockedTarget.root.visible &&
      this.lockedTarget.pos.distanceTo(player.pos) <= 45
    ) {
      this.lockReticle.visible = true;
      this.lockReticle.position.set(
        this.lockedTarget.pos.x,
        this.lockedTarget.pos.y + 0.12,
        this.lockedTarget.pos.z
      );
      this.lockReticle.scale.setScalar(this.lockedTarget.def.scale);
      this.lockReticle.rotation.z += dt * 2.5;
    } else {
      this.lockReticle.visible = false;
      if (this.lockedTarget && (this.lockedTarget.state === 'dead' || this.lockedTarget.pos.distanceTo(player.pos) > 45)) {
        this.lockedTarget = null;
      }
    }

    // Floating Damage Projections
    const proj = new THREE.Vector3();
    for (let i = this.floatingDmgs.length - 1; i >= 0; i--) {
      const f = this.floatingDmgs[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.el.remove();
        this.floatingDmgs.splice(i, 1);
        continue;
      }
      f.worldPos.y += dt * 1.1;
      proj.copy(f.worldPos).project(camera);
      if (proj.z > 1) {
        f.el.style.display = 'none';
      } else {
        f.el.style.display = 'block';
        const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
        f.el.style.left = `${sx}px`;
        f.el.style.top = `${sy}px`;
        f.el.style.opacity = `${Math.min(1, f.life * 2)}`;
      }
    }
  }
}
