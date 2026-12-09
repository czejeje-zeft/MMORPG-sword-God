import { describe, expect, it } from 'vitest';
import { MONSTERS } from '../src/data/monsters';
import { CHARACTER_PRESETS } from '../src/data/characters';
import { InventorySystem } from '../src/systems/InventorySystem';
import { WEAPONS_BY_ID } from '../src/data/weapons';

describe('Schedule 3: 24-Monster Bestiary, Blacksmith Forge, Dual-Wield & Artifacts', () => {
  it('provides at least 20 distinct monster species (24 total) including Illfang Floor Boss', () => {
    expect(MONSTERS.length).toBeGreaterThanOrEqual(24);
    const ids = new Set(MONSTERS.map((m) => m.id));
    expect(ids.size).toBe(MONSTERS.length);
    const boss = MONSTERS.find((m) => m.id === 'illfang_kobold_lord');
    expect(boss?.tier).toBe('boss');
    expect(boss?.maxHp).toBe(5400);
  });

  it('scales weapon ATK on Blacksmith upgrades +1..+10 and respects resource checks', () => {
    const inv = new InventorySystem(CHARACTER_PRESETS[0]);
    const main = inv.getMainWeaponOwned();
    const atk0 = inv.getWeaponEffectiveAtk(main);

    inv.col = 500;
    inv.addMaterial('iron_ore', 5);
    const upRes = inv.upgradeWeapon(main.uid);
    expect(upRes.ok).toBe(true);
    expect(main.upgradeLevel).toBe(1);
    expect(inv.getWeaponEffectiveAtk(main)).toBeGreaterThan(atk0);
  });

  it('unlocks Dual Blades when owning Elucidator + Dark Repulser or reaching Level 10', () => {
    const inv = new InventorySystem(CHARACTER_PRESETS[0]);
    const extraBlade = inv.addWeapon('annealed_iron_blade', 0);
    expect(inv.isDualBladesUnlocked()).toBe(false);
    expect(inv.equipWeapon(extraBlade.uid, 'offhand').ok).toBe(false);

    // Unlock via Elucidator + Dark Repulser
    const elu = inv.addWeapon('elucidator', 0);
    const dark = inv.addWeapon('dark_repulser', 0);
    expect(inv.isDualBladesUnlocked()).toBe(true);
    expect(inv.equipWeapon(elu.uid, 'main').ok).toBe(true);
    expect(inv.equipWeapon(dark.uid, 'offhand').ok).toBe(true);
    expect(inv.computeStats().isDualWield).toBe(true);
  });

  it('applies Artifact passive stats and Phoenix Tear / Thunderclap tags', () => {
    const inv = new InventorySystem(CHARACTER_PRESETS[1]);
    const baseHp = inv.computeStats().maxHp;
    inv.addArtifact('phoenix_tear');
    inv.addArtifact('thunderclap_signet');
    inv.equipArtifact('phoenix_tear', 0);
    inv.equipArtifact('thunderclap_signet', 1);

    const stats = inv.computeStats();
    expect(stats.maxHp).toBeGreaterThan(baseHp);
    expect(stats.hasPhoenixRevive).toBe(true);
    expect(stats.hasThunderArc).toBe(true);
    expect(WEAPONS_BY_ID['elucidator']).toBeDefined();
  });

  it('persists House Chest weapons and artifacts cleanly across serialize and hydrate', () => {
    const inv = new InventorySystem(CHARACTER_PRESETS[0]);
    const extra = inv.addWeapon('lambent_light', 3);
    inv.houseWeapons.push(extra);
    inv.houseArtifacts.push('crystal_of_the_lake');

    const saved = JSON.parse(JSON.stringify(inv.serialize()));
    const restored = new InventorySystem(CHARACTER_PRESETS[0]);
    restored.hydrate(saved);

    expect(restored.houseWeapons.length).toBe(1);
    expect(restored.houseWeapons[0].weaponId).toBe('lambent_light');
    expect(restored.houseWeapons[0].upgradeLevel).toBe(3);
    expect(restored.houseArtifacts).toContain('crystal_of_the_lake');
  });
});
