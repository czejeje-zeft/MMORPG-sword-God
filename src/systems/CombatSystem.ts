import * as THREE from 'three';
import { SwordSkillDef, getSkillsForWeapon } from '../data/weapons';
import { InventorySystem } from './InventorySystem';
import { LootAndVfxManager } from '../entities/LootDrop';
import { MonsterInstance, MonsterManager } from '../entities/MonsterEntity';
import { PlayerController } from '../entities/PlayerController';
import { isSafeZone } from '../world/terrainMath';

export interface FloatingDamage {
  text: string;
  color: string;
  worldPos: THREE.Vector3;
  life: number;
  el: HTMLDivElement;
}

export class CombatSystem {
  hp: number;
  sp: number;
  stamina: number;

  lockedTarget: MonsterInstance | null = null;
  lastDamagedTarget: MonsterInstance | null = null;
  skillCooldowns = [0, 0, 0, 0];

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
  private readonly floatingDmgs: FloatingDamage[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly uiLayer: HTMLElement,
    private readonly inventory: InventorySystem,
    private readonly loot: LootAndVfxManager,
    private readonly onLog: (msg: string, color?: string) => void,
    private readonly onKill: (mob: MonsterInstance, isLastAttackBoss: boolean) => void,
    private readonly onSfx?: (sfx: 'slash' | 'skill' | 'parry' | 'levelup') => void
  ) {
    const stats = this.inventory.computeStats();
    this.hp = stats.maxHp;
    this.sp = stats.maxSp;
    this.stamina = stats.maxStamina;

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
      .filter((m) => m.state !== 'dead' && m.pos.distanceTo(player.pos) < 30)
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
      this.onLog('Safe Zone: Weapons cannot deal damage inside Sword Haven.', '#94a3b8');
      player.animator.triggerAction('attack1', 0.32);
      this.attackCooldown = 0.38;
      return;
    }

    const stats = this.inventory.computeStats();
    const mainDef = this.inventory.getMainWeaponDef();
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.25;
    this.attackCooldown = 0.38 / stats.attackSpeed;

    const animName = this.comboStep === 1 ? 'attack1' : this.comboStep === 2 ? 'attack2' : 'attack3';
    player.animator.triggerAction(animName, 0.34);
    this.onSfx?.('slash');

    // Snap facing toward locked target or closest mob in front
    this.faceTargetOrNearest(player, monsters, mainDef.reach + 1.5);

    const mult = this.comboStep === 3 ? 1.35 : 1.0;
    const hitCount = this.applyMeleeConeHit(player, monsters, mainDef.reach + 0.8, 130, mult, 1);
    if (hitCount > 0) {
      this.sp = Math.min(stats.maxSp, this.sp + 10);
    }
  }

  performSwordSkill(slotIndex: number, player: PlayerController, monsters: MonsterManager): boolean {
    if (this.isDead || player.swimming) return false;
    const skills = this.getActiveSkills();
    const skill = skills[slotIndex];
    if (!skill) return false;

    if (this.skillCooldowns[slotIndex] > 0) {
      this.onLog(`${skill.name} cooling down (${this.skillCooldowns[slotIndex].toFixed(1)}s).`, '#fbbf24');
      return false;
    }
    if (this.sp < skill.spCost) {
      this.onLog(`Not enough SP for ${skill.name}! (${skill.spCost} SP needed)`, '#f87171');
      return false;
    }
    if (isSafeZone(player.pos.x, player.pos.z)) {
      this.onLog('Cannot unleash Sword Skills inside Town Safe Zone.', '#94a3b8');
      return false;
    }

    const stats = this.inventory.computeStats();
    this.sp -= skill.spCost;
    this.skillCooldowns[slotIndex] = skill.cooldown * (1 - stats.cooldownReduction);

    this.faceTargetOrNearest(player, monsters, skill.range + 2.0);
    // Forward lunge
    player.pos.x += Math.sin(player.yaw) * Math.min(skill.lungeDist, 2.5);
    player.pos.z += Math.cos(player.yaw) * Math.min(skill.lungeDist, 2.5);

    // Color slash arc
    (player.joints.slashArc.material as THREE.MeshBasicMaterial).color.set(skill.trailColor);
    player.animator.triggerAction('skill', 0.48);
    this.onSfx?.('skill');

    const switchBoost = this.switchBonusTimer > 0 ? 1.35 : 1.0;
    if (this.switchBonusTimer > 0) {
      this.switchBonusTimer = 0;
    }

    this.applyMeleeConeHit(
      player,
      monsters,
      skill.range,
      skill.arcDeg,
      skill.damageMultiplier * (1 + stats.skillDmgBonus) * switchBoost,
      skill.hits
    );
    return true;
  }

  private faceTargetOrNearest(player: PlayerController, monsters: MonsterManager, range: number): void {
    let target = this.lockedTarget && this.lockedTarget.state !== 'dead' ? this.lockedTarget : null;
    if (!target) {
      let bestD = range;
      for (const m of monsters.getActiveMonsters()) {
        if (m.state === 'dead') continue;
        const d = m.pos.distanceTo(player.pos);
        if (d < bestD) {
          bestD = d;
          target = m;
        }
      }
    }
    if (target && target.pos.distanceTo(player.pos) <= range + 2.5) {
      player.yaw = Math.atan2(target.pos.x - player.pos.x, target.pos.z - player.pos.z);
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
    const stats = this.inventory.computeStats();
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
      if (arcDeg < 350 && dot < cosHalfArc && dist > 1.4) continue;

      struck++;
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
        const raw = (stats.atk * dmgMult) / hits;
        const mit = Math.max(2, raw - m.def.def * 0.45);
        const staggerBonus = m.state === 'staggered' ? 1.5 : 1.0;
        const finalD = Math.round(mit * (isCrit ? 1.65 : 1.0) * staggerBonus * (0.94 + Math.random() * 0.12));
        totalDmg += finalD;
      }

      // Thunderclap Signet every 4th hit!
      this.hitCounter++;
      if (stats.hasThunderArc && this.hitCounter % 4 === 0) {
        const arcDmg = Math.round(stats.atk * 0.9);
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
    return struck;
  }

  private handleMonsterDeath(
    m: MonsterInstance,
    dropLuck: number,
    xpBonus: number,
    colBonus: number
  ): void {
    m.state = 'dead';
    m.respawnTimer = m.def.respawnTime;
    m.root.visible = false;
    (m.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;

    if (this.lockedTarget === m) this.lockedTarget = null;

    this.loot.spawnPolygonShatter(m.pos.x, m.pos.y, m.pos.z, m.def.glowColor, m.def.tier === 'boss' ? 30 : 14);

    // XP & Col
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
      this.onLog(`LEVEL UP! Reached Level ${this.inventory.level}! Max HP & ATK increased!`, '#fbbf24');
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

    // Dodge i-frames!
    if (player.dodgeTimer > 0.05) {
      this.spawnFloatingText('DODGED', '#38bdf8', player.pos.x, player.pos.y + 2.0, player.pos.z);
      return;
    }

    const stats = this.inventory.computeStats();
    const nowSec = performance.now() / 1000;

    // Timed Parry check (within 0.28s of raising Guard)
    if (player.guarding && nowSec - this.guardStartTime <= 0.32) {
      m.state = 'staggered';
      m.stateTimer = 2.2;
      this.sp = Math.min(stats.maxSp, this.sp + 22);
      this.onSfx?.('parry');
      this.spawnFloatingText('PARRY!', '#fbbf24', player.pos.x, player.pos.y + 2.2, player.pos.z);
      this.onLog(`Timed Parry! ${m.def.name} staggered (+1.5x DMG)!`, '#fbbf24');
      return;
    }

    // Aegis Prism Artifact barrier
    if (stats.hasAegisShield && this.aegisShieldReady) {
      this.aegisShieldReady = false;
      this.aegisShieldTimer = 18.0;
      this.spawnFloatingText('AEGIS BLOCK', '#a855f7', player.pos.x, player.pos.y + 2.1, player.pos.z);
      return;
    }

    let dmg = Math.max(2, m.def.atk - stats.def * 0.55);
    if (player.guarding) {
      const hasShield = this.inventory.getOffhandWeaponDef()?.category === 'shield';
      dmg = Math.max(1, Math.round(dmg * (hasShield ? 0.14 : 0.3)));
      this.stamina = Math.max(0, this.stamina - 14);
      this.spawnFloatingText(`BLOCKED -${dmg}`, '#94a3b8', player.pos.x, player.pos.y + 1.9, player.pos.z);
    } else {
      dmg = Math.round(dmg);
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
      life: 0.95,
      el,
    });
  }

  update(dt: number, player: PlayerController, camera: THREE.PerspectiveCamera): void {
    const stats = this.inventory.computeStats();
    const safe = isSafeZone(player.pos.x, player.pos.z);

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.switchBonusTimer > 0) this.switchBonusTimer -= dt;
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    for (let i = 0; i < 4; i++) {
      if (this.skillCooldowns[i] > 0) this.skillCooldowns[i] = Math.max(0, this.skillCooldowns[i] - dt);
    }
    if (!this.aegisShieldReady) {
      this.aegisShieldTimer -= dt;
      if (this.aegisShieldTimer <= 0) this.aegisShieldReady = true;
    }
    if (this.phoenixCooldown > 0) this.phoenixCooldown -= dt;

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
      // Passive & Safe Zone Regen
      const hpRegen = safe ? stats.maxHp * 0.12 : stats.hpRegenPerSec;
      this.hp = Math.min(stats.maxHp, this.hp + hpRegen * dt);
      this.sp = Math.min(stats.maxSp, this.sp + (safe ? 16 : 3.5) * dt);

      if (player.sprinting) {
        this.stamina = Math.max(0, this.stamina - 16 * dt);
      } else if (!player.guarding) {
        this.stamina = Math.min(stats.maxStamina, this.stamina + 22 * stats.staminaRegen * dt);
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

    // Update Floating Damage Projections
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
