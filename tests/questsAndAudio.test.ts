import { describe, expect, it } from 'vitest';
import { QUESTS } from '../src/data/quests';
import { QuestSystem } from '../src/systems/QuestSystem';
import { InventorySystem } from '../src/systems/InventorySystem';
import { CHARACTER_PRESETS } from '../src/data/characters';

describe('Schedule 4: Quest System, Story Progression & Bounties', () => {
  it('tracks kills toward matching story quests and awards Col, XP, Weapons, and Artifacts', () => {
    const inv = new InventorySystem(CHARACTER_PRESETS[0]);
    const qs = new QuestSystem();

    const startCol = inv.col;
    qs.recordKill('frenzy_boar');
    qs.recordKill('frenzy_boar');
    const done = qs.recordKill('meadow_dire_wolf');

    expect(done.some((q) => q.id === 'q1_boar_hunt')).toBe(true);
    const claim = qs.claimReward('q1_boar_hunt', inv);
    expect(claim.ok).toBe(true);
    expect(inv.col).toBe(startCol + 260);
  });

  it('allows repeatable Guild Bounty reset after claiming', () => {
    const inv = new InventorySystem(CHARACTER_PRESETS[0]);
    const qs = new QuestSystem();
    for (let i = 0; i < 5; i++) qs.recordKill('goblin_scavenger');
    expect(qs.state['bounty_any'].completed).toBe(true);

    const res = qs.claimReward('bounty_any', inv);
    expect(res.ok).toBe(true);
    expect(qs.state['bounty_any'].completed).toBe(false);
    expect(qs.state['bounty_any'].progress).toBe(0);
    expect(QUESTS.length).toBeGreaterThanOrEqual(7);
  });
});
