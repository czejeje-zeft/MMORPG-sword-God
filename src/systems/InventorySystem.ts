import { ARTIFACTS_BY_ID, ArtifactDef } from '../data/artifacts';
import { CharacterPreset } from '../data/characters';
import { ItemRarity, WEAPONS_BY_ID, WeaponDef } from '../data/weapons';

export interface OwnedWeapon {
  uid: string;
  weaponId: string;
  upgradeLevel: number; // 0..10
}

export interface ComputedStats {
  maxHp: number;
  maxSp: number;
  maxStamina: number;
  atk: number;
  def: number;
  critChance: number;
  attackSpeed: number;
  moveSpeed: number;
  swimSpeed: number;
  staminaRegen: number;
  cooldownReduction: number;
  skillDmgBonus: number;
  lifesteal: number;
  hpRegenPerSec: number;
  dropLuckBonus: number;
  xpBonus: number;
  colBonus: number;
  isDualWield: boolean;
  hasPhoenixRevive: boolean;
  hasAegisShield: boolean;
  hasThunderArc: boolean;
  hasFrostChill: boolean;
}

export interface MaterialDef {
  id: string;
  name: string;
  rarity: ItemRarity;
  price: number;
}

export const MATERIALS: Record<string, MaterialDef> = {
  boar_meat: { id: 'boar_meat', name: 'Frenzy Boar Meat', rarity: 'common', price: 18 },
  wolf_pelt: { id: 'wolf_pelt', name: 'Dire Wolf Pelt', rarity: 'common', price: 24 },
  iron_ore: { id: 'iron_ore', name: 'Aincrad Iron Ore', rarity: 'uncommon', price: 36 },
  ancient_timber: { id: 'ancient_timber', name: 'Ancient Spirit Timber', rarity: 'uncommon', price: 42 },
  monster_core: { id: 'monster_core', name: 'Labyrinth Monster Core', rarity: 'rare', price: 85 },
};

export interface ConsumableDef {
  id: string;
  name: string;
  healHp: number;
  healSp: number;
  isTeleport?: boolean;
  price: number;
  description: string;
}

export const CONSUMABLES: Record<string, ConsumableDef> = {
  hp_potion_s: {
    id: 'hp_potion_s',
    name: 'Healing Potion (Low)',
    healHp: 75,
    healSp: 15,
    price: 35,
    description: 'Restores 75 HP and 15 SP.',
  },
  hp_potion_m: {
    id: 'hp_potion_m',
    name: 'Healing Potion (Mid)',
    healHp: 190,
    healSp: 35,
    price: 95,
    description: 'Restores 190 HP and 35 SP.',
  },
  hp_potion_l: {
    id: 'hp_potion_l',
    name: 'Elixir Crystal (High)',
    healHp: 420,
    healSp: 80,
    price: 220,
    description: 'Restores 420 HP and 80 SP.',
  },
  tp_crystal: {
    id: 'tp_crystal',
    name: 'Teleport Crystal',
    healHp: 0,
    healSp: 0,
    isTeleport: true,
    price: 75,
    description: 'Instantly warps back to Sword Haven Monument of Life.',
  },
};

export class InventorySystem {
  level = 1;
  xp = 0;
  col = 250;
  monstersSlain = 0;
  bossCleared = false;

  bagWeapons: OwnedWeapon[] = [];
  bagArtifacts: string[] = [];
  materials: Record<string, number> = { iron_ore: 2 };
  consumables: Record<string, number> = { hp_potion_s: 4, tp_crystal: 2 };

  houseWeapons: OwnedWeapon[] = [];
  houseArtifacts: string[] = [];

  equippedMainUid: string;
  equippedOffhandUid: string | null = null;
  equippedArtifacts: [string | null, string | null] = [null, null];

  private nextUid = 1;

  constructor(private preset: CharacterPreset) {
    const starter = this.createWeaponInstance(preset.starterWeaponId, 0);
    this.bagWeapons.push(starter);
    this.equippedMainUid = starter.uid;

    if (preset.starterOffhandId) {
      const off = this.createWeaponInstance(preset.starterOffhandId, 0);
      this.bagWeapons.push(off);
      this.equippedOffhandUid = off.uid;
    }
  }

  setPreset(preset: CharacterPreset): void {
    this.preset = preset;
  }

  xpToNextLevel(): number {
    return Math.round(90 * Math.pow(this.level, 1.45));
  }

  grantXp(amount: number): { leveledUp: boolean; levelsGained: number } {
    this.xp += Math.round(amount);
    let gained = 0;
    while (this.xp >= this.xpToNextLevel()) {
      this.xp -= this.xpToNextLevel();
      this.level++;
      gained++;
    }
    return { leveledUp: gained > 0, levelsGained: gained };
  }

  createWeaponInstance(weaponId: string, upgradeLevel = 0): OwnedWeapon {
    return {
      uid: `w_${this.nextUid++}_${Date.now().toString(36).slice(-3)}`,
      weaponId,
      upgradeLevel,
    };
  }

  addWeapon(weaponId: string, upgradeLevel = 0): OwnedWeapon {
    const inst = this.createWeaponInstance(weaponId, upgradeLevel);
    this.bagWeapons.push(inst);
    return inst;
  }

  addArtifact(artifactId: string): boolean {
    if (!ARTIFACTS_BY_ID[artifactId]) return false;
    this.bagArtifacts.push(artifactId);
    return true;
  }

  addMaterial(id: string, qty = 1): void {
    this.materials[id] = (this.materials[id] || 0) + qty;
  }

  addConsumable(id: string, qty = 1): void {
    this.consumables[id] = (this.consumables[id] || 0) + qty;
  }

  isDualBladesUnlocked(): boolean {
    if (this.level >= 10) return true;
    const hasElu = this.bagWeapons.some((w) => w.weaponId === 'elucidator');
    const hasDark = this.bagWeapons.some((w) => w.weaponId === 'dark_repulser');
    return hasElu && hasDark;
  }

  getMainWeaponOwned(): OwnedWeapon {
    return (
      this.bagWeapons.find((w) => w.uid === this.equippedMainUid) ||
      this.bagWeapons[0] ||
      this.createWeaponInstance('iron_starter_blade', 0)
    );
  }

  getMainWeaponDef(): WeaponDef {
    const owned = this.getMainWeaponOwned();
    return WEAPONS_BY_ID[owned.weaponId] || WEAPONS_BY_ID['iron_starter_blade'];
  }

  getOffhandWeaponOwned(): OwnedWeapon | null {
    if (!this.equippedOffhandUid) return null;
    return this.bagWeapons.find((w) => w.uid === this.equippedOffhandUid) || null;
  }

  getOffhandWeaponDef(): WeaponDef | null {
    const owned = this.getOffhandWeaponOwned();
    return owned ? WEAPONS_BY_ID[owned.weaponId] || null : null;
  }

  getEquippedArtifactDefs(): ArtifactDef[] {
    const out: ArtifactDef[] = [];
    for (const id of this.equippedArtifacts) {
      if (id && ARTIFACTS_BY_ID[id]) out.push(ARTIFACTS_BY_ID[id]);
    }
    return out;
  }

  equipWeapon(uid: string, slot: 'main' | 'offhand'): { ok: boolean; reason?: string } {
    const item = this.bagWeapons.find((w) => w.uid === uid);
    if (!item) return { ok: false, reason: 'Weapon not found' };
    const def = WEAPONS_BY_ID[item.weaponId];
    if (!def) return { ok: false, reason: 'Invalid weapon' };

    if (slot === 'main') {
      if (def.category === 'shield') {
        return { ok: false, reason: 'Shields belong in the Offhand slot.' };
      }
      if (this.equippedOffhandUid === uid) this.equippedOffhandUid = null;
      this.equippedMainUid = uid;
      return { ok: true };
    } else {
      if (def.category === 'shield') {
        if (this.equippedMainUid === uid) return { ok: false };
        this.equippedOffhandUid = uid;
        return { ok: true };
      }
      if (def.category === 'sword_1h' || def.category === 'dagger') {
        if (!this.isDualBladesUnlocked()) {
          return {
            ok: false,
            reason: 'Dual Blades unlocks at Level 10 or by owning Elucidator + Dark Repulser!',
          };
        }
        if (this.equippedMainUid === uid) {
          return { ok: false, reason: 'Choose a different blade for your Offhand.' };
        }
        this.equippedOffhandUid = uid;
        return { ok: true };
      }
      return { ok: false, reason: 'Only Shields or 1H Swords/Daggers fit Offhand.' };
    }
  }

  equipArtifact(artifactId: string, slotIndex: 0 | 1): boolean {
    if (!this.bagArtifacts.includes(artifactId)) return false;
    // Prevent duplicate equipping of exact same relic ID in both slots
    const otherSlot = slotIndex === 0 ? 1 : 0;
    if (this.equippedArtifacts[otherSlot] === artifactId) {
      this.equippedArtifacts[otherSlot] = null;
    }
    this.equippedArtifacts[slotIndex] = artifactId;
    return true;
  }

  upgradeWeapon(uid: string): { ok: boolean; newLevel?: number; message: string } {
    const owned = this.bagWeapons.find((w) => w.uid === uid);
    if (!owned) return { ok: false, message: 'Weapon not found.' };
    if (owned.upgradeLevel >= 10) return { ok: false, message: 'Weapon is already at Max +10!' };

    const colCost = 85 + owned.upgradeLevel * 95;
    const oreCost = 1 + Math.floor(owned.upgradeLevel / 2);
    const needCore = owned.upgradeLevel >= 5 ? 1 : 0;

    if (this.col < colCost) return { ok: false, message: `Need ${colCost} Col.` };
    if ((this.materials['iron_ore'] || 0) < oreCost) {
      return { ok: false, message: `Need ${oreCost} Iron Ore.` };
    }
    if (needCore > 0 && (this.materials['monster_core'] || 0) < needCore) {
      return { ok: false, message: 'Upgrading +5 and above requires 1 Monster Core.' };
    }

    this.col -= colCost;
    this.materials['iron_ore'] -= oreCost;
    if (needCore > 0) this.materials['monster_core'] -= needCore;
    owned.upgradeLevel++;

    const def = WEAPONS_BY_ID[owned.weaponId];
    return {
      ok: true,
      newLevel: owned.upgradeLevel,
      message: `Success! ${def?.name} forged to +${owned.upgradeLevel}!`,
    };
  }

  getWeaponEffectiveAtk(owned: OwnedWeapon): number {
    const def = WEAPONS_BY_ID[owned.weaponId];
    if (!def) return 10;
    return Math.round(def.baseAtk * (1 + owned.upgradeLevel * 0.12));
  }

  computeStats(): ComputedStats {
    const mainOwned = this.getMainWeaponOwned();
    const mainDef = this.getMainWeaponDef();
    const offOwned = this.getOffhandWeaponOwned();
    const offDef = this.getOffhandWeaponDef();
    const arts = this.getEquippedArtifactDefs();

    const isDualWield = Boolean(offDef && offDef.category !== 'shield');
    const levelHp = (this.level - 1) * 24;
    const levelAtk = (this.level - 1) * 3.5;
    const levelDef = (this.level - 1) * 1.6;

    let maxHp = 120 + this.preset.statBonuses.hp + levelHp + mainDef.bonusHp + (offDef?.bonusHp || 0);
    let maxSp = 100 + this.preset.statBonuses.sp + mainDef.bonusSp + (offDef?.bonusSp || 0);
    let atk =
      8 +
      this.preset.statBonuses.atk +
      levelAtk +
      this.getWeaponEffectiveAtk(mainOwned) +
      (isDualWield && offOwned ? Math.round(this.getWeaponEffectiveAtk(offOwned) * 0.55) : offDef?.baseAtk || 0);
    let def = 3 + this.preset.statBonuses.def + levelDef + mainDef.bonusDef + (offDef?.bonusDef || 0);
    let critChance = 0.05 + this.preset.statBonuses.crit + mainDef.critChance + (isDualWield ? 0.05 : 0);
    let moveSpeed = 1.0 + this.preset.statBonuses.speed + mainDef.moveSpeedBonus;
    let swimSpeed = 1.0;
    let staminaRegen = 1.0;
    let cooldownReduction = mainDef.cooldownReduction;
    let skillDmgBonus = isDualWield ? 0.12 : 0;
    let lifesteal = 0;
    let hpRegenPerSec = 0.5;
    let dropLuckBonus = 0;
    let xpBonus = 0;
    let colBonus = 0;

    let hasPhoenixRevive = false;
    let hasAegisShield = false;
    let hasThunderArc = false;
    let hasFrostChill = false;

    for (const a of arts) {
      maxHp += a.maxHpBonus;
      maxSp += a.maxSpBonus;
      atk += a.atkBonus;
      def += a.defBonus;
      critChance += a.critBonus;
      moveSpeed += a.moveSpeedBonus;
      swimSpeed += a.swimSpeedBonus;
      staminaRegen += a.staminaRegenBonus;
      cooldownReduction += a.cooldownReduction;
      skillDmgBonus += a.skillDmgBonus;
      lifesteal += a.lifesteal;
      hpRegenPerSec += a.hpRegenPerSec;
      dropLuckBonus += a.dropLuckBonus;
      xpBonus += a.xpBonus;
      colBonus += a.colBonus;
      if (a.specialTag === 'phoenix_revive') hasPhoenixRevive = true;
      if (a.specialTag === 'aegis_shield') hasAegisShield = true;
      if (a.specialTag === 'thunder_arc') hasThunderArc = true;
      if (a.specialTag === 'frost_chill') hasFrostChill = true;
    }

    return {
      maxHp: Math.round(maxHp),
      maxSp: Math.round(maxSp),
      maxStamina: 100,
      atk: Math.round(atk),
      def: Math.round(def),
      critChance: Math.min(0.85, critChance),
      attackSpeed: mainDef.attackSpeed * (isDualWield ? 1.12 : 1.0),
      moveSpeed: Math.max(0.75, moveSpeed),
      swimSpeed,
      staminaRegen,
      cooldownReduction: Math.min(0.55, cooldownReduction),
      skillDmgBonus,
      lifesteal,
      hpRegenPerSec,
      dropLuckBonus,
      xpBonus,
      colBonus,
      isDualWield,
      hasPhoenixRevive,
      hasAegisShield,
      hasThunderArc,
      hasFrostChill,
    };
  }

  getBestCollectedWeapon(): WeaponDef {
    let best = this.getMainWeaponDef();
    for (const w of [...this.bagWeapons, ...this.houseWeapons]) {
      const def = WEAPONS_BY_ID[w.weaponId];
      if (def && def.baseAtk > best.baseAtk) best = def;
    }
    return best;
  }

  serialize(): object {
    return {
      level: this.level,
      xp: this.xp,
      col: this.col,
      monstersSlain: this.monstersSlain,
      bossCleared: this.bossCleared,
      bagWeapons: this.bagWeapons,
      bagArtifacts: this.bagArtifacts,
      materials: this.materials,
      consumables: this.consumables,
      houseWeapons: this.houseWeapons,
      houseArtifacts: this.houseArtifacts,
      equippedMainUid: this.equippedMainUid,
      equippedOffhandUid: this.equippedOffhandUid,
      equippedArtifacts: this.equippedArtifacts,
    };
  }

  hydrate(data: Partial<ReturnType<InventorySystem['serialize']>> & Record<string, unknown>): void {
    if (typeof data.level === 'number') this.level = data.level;
    if (typeof data.xp === 'number') this.xp = data.xp;
    if (typeof data.col === 'number') this.col = data.col;
    if (typeof data.monstersSlain === 'number') this.monstersSlain = data.monstersSlain;
    if (typeof data.bossCleared === 'boolean') this.bossCleared = data.bossCleared;
    if (Array.isArray(data.bagWeapons) && data.bagWeapons.length > 0) {
      this.bagWeapons = data.bagWeapons as OwnedWeapon[];
    }
    if (Array.isArray(data.bagArtifacts)) this.bagArtifacts = data.bagArtifacts as string[];
    if (data.materials && typeof data.materials === 'object') {
      this.materials = data.materials as Record<string, number>;
    }
    if (data.consumables && typeof data.consumables === 'object') {
      this.consumables = data.consumables as Record<string, number>;
    }
    if (Array.isArray(data.houseWeapons)) this.houseWeapons = data.houseWeapons as OwnedWeapon[];
    if (Array.isArray(data.houseArtifacts)) this.houseArtifacts = data.houseArtifacts as string[];
    if (typeof data.equippedMainUid === 'string') this.equippedMainUid = data.equippedMainUid;
    if (data.equippedOffhandUid === null || typeof data.equippedOffhandUid === 'string') {
      this.equippedOffhandUid = data.equippedOffhandUid;
    }
    if (Array.isArray(data.equippedArtifacts) && data.equippedArtifacts.length === 2) {
      this.equippedArtifacts = data.equippedArtifacts as [string | null, string | null];
    }
  }
}
