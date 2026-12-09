export type BodyBuild = 'slim' | 'balanced' | 'petite' | 'vanguard';
export type HairStyle =
  | 'spiky'
  | 'long_flow'
  | 'side_braids'
  | 'ponytail'
  | 'bob'
  | 'topknot'
  | 'messy'
  | 'twintails'
  | 'swept'
  | 'mane';

export type ArmorStyle =
  | 'trenchcoat'
  | 'knights_dawn'
  | 'sovereign_plate'
  | 'ranger_tunic'
  | 'ronin_haori'
  | 'shadow_shroud'
  | 'valkyrie_mail'
  | 'astral_coat';

export type HeadgearStyle = 'none' | 'hood' | 'circlet' | 'mask' | 'visor' | 'bandana';
export type BackStyle = 'none' | 'cape' | 'scarf' | 'scabbards' | 'wings';

export interface AvatarConfig {
  presetId: string;
  displayName: string;
  bodyBuild: BodyBuild;
  hairStyle: HairStyle;
  hairColor: string;
  skinColor: string;
  eyeColor: string;
  armorStyle: ArmorStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  headgear: HeadgearStyle;
  backAccessory: BackStyle;
}

export interface CharacterPreset {
  id: string;
  name: string;
  title: string;
  role: string;
  starterWeaponId: string;
  starterOffhandId?: string;
  statBonuses: {
    hp: number;
    atk: number;
    def: number;
    crit: number;
    speed: number;
    sp: number;
  };
  avatar: AvatarConfig;
  bio: string;
}

export const SKIN_PALETTE = ['#fce3d2', '#f4cbb0', '#dfb088', '#c6895f', '#8e5a3c', '#e6e8f4'];
export const HAIR_PALETTE = [
  '#111827',
  '#8b4513',
  '#facc15',
  '#dc2626',
  '#2563eb',
  '#16a34a',
  '#cbd5e1',
  '#7c3aed',
  '#f472b6',
  '#0d9488',
  '#ea580c',
  '#f8fafc',
];

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'kuroha',
    name: 'Kuroha',
    title: 'Black Swordsman',
    role: 'Solo Striker',
    starterWeaponId: 'iron_starter_blade',
    statBonuses: { hp: 20, atk: 5, def: 1, crit: 0.04, speed: 0.05, sp: 10 },
    bio: 'Lone frontline swordsman specializing in rapid counters and dual-blade potential.',
    avatar: {
      presetId: 'kuroha',
      displayName: 'Kuroha',
      bodyBuild: 'balanced',
      hairStyle: 'spiky',
      hairColor: '#111827',
      skinColor: '#fce3d2',
      eyeColor: '#334155',
      armorStyle: 'trenchcoat',
      primaryColor: '#181c24',
      secondaryColor: '#272c38',
      accentColor: '#cbd5e1',
      headgear: 'none',
      backAccessory: 'scabbards',
    },
  },
  {
    id: 'ashelia',
    name: 'Ashelia',
    title: 'Lightning Flash',
    role: 'Rapier Duelist',
    starterWeaponId: 'steel_foil',
    statBonuses: { hp: 0, atk: 4, def: 0, crit: 0.08, speed: 0.1, sp: 15 },
    bio: 'Sub-leader duelist unmatched in thrust speed and critical precision.',
    avatar: {
      presetId: 'ashelia',
      displayName: 'Ashelia',
      bodyBuild: 'slim',
      hairStyle: 'side_braids',
      hairColor: '#a16227',
      skinColor: '#fce3d2',
      eyeColor: '#b45309',
      armorStyle: 'knights_dawn',
      primaryColor: '#f8fafc',
      secondaryColor: '#b91c1c',
      accentColor: '#eab308',
      headgear: 'none',
      backAccessory: 'cape',
    },
  },
  {
    id: 'kaelen',
    name: 'Kaelen',
    title: 'Crimson Bastion',
    role: 'Shield Paladin',
    starterWeaponId: 'knights_broadsword',
    starterOffhandId: 'iron_kite_shield',
    statBonuses: { hp: 80, atk: 2, def: 8, crit: 0, speed: -0.02, sp: 0 },
    bio: 'Stalwart guardian anchoring dungeon parties with impenetrable shield blocks.',
    avatar: {
      presetId: 'kaelen',
      displayName: 'Kaelen',
      bodyBuild: 'vanguard',
      hairStyle: 'swept',
      hairColor: '#7c2d12',
      skinColor: '#f4cbb0',
      eyeColor: '#dc2626',
      armorStyle: 'sovereign_plate',
      primaryColor: '#cbd5e1',
      secondaryColor: '#991b1b',
      accentColor: '#eab308',
      headgear: 'visor',
      backAccessory: 'cape',
    },
  },
  {
    id: 'silvia',
    name: 'Silvia',
    title: 'Emerald Wind',
    role: 'Forest Scout',
    starterWeaponId: 'shadow_fang',
    statBonuses: { hp: 10, atk: 3, def: 1, crit: 0.06, speed: 0.12, sp: 10 },
    bio: 'Agile woods scout exploring hidden shrines and harvesting rare mob drops.',
    avatar: {
      presetId: 'silvia',
      displayName: 'Silvia',
      bodyBuild: 'petite',
      hairStyle: 'ponytail',
      hairColor: '#16a34a',
      skinColor: '#f4cbb0',
      eyeColor: '#10b981',
      armorStyle: 'ranger_tunic',
      primaryColor: '#166534',
      secondaryColor: '#5c4033',
      accentColor: '#4ade80',
      headgear: 'hood',
      backAccessory: 'scarf',
    },
  },
  {
    id: 'ryuji',
    name: 'Ryuji',
    title: 'Gale Katana',
    role: 'Iaijutsu Ronin',
    starterWeaponId: 'annealed_iron_blade',
    statBonuses: { hp: 25, atk: 6, def: 2, crit: 0.05, speed: 0.04, sp: 10 },
    bio: 'Charismatic eastern samurai leading guild squads with sweeping crimson slashes.',
    avatar: {
      presetId: 'ryuji',
      displayName: 'Ryuji',
      bodyBuild: 'balanced',
      hairStyle: 'topknot',
      hairColor: '#991b1b',
      skinColor: '#dfb088',
      eyeColor: '#451a03',
      armorStyle: 'ronin_haori',
      primaryColor: '#1e3a8a',
      secondaryColor: '#0f172a',
      accentColor: '#ef4444',
      headgear: 'bandana',
      backAccessory: 'scabbards',
    },
  },
  {
    id: 'lyra',
    name: 'Lyra',
    title: 'Dawnbreaker',
    role: 'Battle Cleric',
    starterWeaponId: 'iron_starter_blade',
    starterOffhandId: 'iron_kite_shield',
    statBonuses: { hp: 60, atk: 2, def: 5, crit: 0.02, speed: 0.02, sp: 20 },
    bio: 'Radiant frontline supporter blending mace strikes with protective resilience.',
    avatar: {
      presetId: 'lyra',
      displayName: 'Lyra',
      bodyBuild: 'slim',
      hairStyle: 'bob',
      hairColor: '#facc15',
      skinColor: '#fce3d2',
      eyeColor: '#0ea5e9',
      armorStyle: 'knights_dawn',
      primaryColor: '#1d4ed8',
      secondaryColor: '#f8fafc',
      accentColor: '#fbbf24',
      headgear: 'circlet',
      backAccessory: 'cape',
    },
  },
  {
    id: 'vexen',
    name: 'Vexen',
    title: 'Nightveil',
    role: 'Shadow Assassin',
    starterWeaponId: 'shadow_fang',
    statBonuses: { hp: 0, atk: 6, def: 0, crit: 0.1, speed: 0.1, sp: 15 },
    bio: 'Silent nocturnal flanker excelling in dodge rolls and lethal backstabs.',
    avatar: {
      presetId: 'vexen',
      displayName: 'Vexen',
      bodyBuild: 'slim',
      hairStyle: 'messy',
      hairColor: '#334155',
      skinColor: '#e6e8f4',
      eyeColor: '#a855f7',
      armorStyle: 'shadow_shroud',
      primaryColor: '#111827',
      secondaryColor: '#312e81',
      accentColor: '#a855f7',
      headgear: 'mask',
      backAccessory: 'scarf',
    },
  },
  {
    id: 'freya',
    name: 'Freya',
    title: 'Sky Valkyrie',
    role: 'Spear Lancer',
    starterWeaponId: 'annealed_iron_blade',
    statBonuses: { hp: 40, atk: 5, def: 4, crit: 0.05, speed: 0.04, sp: 10 },
    bio: 'Noble polearm lancer striking foes safely from extended range.',
    avatar: {
      presetId: 'freya',
      displayName: 'Freya',
      bodyBuild: 'balanced',
      hairStyle: 'long_flow',
      hairColor: '#e2e8f0',
      skinColor: '#fce3d2',
      eyeColor: '#38bdf8',
      armorStyle: 'valkyrie_mail',
      primaryColor: '#2563eb',
      secondaryColor: '#cbd5e1',
      accentColor: '#7dd3fc',
      headgear: 'circlet',
      backAccessory: 'wings',
    },
  },
  {
    id: 'thorne',
    name: 'Thorne',
    title: 'Iron Reaver',
    role: 'Heavy Berserker',
    starterWeaponId: 'knights_broadsword',
    statBonuses: { hp: 90, atk: 7, def: 4, crit: 0.03, speed: -0.02, sp: 0 },
    bio: 'Towering warrior unleashing earth-shaking cleaves through packs of beasts.',
    avatar: {
      presetId: 'thorne',
      displayName: 'Thorne',
      bodyBuild: 'vanguard',
      hairStyle: 'mane',
      hairColor: '#ea580c',
      skinColor: '#c6895f',
      eyeColor: '#f59e0b',
      armorStyle: 'sovereign_plate',
      primaryColor: '#374151',
      secondaryColor: '#7f1d1d',
      accentColor: '#f97316',
      headgear: 'none',
      backAccessory: 'cape',
    },
  },
  {
    id: 'iris',
    name: 'Iris',
    title: 'Astral Weaver',
    role: 'Crystal Spellblade',
    starterWeaponId: 'steel_foil',
    statBonuses: { hp: 15, atk: 4, def: 2, crit: 0.05, speed: 0.05, sp: 35 },
    bio: 'Arcane swordswoman channeling abundant SP for nonstop Sword Skills.',
    avatar: {
      presetId: 'iris',
      displayName: 'Iris',
      bodyBuild: 'petite',
      hairStyle: 'twintails',
      hairColor: '#2563eb',
      skinColor: '#fce3d2',
      eyeColor: '#38bdf8',
      armorStyle: 'astral_coat',
      primaryColor: '#1e1b4b',
      secondaryColor: '#38bdf8',
      accentColor: '#e0f2fe',
      headgear: 'circlet',
      backAccessory: 'wings',
    },
  },
  {
    id: 'aegis',
    name: 'Aegis',
    title: 'Golden Commander',
    role: 'Holy Vanguard',
    starterWeaponId: 'knights_broadsword',
    starterOffhandId: 'iron_kite_shield',
    statBonuses: { hp: 55, atk: 4, def: 6, crit: 0.04, speed: 0.03, sp: 15 },
    bio: 'Inspiring guild commander clad in gleaming white-and-gold plate.',
    avatar: {
      presetId: 'aegis',
      displayName: 'Aegis',
      bodyBuild: 'balanced',
      hairStyle: 'swept',
      hairColor: '#facc15',
      skinColor: '#f4cbb0',
      eyeColor: '#2563eb',
      armorStyle: 'sovereign_plate',
      primaryColor: '#f8fafc',
      secondaryColor: '#eab308',
      accentColor: '#dc2626',
      headgear: 'none',
      backAccessory: 'cape',
    },
  },
  {
    id: 'sora',
    name: 'Sora',
    title: 'Horizon Wanderer',
    role: 'Sky Explorer',
    starterWeaponId: 'iron_starter_blade',
    statBonuses: { hp: 30, atk: 4, def: 3, crit: 0.05, speed: 0.07, sp: 15 },
    bio: 'Free-spirited adventurer seeking hidden lake islands and ancient relics.',
    avatar: {
      presetId: 'sora',
      displayName: 'Sora',
      bodyBuild: 'balanced',
      hairStyle: 'messy',
      hairColor: '#8b4513',
      skinColor: '#f4cbb0',
      eyeColor: '#0284c7',
      armorStyle: 'ranger_tunic',
      primaryColor: '#0284c7',
      secondaryColor: '#1e293b',
      accentColor: '#38bdf8',
      headgear: 'bandana',
      backAccessory: 'scarf',
    },
  },
];

export const PRESETS_BY_ID: Record<string, CharacterPreset> = Object.fromEntries(
  CHARACTER_PRESETS.map((c) => [c.id, c])
);
