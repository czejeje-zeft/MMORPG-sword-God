import './styles/main.css';
import { Engine, QualityPreset } from './core/Engine';
import { CollisionWorld } from './core/SpatialGrid';
import { createMaterialBank } from './world/ProceduralTextures';
import { buildWorldEnvironment } from './world/WorldBuilder';
import { WorldInteractable, buildWorldArchitecture } from './world/Buildings';
import { buildFoliageInstancer } from './world/FoliageInstancer';
import {
  AvatarConfig,
  CHARACTER_PRESETS,
  CharacterPreset,
  PRESETS_BY_ID,
} from './data/characters';
import { RARITY_COLORS } from './data/weapons';
import { PlayerController } from './entities/PlayerController';
import { AIAdventurerManager } from './entities/AIAdventurer';
import { MonsterManager } from './entities/MonsterEntity';
import { LootAndVfxManager } from './entities/LootDrop';
import { CONSUMABLES, InventorySystem } from './systems/InventorySystem';
import { CombatSystem } from './systems/CombatSystem';
import { TitleScreenUI } from './ui/TitleScreenUI';
import { AvatarStudioUI } from './ui/AvatarStudioUI';
import { HudManager } from './ui/HudManager';
import { PanelTab, PanelsUI } from './ui/PanelsUI';

const SAVE_KEY = 'sword_god_save_v2';

const viewport = document.getElementById('viewport')!;
const uiLayer = document.getElementById('ui-layer')!;

const engine = new Engine(viewport);
const collisions = new CollisionWorld();
const materials = createMaterialBank();
const worldEnv = buildWorldEnvironment(engine, materials);
const architecture = buildWorldArchitecture(engine.scene, collisions, materials);
const foliage = buildFoliageInstancer(engine.scene, collisions, materials);

const lootManager = new LootAndVfxManager(engine.scene);
const monsterManager = new MonsterManager(engine.scene);

let player: PlayerController | null = null;
let aiManager: AIAdventurerManager | null = null;
let inventory: InventorySystem | null = null;
let combat: CombatSystem | null = null;
let hud: HudManager | null = null;
let panels: PanelsUI | null = null;

let currentAvatar: AvatarConfig = { ...CHARACTER_PRESETS[0].avatar };
let currentPreset: CharacterPreset = CHARACTER_PRESETS[0];
let nearestInteractable: WorldInteractable | null = null;
let activeStudio: AvatarStudioUI | null = null;

function pushLog(text: string, color = '#e2e8f0'): void {
  hud?.pushLog(text, color);
}

function saveProgress(): void {
  if (!inventory) return;
  localStorage.setItem(
    SAVE_KEY,
    JSON.stringify({
      avatar: currentAvatar,
      inventory: inventory.serialize(),
    })
  );
}

function rebuildPlayerGear(): void {
  if (!player || !inventory) return;
  player.rebuildVisuals(
    currentAvatar,
    inventory.getMainWeaponDef(),
    inventory.getOffhandWeaponDef(),
    inventory.getEquippedArtifactDefs()
  );
}

function refreshPartyPanel(): void {
  if (!hud || !aiManager) return;
  const party = aiManager.getPartyMembers();
  const candidates = aiManager.actors.slice(0, 4);
  hud.partyEl.innerHTML = `
    <div style="font-weight:700;color:#7dd3fc;margin-bottom:5px;">
      Party (${party.length}/2) · [R] Switch!
    </div>
    <div style="display:flex;flex-direction:column;gap:4px;">
      ${candidates
        .map(
          (c) => `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span>${c.inParty ? '★ ' : ''}${c.preset.name} <small style="color:#94a3b8">Lv.${c.level}</small></span>
            <button class="sao-btn" style="padding:2px 7px;font-size:11px;" data-ai-id="${c.id}">
              ${c.inParty ? 'Leave' : 'Recruit'}
            </button>
          </div>
        `
        )
        .join('')}
    </div>
  `;
  hud.partyEl.querySelectorAll('button[data-ai-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLButtonElement).dataset.aiId!;
      const res = aiManager!.togglePartyMember(id);
      if (res.reason) pushLog(res.reason, '#fbbf24');
      else if (res.member) {
        pushLog(
          res.joined
            ? `${res.member.preset.name} joined your Party!`
            : `${res.member.preset.name} left the Party.`,
          '#34d399'
        );
      }
      refreshPartyPanel();
    });
  });
}

function useConsumableById(id: string): void {
  if (!inventory || !combat || !player) return;
  const qty = inventory.consumables[id] || 0;
  if (qty <= 0) {
    pushLog(`Out of ${CONSUMABLES[id]?.name || id}!`, '#f87171');
    return;
  }
  const def = CONSUMABLES[id];
  if (!def) return;

  inventory.consumables[id]--;
  if (def.isTeleport) {
    player.teleport(0, 12);
    pushLog('Teleport Crystal activated! Warped to Sword Haven Monument of Life.', '#38bdf8');
  } else {
    const stats = inventory.computeStats();
    combat.hp = Math.min(stats.maxHp, combat.hp + def.healHp);
    combat.sp = Math.min(stats.maxSp, combat.sp + def.healSp);
    combat.spawnFloatingText(`+${def.healHp} HP`, '#34d399', player.pos.x, player.pos.y + 2.1, player.pos.z);
    pushLog(`Used ${def.name}: +${def.healHp} HP, +${def.healSp} SP.`, '#34d399');
  }
}

function useBestHealingPotion(): void {
  if (!inventory) return;
  for (const pid of ['hp_potion_l', 'hp_potion_m', 'hp_potion_s']) {
    if ((inventory.consumables[pid] || 0) > 0) {
      useConsumableById(pid);
      return;
    }
  }
  pushLog('No Healing Potions left! Visit the Merchant Shop.', '#fbbf24');
}

function triggerPartySwitch(): void {
  if (!player || !aiManager || !combat) return;
  const target = combat.lockedTarget && combat.lockedTarget.state !== 'dead' ? combat.lockedTarget : null;
  const tx = target ? target.pos.x : player.pos.x + Math.sin(player.yaw) * 4.5;
  const tz = target ? target.pos.z : player.pos.z + Math.cos(player.yaw) * 4.5;
  const ally = aiManager.triggerPartySwitch(tx, tz);
  if (ally) {
    combat.activateSwitchBuff();
    if (target) {
      const dmg = Math.round(28 + ally.level * 6);
      target.hp = Math.max(0, target.hp - dmg);
      target.state = 'staggered';
      target.stateTimer = 1.2;
      combat.spawnFloatingText(`SWITCH ${dmg}!`, '#38bdf8', target.pos.x, target.pos.y + 2.1, target.pos.z);
    }
    pushLog(`SWITCH! ${ally.preset.name} strikes and boosts your next Sword Skill +35%!`, '#38bdf8');
  } else {
    pushLog('Recruit a Party Ally first or wait for Switch cooldown.', '#fbbf24');
  }
}

function openPanel(tab: PanelTab): void {
  if (!panels || !player) return;
  player.setInputEnabled(false);
  panels.open(tab);
}

function openInGameStudio(): void {
  if (activeStudio || !player || !inventory) return;
  player.setInputEnabled(false);
  activeStudio = new AvatarStudioUI(uiLayer, {
    mode: 'customize',
    initialConfig: currentAvatar,
    onConfirm: (cfg, preset) => {
      currentAvatar = cfg;
      currentPreset = preset;
      inventory!.setPreset(preset);
      rebuildPlayerGear();
      saveProgress();
      pushLog(`Updated Avatar to ${cfg.displayName} (${preset.title})!`, '#34d399');
      activeStudio?.destroy();
      activeStudio = null;
      player?.setInputEnabled(true);
    },
    onCancel: () => {
      activeStudio?.destroy();
      activeStudio = null;
      player?.setInputEnabled(true);
    },
  });
}

function playLinkStartAndEnterWorld(
  cfg: AvatarConfig,
  preset: CharacterPreset,
  hydrateData?: Record<string, unknown>
): void {
  currentAvatar = cfg;
  currentPreset = preset;

  const warp = document.createElement('div');
  warp.className = 'link-start-overlay';
  warp.innerHTML = `<div class="link-rings"></div><div class="link-text">LINK START</div>`;
  uiLayer.appendChild(warp);

  setTimeout(() => {
    warp.remove();
    spawnInWorld(cfg, preset, hydrateData);
  }, 1050);
}

function spawnInWorld(
  cfg: AvatarConfig,
  preset: CharacterPreset,
  hydrateData?: Record<string, unknown>
): void {
  inventory = new InventorySystem(preset);
  if (hydrateData) {
    inventory.hydrate(hydrateData);
  }

  combat = new CombatSystem(
    engine.scene,
    uiLayer,
    inventory,
    lootManager,
    pushLog,
    (mob, isBoss) => {
      if (isBoss) {
        pushLog(`VICTORY! Floor 1 Boss ${mob.def.name} defeated! Check the golden loot drops!`, '#fbbf24');
      } else {
        pushLog(`Defeated Lv.${mob.def.level} ${mob.def.name} (+${mob.def.xpReward} XP)`, '#34d399');
      }
      saveProgress();
    }
  );

  player = new PlayerController(
    engine.scene,
    cfg,
    inventory.getMainWeaponDef(),
    inventory.getOffhandWeaponDef(),
    inventory.getEquippedArtifactDefs(),
    engine.renderer.domElement
  );
  player.setInputEnabled(true);

  aiManager = new AIAdventurerManager(engine.scene, preset.id);

  hud = new HudManager(uiLayer, {
    onUseSkill: (i) => player && combat?.performSwordSkill(i, player, monsterManager),
    onUsePotion: useBestHealingPotion,
    onUseTeleport: () => useConsumableById('tp_crystal'),
    onSwitchAlly: triggerPartySwitch,
    onOpenPanel: openPanel,
    onOpenStudio: openInGameStudio,
    onToggleTime: () => worldEnv.setTimeOfDay(worldEnv.timeOfDay > 0.55 ? 0.42 : 0.72),
    onCycleQuality: () => {
      const presets: QualityPreset[] = ['low', 'medium', 'high'];
      const next = presets[(presets.indexOf(engine.getQuality()) + 1) % presets.length];
      engine.setQuality(next);
      foliage.setQuality(next);
      return next;
    },
    onToggleCamLock: () => player?.togglePointerLock(),
  });

  panels = new PanelsUI(uiLayer, inventory, {
    onEquipChanged: () => {
      rebuildPlayerGear();
      saveProgress();
    },
    onUseConsumable: useConsumableById,
    onFastTravel: (x, z, label) => {
      player?.teleport(x, z);
      pushLog(`Waystone Warp: ${label}`, '#38bdf8');
    },
    onClose: () => player?.setInputEnabled(true),
    onLog: pushLog,
  });

  refreshPartyPanel();
  saveProgress();

  (window as unknown as Record<string, unknown>).__sgDebug = () => ({
    x: player?.pos.x,
    y: player?.pos.y,
    z: player?.pos.z,
    swimming: player?.swimming,
    isDead: combat?.isDead,
    sp: combat?.sp,
    hp: combat?.hp,
    cds: combat?.skillCooldowns,
    locked: combat?.lockedTarget?.def.name || null,
    activeStudio: Boolean(activeStudio),
    panelOpen: Boolean(panels?.isOpen()),
    nearMobs: monsterManager.monsters.filter((m) => player && m.pos.distanceTo(player.pos) < 30).map((m) => ({
      name: m.def.name,
      dist: Math.round(m.pos.distanceTo(player!.pos)),
      hp: m.hp,
    })),
  });

  // Disable right-click browser menu on game canvas so RMB Guard/Parry works smoothly
  engine.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  // Mouse Attack & Guard
  engine.renderer.domElement.addEventListener('pointerdown', (e) => {
    if (!player || !combat || activeStudio || panels?.isOpen()) return;
    if (e.button === 0 && !e.shiftKey) {
      combat.performLightAttack(player, monsterManager);
    } else if (e.button === 2) {
      combat.setGuarding(true, player);
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 2 && player && combat) {
      combat.setGuarding(false, player);
    }
  });

  pushLog(`Welcome to Sword Haven, ${cfg.displayName}!`, '#38bdf8');
  pushLog('Cross East Bridge to fight Lv.1-4 Boars & Wolves, or press [M] for World Map!', '#cbd5e1');
}

// Keyboard Combat & Menu Bindings
window.addEventListener('keydown', (e) => {
  if (!player || !combat || !inventory) return;
  if (e.code === 'Escape') {
    if (panels?.isOpen()) panels.close();
    return;
  }
  if (activeStudio || panels?.isOpen()) return;

  if (e.code === 'KeyJ') combat.performLightAttack(player, monsterManager);
  else if (e.code === 'KeyK') combat.setGuarding(true, player);
  else if (e.code === 'Digit1') combat.performSwordSkill(0, player, monsterManager);
  else if (e.code === 'Digit2') combat.performSwordSkill(1, player, monsterManager);
  else if (e.code === 'Digit3') combat.performSwordSkill(2, player, monsterManager);
  else if (e.code === 'Digit4') combat.performSwordSkill(3, player, monsterManager);
  else if (e.code === 'Digit5') useBestHealingPotion();
  else if (e.code === 'Digit6') useConsumableById('tp_crystal');
  else if (e.code === 'Tab' || e.code === 'KeyT') {
    e.preventDefault();
    combat.cycleLockTarget(player, monsterManager);
  } else if (e.code === 'KeyR') triggerPartySwitch();
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (combat.stamina >= 18 && player.triggerDodge(true)) {
      combat.stamina -= 18;
    }
  } else if (e.code === 'KeyI') openPanel('inventory');
  else if (e.code === 'KeyM') openPanel('map');
  else if (e.code === 'KeyL') openPanel('quests');
  else if (e.code === 'KeyC') openInGameStudio();
  else if (e.code === 'KeyV') player.togglePointerLock();
  else if (e.code === 'KeyF') {
    // Priority 1: Pick up nearby 3D Weapon / Artifact / Material Loot
    const picked = lootManager.pickupNearest(player.pos.x, player.pos.z, inventory);
    if (picked) {
      pushLog(`Looted: ${picked.label}!`, RARITY_COLORS[picked.rarity]);
      saveProgress();
      return;
    }
    // Priority 2: Interact with World Building / NPC
    if (nearestInteractable) {
      if (nearestInteractable.action === 'wardrobe_mirror') openInGameStudio();
      else if (nearestInteractable.action === 'blacksmith') openPanel('forge');
      else if (nearestInteractable.action === 'merchant') openPanel('shop');
      else if (nearestInteractable.action === 'house_chest') openPanel('house');
      else if (nearestInteractable.action === 'waystone') openPanel('map');
      else if (nearestInteractable.action === 'guild_board') openPanel('quests');
      else if (nearestInteractable.action === 'bed_rest' || nearestInteractable.action === 'fountain_heal') {
        combat.fullRestore();
        saveProgress();
        pushLog(`${nearestInteractable.label} — Full HP/SP restored & Progress Saved!`, '#34d399');
      }
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyK' && player && combat) {
    combat.setGuarding(false, player);
  }
});

// Boot Title Screen
let savedPayload: { avatar?: AvatarConfig; inventory?: Record<string, unknown> } | null = null;
const rawSave = localStorage.getItem(SAVE_KEY);
if (rawSave) {
  try {
    savedPayload = JSON.parse(rawSave);
  } catch {
    savedPayload = null;
  }
}

const titleUI = new TitleScreenUI(uiLayer, {
  hasSave: Boolean(savedPayload?.avatar),
  onContinue: () => {
    titleUI.destroy();
    const cfg = savedPayload!.avatar!;
    const preset = PRESETS_BY_ID[cfg.presetId] || CHARACTER_PRESETS[0];
    playLinkStartAndEnterWorld(cfg, preset, savedPayload!.inventory);
  },
  onNewGame: () => {
    titleUI.destroy();
    activeStudio = new AvatarStudioUI(uiLayer, {
      mode: 'create',
      onConfirm: (cfg, preset) => {
        activeStudio?.destroy();
        activeStudio = null;
        playLinkStartAndEnterWorld(cfg, preset);
      },
    });
  },
});

// Main 60 FPS Render & Simulation Loop
let lastTime = performance.now();
let elapsed = 0;
let titleYaw = 0.25;

function tick(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (player && combat && inventory && hud) {
    const stats = inventory.computeStats();
    player.update(dt, engine.camera, collisions, stats.moveSpeed, stats.swimSpeed, combat.isDead);
    aiManager?.update(dt, player.pos, player.yaw, collisions);

    monsterManager.update(
      dt,
      player.pos,
      combat.isDead,
      collisions,
      (mob) => combat!.handleMonsterStrike(mob, player!),
      (boss) => {
        pushLog(`${boss.def.name} enters PHASE 3! Draws glowing Nodachi Katana!`, '#ef4444');
      }
    );

    combat.update(dt, player, engine.camera);
    lootManager.update(dt, player.pos, inventory, (autoItem) => {
      pushLog(`+${autoItem.label}`, '#fbbf24');
    });

    worldEnv.update(dt, player.pos.x, player.pos.y, player.pos.z);

    // Check Ground Loot or Building Prompt
    const nearbyLoot = lootManager.drops.find(
      (d) => Math.hypot(d.x - player!.pos.x, d.z - player!.pos.z) < 3.0
    );
    let bestInter: WorldInteractable | null = null;
    let bestD = Infinity;
    for (const inter of architecture.interactables) {
      const d = Math.hypot(player.pos.x - inter.x, player.pos.z - inter.z);
      if (d <= inter.radius && d < bestD) {
        bestInter = inter;
        bestD = d;
      }
    }
    nearestInteractable = bestInter;

    if (nearbyLoot) {
      hud.promptEl.style.display = 'block';
      hud.promptEl.textContent = `[F] Pick Up: ${nearbyLoot.label}`;
    } else if (bestInter) {
      hud.promptEl.style.display = 'block';
      hud.promptEl.textContent = `[F] ${bestInter.label}`;
    } else {
      hud.promptEl.style.display = 'none';
    }

    hud.update(
      dt,
      currentAvatar.displayName,
      currentPreset.role,
      player.pos.x,
      player.pos.z,
      player.yaw,
      inventory,
      combat,
      monsterManager,
      lootManager.drops,
      aiManager?.actors || []
    );

    const st = engine.getStats();
    hud.perfEl.textContent = `${st.fps} FPS | ${st.drawCalls} Draws`;
  } else {
    titleYaw += dt * 0.16;
    engine.camera.position.set(Math.sin(titleYaw) * 30, 14, Math.cos(titleYaw) * 30);
    engine.camera.lookAt(0, 6.5, 0);
    worldEnv.update(dt, 0, 5, 0);
  }

  architecture.update(dt, elapsed);
  foliage.update(elapsed);
  engine.tickFps(dt);
  engine.render();

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
