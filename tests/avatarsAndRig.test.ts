import { describe, expect, it } from 'vitest';
import { CHARACTER_PRESETS } from '../src/data/characters';
import { WEAPONS, getSkillsForWeapon } from '../src/data/weapons';
import { ARTIFACTS } from '../src/data/artifacts';

describe('Schedule 2: Character Presets, Weapons & Artifacts Catalog', () => {
  it('provides at least 10 unique playable character presets (12 total)', () => {
    expect(CHARACTER_PRESETS.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(CHARACTER_PRESETS.map((c) => c.id));
    expect(ids.size).toBe(CHARACTER_PRESETS.length);
  });

  it('includes 18 distinct weapons and 12 distinct artifacts', () => {
    expect(WEAPONS.length).toBe(18);
    expect(new Set(WEAPONS.map((w) => w.id)).size).toBe(18);

    expect(ARTIFACTS.length).toBe(12);
    expect(new Set(ARTIFACTS.map((a) => a.id)).size).toBe(12);
  });

  it('grants 7 ergonomic Skills + Ultimate per weapon category and unlocks Starburst Stream in Dual-Wield', () => {
    const swordSkills = getSkillsForWeapon('sword_1h', false);
    expect(swordSkills.length).toBe(7);

    const dualSkills = getSkillsForWeapon('sword_1h', true);
    expect(dualSkills.length).toBe(7);
    expect(dualSkills.some((s) => s.id === 'starburst_stream')).toBe(true);
  });
});
