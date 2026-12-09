export interface QuestDef {
  id: string;
  title: string;
  giver: string;
  description: string;
  targetMonsterIds: string[]; // matches if monster.def.id in list (empty = any monster)
  requiredCount: number;
  rewardCol: number;
  rewardXp: number;
  rewardWeaponId?: string;
  rewardArtifactId?: string;
  rewardConsumableId?: string;
  rewardQty?: number;
  repeatable?: boolean;
}

export const QUESTS: QuestDef[] = [
  {
    id: 'q1_boar_hunt',
    title: 'First Steps Beyond Sword Haven',
    giver: 'Guild Commander',
    description: 'Cross the East Stone Bridge into Emerald Meadows and defeat 3 Frenzy Boars or Wolves.',
    targetMonsterIds: ['frenzy_boar', 'meadow_dire_wolf'],
    requiredCount: 3,
    rewardCol: 260,
    rewardXp: 160,
    rewardConsumableId: 'hp_potion_s',
    rewardQty: 3,
  },
  {
    id: 'q2_meadow_pack',
    title: 'Clear the Road to Whispering Forest',
    giver: 'Scout Argo',
    description: 'Defeat 5 Monsters across Emerald Meadows (Stags, Nepenthes, or Goblins).',
    targetMonsterIds: ['horned_stag', 'little_nepenthes', 'goblin_scavenger', 'meadow_dire_wolf'],
    requiredCount: 5,
    rewardCol: 480,
    rewardXp: 320,
    rewardWeaponId: 'annealed_iron_blade',
    rewardArtifactId: 'heart_of_aincrad',
  },
  {
    id: 'q3_forest_threat',
    title: 'Guardians of the Whispering Pine',
    giver: 'Lisbeth (Blacksmith)',
    description: 'Hunt 6 Forest monsters (Shadow Lynx, Treants, Spiders, Kobolds, Bears, or Wraiths).',
    targetMonsterIds: ['shadow_lynx', 'treant_sapling', 'venom_spider', 'kobold_sentinel', 'mossback_bear', 'mist_wraith'],
    requiredCount: 6,
    rewardCol: 750,
    rewardXp: 580,
    rewardConsumableId: 'tp_crystal',
    rewardQty: 3,
  },
  {
    id: 'q4_nepenthes_queen',
    title: 'The Toxic Bloom (Forest Mini-Boss)',
    giver: 'Guild Commander',
    description: 'Track down and slay the Forest Mini-Boss Nepenthes Queen in deep western Whispering Forest.',
    targetMonsterIds: ['nepenthes_queen'],
    requiredCount: 1,
    rewardCol: 1200,
    rewardXp: 900,
    rewardArtifactId: 'forest_spirit_core',
  },
  {
    id: 'q5_frost_sentinel',
    title: 'Shattered Sanctum (Ruins Mini-Boss)',
    giver: 'Crystal Lake Researcher',
    description: 'Cross Crystal Lake or South Ruins and defeat Nicholas the Frost Sentinel.',
    targetMonsterIds: ['nicholas_frost'],
    requiredCount: 1,
    rewardCol: 1850,
    rewardXp: 1500,
    rewardWeaponId: 'lambent_light',
  },
  {
    id: 'q6_floor1_boss',
    title: 'Conquer Floor 1 — Illfang the Kobold Lord',
    giver: 'Aincrad Liberation Vanguard',
    description: 'Ascend the Northern Highlands to the Grand Citadel (0, -205) and defeat Illfang the Kobold Lord!',
    targetMonsterIds: ['illfang_kobold_lord'],
    requiredCount: 1,
    rewardCol: 4000,
    rewardXp: 3500,
    rewardArtifactId: 'sovereign_crown_fragment',
  },
  {
    id: 'bounty_any',
    title: '[Repeatable Bounty] Aincrad Monster Cull',
    giver: 'Guild Quest Board',
    description: 'Defeat any 5 monsters anywhere on Floor 1 for recurring Col, XP, and Potion supplies.',
    targetMonsterIds: [],
    requiredCount: 5,
    rewardCol: 320,
    rewardXp: 240,
    rewardConsumableId: 'hp_potion_m',
    rewardQty: 2,
    repeatable: true,
  },
];
