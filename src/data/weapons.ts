export type WeaponCategory =
  | 'sword_1h'
  | 'rapier'
  | 'katana'
  | 'dagger'
  | 'twin_daggers'
  | 'spear'
  | 'mace'
  | 'greataxe'
  | 'spellblade'
  | 'shield';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type SkillKind =
  | 'lunge'
  | 'aoe_ring'
  | 'projectile'
  | 'blink_strike'
  | 'heal_barrier'
  | 'overdrive_switch'
  | 'ultimate';

export interface SwordSkillDef {
  id: string;
  name: string;
  shortLabel: string;
  keyHint: string;
  kind: SkillKind;
  spCost: number;
  cooldown: number;
  damageMultiplier: number;
  hits: number;
  range: number;
  arcDeg: number;
  lungeDist: number;
  trailColor: string;
  description: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  rarity: ItemRarity;
  baseAtk: number;
  bonusDef: number;
  bonusHp: number;
  bonusSp: number;
  critChance: number;
  attackSpeed: number;
  reach: number;
  moveSpeedBonus: number;
  cooldownReduction: number;
  bladeColor: string;
  hiltColor: string;
  glowColor: string;
  price: number;
  description: string;
}

export const RARITY_COLORS: Record<ItemRarity, string> = {
  common: '#e2e8f0',
  uncommon: '#4ade80',
  rare: '#38bdf8',
  epic: '#a855f7',
  legendary: '#fbbf24',
};

export const WEAPONS: WeaponDef[] = [
  {
    id: 'iron_starter_blade',
    name: 'Iron Starter Blade',
    category: 'sword_1h',
    rarity: 'common',
    baseAtk: 16,
    bonusDef: 0,
    bonusHp: 0,
    bonusSp: 0,
    critChance: 0.06,
    attackSpeed: 1.05,
    reach: 2.8,
    moveSpeedBonus: 0,
    cooldownReduction: 0,
    bladeColor: '#cbd5e1',
    hiltColor: '#475569',
    glowColor: '#38bdf8',
    price: 80,
    description: 'Reliable beginner one-handed sword forged in Sword Haven.',
  },
  {
    id: 'annealed_iron_blade',
    name: 'Annealed Iron Blade',
    category: 'sword_1h',
    rarity: 'uncommon',
    baseAtk: 26,
    bonusDef: 2,
    bonusHp: 20,
    bonusSp: 0,
    critChance: 0.09,
    attackSpeed: 1.08,
    reach: 2.9,
    moveSpeedBonus: 0,
    cooldownReduction: 0,
    bladeColor: '#e2e8f0',
    hiltColor: '#334155',
    glowColor: '#60a5fa',
    price: 260,
    description: 'Tempered steel edge rewarded for early floor clearing.',
  },
  {
    id: 'knights_broadsword',
    name: "Knight's Broadsword",
    category: 'sword_1h',
    rarity: 'uncommon',
    baseAtk: 30,
    bonusDef: 6,
    bonusHp: 35,
    bonusSp: 0,
    critChance: 0.08,
    attackSpeed: 1.0,
    reach: 2.95,
    moveSpeedBonus: 0,
    cooldownReduction: 0,
    bladeColor: '#d1d5db',
    hiltColor: '#b91c1c',
    glowColor: '#f87171',
    price: 380,
    description: 'Standard heavy broadsword of the Dawn Vanguard.',
  },
  {
    id: 'titan_broadsword',
    name: 'Titan Broadsword',
    category: 'sword_1h',
    rarity: 'rare',
    baseAtk: 44,
    bonusDef: 12,
    bonusHp: 80,
    bonusSp: 0,
    critChance: 0.09,
    attackSpeed: 0.98,
    reach: 3.1,
    moveSpeedBonus: 0,
    cooldownReduction: 0,
    bladeColor: '#94a3b8',
    hiltColor: '#eab308',
    glowColor: '#facc15',
    price: 880,
    description: 'Reinforced heavy blade prized by frontline tanks.',
  },
  {
    id: 'dark_repulser',
    name: 'Dark Repulser',
    category: 'sword_1h',
    rarity: 'epic',
    baseAtk: 60,
    bonusDef: 4,
    bonusHp: 45,
    bonusSp: 15,
    critChance: 0.15,
    attackSpeed: 1.18,
    reach: 3.05,
    moveSpeedBonus: 0.05,
    cooldownReduction: 0.06,
    bladeColor: '#2dd4bf',
    hiltColor: '#0f766e',
    glowColor: '#5eead4',
    price: 2200,
    description: 'Crystalline aqua-mint sword forged from dragon crystallite ingot.',
  },
  {
    id: 'elucidator',
    name: 'Elucidator',
    category: 'sword_1h',
    rarity: 'legendary',
    baseAtk: 80,
    bonusDef: 6,
    bonusHp: 75,
    bonusSp: 20,
    critChance: 0.22,
    attackSpeed: 1.2,
    reach: 3.15,
    moveSpeedBonus: 0.06,
    cooldownReduction: 0.08,
    bladeColor: '#1e293b',
    hiltColor: '#cbd5e1',
    glowColor: '#38bdf8',
    price: 4500,
    description: 'Demon-class obsidian black sword of the Black Swordsman.',
  },
  {
    id: 'steel_foil',
    name: 'Steel Foil',
    category: 'rapier',
    rarity: 'common',
    baseAtk: 17,
    bonusDef: 0,
    bonusHp: 0,
    bonusSp: 5,
    critChance: 0.14,
    attackSpeed: 1.18,
    reach: 2.95,
    moveSpeedBonus: 0.04,
    cooldownReduction: 0,
    bladeColor: '#e2e8f0',
    hiltColor: '#94a3b8',
    glowColor: '#f8fafc',
    price: 110,
    description: 'Lightweight dueling rapier for rapid piercing strikes.',
  },
  {
    id: 'lambent_light',
    name: 'Lambent Light',
    category: 'rapier',
    rarity: 'rare',
    baseAtk: 48,
    bonusDef: 4,
    bonusHp: 35,
    bonusSp: 12,
    critChance: 0.26,
    attackSpeed: 1.26,
    reach: 3.1,
    moveSpeedBonus: 0.12,
    cooldownReduction: 0.06,
    bladeColor: '#f8fafc',
    hiltColor: '#0284c7',
    glowColor: '#fef08a',
    price: 1250,
    description: 'Signature silver-gold rapier of the Lightning Flash.',
  },
  {
    id: 'karakurenai',
    name: 'Karakurenai',
    category: 'katana',
    rarity: 'rare',
    baseAtk: 50,
    bonusDef: 2,
    bonusHp: 25,
    bonusSp: 12,
    critChance: 0.2,
    attackSpeed: 1.15,
    reach: 3.2,
    moveSpeedBonus: 0.05,
    cooldownReduction: 0.05,
    bladeColor: '#f1f5f9',
    hiltColor: '#dc2626',
    glowColor: '#f87171',
    price: 1350,
    description: 'Curved eastern katana famed for blazing crimson iaijutsu.',
  },
  {
    id: 'shadow_fang',
    name: 'Shadow Fang',
    category: 'dagger',
    rarity: 'uncommon',
    baseAtk: 28,
    bonusDef: 0,
    bonusHp: 0,
    bonusSp: 10,
    critChance: 0.18,
    attackSpeed: 1.28,
    reach: 2.4,
    moveSpeedBonus: 0.1,
    cooldownReduction: 0.04,
    bladeColor: '#475569',
    hiltColor: '#16a34a',
    glowColor: '#4ade80',
    price: 320,
    description: 'Swift forest scout curved dagger.',
  },
  {
    id: 'twin_viper_daggers',
    name: 'Twin Viper Daggers',
    category: 'twin_daggers',
    rarity: 'rare',
    baseAtk: 44,
    bonusDef: 2,
    bonusHp: 20,
    bonusSp: 15,
    critChance: 0.24,
    attackSpeed: 1.34,
    reach: 2.55,
    moveSpeedBonus: 0.12,
    cooldownReduction: 0.08,
    bladeColor: '#334155',
    hiltColor: '#a855f7',
    glowColor: '#c084fc',
    price: 1180,
    description: 'Paired venomous daggers enabling rapid double slashes.',
  },
  {
    id: 'valkyrie_lance',
    name: 'Valkyrie Lance',
    category: 'spear',
    rarity: 'rare',
    baseAtk: 48,
    bonusDef: 6,
    bonusHp: 50,
    bonusSp: 8,
    critChance: 0.15,
    attackSpeed: 1.06,
    reach: 3.9,
    moveSpeedBonus: 0.03,
    cooldownReduction: 0,
    bladeColor: '#e0f2fe',
    hiltColor: '#3b82f6',
    glowColor: '#60a5fa',
    price: 1200,
    description: 'Long-reach winged polearm piercing heavy monster armor.',
  },
  {
    id: 'dawnbreak_mace',
    name: 'Dawnbreak Mace',
    category: 'mace',
    rarity: 'rare',
    baseAtk: 45,
    bonusDef: 10,
    bonusHp: 90,
    bonusSp: 15,
    critChance: 0.12,
    attackSpeed: 1.0,
    reach: 2.85,
    moveSpeedBonus: 0,
    cooldownReduction: 0.06,
    bladeColor: '#fde047',
    hiltColor: '#1d4ed8',
    glowColor: '#fef08a',
    price: 1120,
    description: 'Consecrated war mace radiating restorative golden light.',
  },
  {
    id: 'crimson_cleaver',
    name: 'Crimson Cleaver',
    category: 'greataxe',
    rarity: 'epic',
    baseAtk: 70,
    bonusDef: 8,
    bonusHp: 110,
    bonusSp: 0,
    critChance: 0.15,
    attackSpeed: 0.88,
    reach: 3.45,
    moveSpeedBonus: -0.02,
    cooldownReduction: 0,
    bladeColor: '#7f1d1d',
    hiltColor: '#451a03',
    glowColor: '#ef4444',
    price: 2450,
    description: 'Massive two-handed greataxe that cleaves wide arcs of monsters.',
  },
  {
    id: 'astral_crystal_blade',
    name: 'Astral Crystal Blade',
    category: 'spellblade',
    rarity: 'epic',
    baseAtk: 64,
    bonusDef: 5,
    bonusHp: 55,
    bonusSp: 35,
    critChance: 0.17,
    attackSpeed: 1.12,
    reach: 3.05,
    moveSpeedBonus: 0.05,
    cooldownReduction: 0.15,
    bladeColor: '#38bdf8',
    hiltColor: '#312e81',
    glowColor: '#818cf8',
    price: 2600,
    description: 'Runic crystal sword reducing Sword Skill cooldowns by 15%.',
  },
  {
    id: 'radiant_sovereign_edge',
    name: 'Radiant Sovereign Edge',
    category: 'sword_1h',
    rarity: 'legendary',
    baseAtk: 88,
    bonusDef: 12,
    bonusHp: 135,
    bonusSp: 25,
    critChance: 0.24,
    attackSpeed: 1.2,
    reach: 3.25,
    moveSpeedBonus: 0.08,
    cooldownReduction: 0.1,
    bladeColor: '#fef08a',
    hiltColor: '#ca8a04',
    glowColor: '#fbbf24',
    price: 5500,
    description: 'Mythic sovereign blade earned from Floor 1 Boss Last Attack.',
  },
  {
    id: 'iron_kite_shield',
    name: 'Iron Kite Shield',
    category: 'shield',
    rarity: 'uncommon',
    baseAtk: 8,
    bonusDef: 16,
    bonusHp: 60,
    bonusSp: 0,
    critChance: 0,
    attackSpeed: 1.0,
    reach: 1.0,
    moveSpeedBonus: 0,
    cooldownReduction: 0,
    bladeColor: '#94a3b8',
    hiltColor: '#475569',
    glowColor: '#cbd5e1',
    price: 300,
    description: 'Sturdy offhand shield boosting Guard defense and Max HP.',
  },
  {
    id: 'aegis_paladin_tower',
    name: 'Aegis Paladin Tower',
    category: 'shield',
    rarity: 'epic',
    baseAtk: 14,
    bonusDef: 34,
    bonusHp: 160,
    bonusSp: 10,
    critChance: 0,
    attackSpeed: 1.0,
    reach: 1.0,
    moveSpeedBonus: 0,
    cooldownReduction: 0.05,
    bladeColor: '#f8fafc',
    hiltColor: '#dc2626',
    glowColor: '#fde047',
    price: 2400,
    description: 'Legendary knight tower shield forged for impregnable guards.',
  },
];

export const WEAPONS_BY_ID: Record<string, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w])
);

/**
 * 6 Active Ergonomic Skills (Q, E, R, 1, 2, 3) + 1 SAO Ultimate Burst (4 / X)
 */
export function getSkillsForWeapon(category: WeaponCategory, isDualWield: boolean): SwordSkillDef[] {
  // Slot 0 [Q]: Fast Gap-Closer Strike
  const qSkill: SwordSkillDef = isDualWield
    ? {
        id: 'double_circular',
        name: 'Double Circular',
        shortLabel: 'Circular',
        keyHint: 'Q',
        kind: 'lunge',
        spCost: 12,
        cooldown: 2.8,
        damageMultiplier: 1.85,
        hits: 2,
        range: 4.0,
        arcDeg: 180,
        lungeDist: 3.4,
        trailColor: '#38bdf8',
        description: 'Fast spinning dual-blade lunge.',
      }
    : category === 'rapier'
    ? {
        id: 'linear',
        name: 'Linear',
        shortLabel: 'Linear',
        keyHint: 'Q',
        kind: 'lunge',
        spCost: 10,
        cooldown: 2.4,
        damageMultiplier: 1.75,
        hits: 1,
        range: 4.5,
        arcDeg: 85,
        lungeDist: 3.8,
        trailColor: '#fef08a',
        description: 'Supersonic piercing rapier lunge.',
      }
    : {
        id: 'sonic_leap',
        name: category === 'katana' ? 'Tsujikaze' : 'Sonic Leap',
        shortLabel: category === 'katana' ? 'Tsujikaze' : 'Sonic Leap',
        keyHint: 'Q',
        kind: 'lunge',
        spCost: 10,
        cooldown: 2.5,
        damageMultiplier: 1.75,
        hits: 1,
        range: 4.2,
        arcDeg: 150,
        lungeDist: 3.5,
        trailColor: '#38bdf8',
        description: 'High-speed leaping overhead slash closing distance.',
      };

  // Slot 1 [E]: 360° AoE Shockwave Cleave
  const eSkill: SwordSkillDef = {
    id: category === 'greataxe' ? 'earthsplitter' : 'cyclone_tempest',
    name: category === 'greataxe' ? 'Earthsplitter' : 'Cyclone Tempest',
    shortLabel: category === 'greataxe' ? 'Splitter' : 'Cyclone',
    keyHint: 'E',
    kind: 'aoe_ring',
    spCost: 18,
    cooldown: 4.8,
    damageMultiplier: 2.35,
    hits: 2,
    range: 5.2,
    arcDeg: 360,
    lungeDist: 0.6,
    trailColor: '#2dd4bf',
    description: 'Unleashes a 360° luminous shockwave striking all nearby enemies.',
  };

  // Slot 2 [R]: Ranged Energy Sword Wave (Projectile!)
  const rSkill: SwordSkillDef = {
    id: category === 'rapier' ? 'star_lance' : 'astral_wave',
    name: category === 'rapier' ? 'Starlight Lance' : 'Astral Crescent Wave',
    shortLabel: 'Wave',
    keyHint: 'R',
    kind: 'projectile',
    spCost: 16,
    cooldown: 4.2,
    damageMultiplier: 2.15,
    hits: 1,
    range: 20.0,
    arcDeg: 60,
    lungeDist: 0,
    trailColor: '#60a5fa',
    description: 'Fires a piercing energy blade up to 20m in your exact look direction.',
  };

  // Slot 3 [1]: Shadow Blink Strike (Instant Dash/Teleport Behind Target)
  const slot1Skill: SwordSkillDef = {
    id: 'shadow_blink',
    name: 'Shadow Blink Strike',
    shortLabel: 'Blink',
    keyHint: '1',
    kind: 'blink_strike',
    spCost: 22,
    cooldown: 6.5,
    damageMultiplier: 2.75,
    hits: 2,
    range: 9.0,
    arcDeg: 160,
    lungeDist: 7.0,
    trailColor: '#c084fc',
    description: 'Blinks instantly to your target with invulnerability and strikes their flank!',
  };

  // Slot 4 [2]: Sacred Healing & Aegis Barrier Aura
  const slot2Skill: SwordSkillDef = {
    id: 'battle_healing',
    name: 'Sacred Aegis Aura',
    shortLabel: 'Heal Aura',
    keyHint: '2',
    kind: 'heal_barrier',
    spCost: 24,
    cooldown: 11.0,
    damageMultiplier: 0,
    hits: 0,
    range: 4.5,
    arcDeg: 360,
    lungeDist: 0,
    trailColor: '#34d399',
    description: 'Restores 35% Max HP immediately and wraps you in a 6s damage-halving Aegis dome.',
  };

  // Slot 5 [3]: Crimson Overdrive + Party Switch!
  const slot3Skill: SwordSkillDef = {
    id: 'overdrive_switch',
    name: 'Overdrive & Switch!',
    shortLabel: 'Overdrive',
    keyHint: '3',
    kind: 'overdrive_switch',
    spCost: 20,
    cooldown: 10.0,
    damageMultiplier: 1.5,
    hits: 1,
    range: 8.0,
    arcDeg: 180,
    lungeDist: 0,
    trailColor: '#f43f5e',
    description: '+40% ATK & +25% Speed for 8s AND commands your Party Ally to execute a Switch! strike.',
  };

  // Slot 6 [4 / X]: SAO Ultimate Burst (Requires 100% Soul Gauge)
  const ultSkill: SwordSkillDef = {
    id: isDualWield ? 'starburst_stream' : category === 'rapier' ? 'mothers_rosario' : 'eclipse_finale',
    name: isDualWield ? 'Starburst Stream' : category === 'rapier' ? "Mother's Rosario" : 'Eclipse Finale',
    shortLabel: isDualWield ? 'Starburst' : 'Ultimate',
    keyHint: 'X',
    kind: 'ultimate',
    spCost: 0, // Uses 100% Soul Gauge instead of SP!
    cooldown: 14.0,
    damageMultiplier: isDualWield ? 5.2 : 4.6,
    hits: isDualWield ? 8 : 6,
    range: 6.2,
    arcDeg: 360,
    lungeDist: 3.5,
    trailColor: '#fbbf24',
    description: 'SAO Ultimate Burst (100% Soul Gauge): Unleashes a radiant multi-slash vortex & shockwave!',
  };

  return [qSkill, eSkill, rSkill, slot1Skill, slot2Skill, slot3Skill, ultSkill];
}
