import './styles/main.css';
import { Engine, QualityPreset } from './core/Engine';
import { CollisionWorld } from './core/SpatialGrid';
import { AudioSystem } from './core/AudioSystem';
import { createMaterialBank } from './world/ProceduralTextures';
import { buildWorldEnvironment } from './world/WorldBuilder';
import { WorldInteractable, buildWorldArchitecture } from './world/Buildings';
import { buildFoliageInstancer } from './world/FoliageInstancer';
import { WorldObjectivesManager } from './world/WorldObjectives';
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
import { QuestProgress, QuestSystem } from './systems/QuestSystem';
import { MultiplayerClient } from './systems/MultiplayerClient';
import { TitleScreenUI } from './ui/TitleScreenUI';
import { AvatarStudioUI } from './ui/AvatarStudioUI';
import { HudManager } from './ui/HudManager';
import { PanelTab, PanelsUI } from './ui/PanelsUI';

const SAVE_KEY = 'sword_god_save_v4';

const viewport = document.getElementById('viewport')!;
const uiLayer = document.getElementById('ui-layer')!;

const engine = new Engine(viewport);
const collisions = new CollisionWorld();
const audio = new AudioSystem();
const materials = createMaterialBank();
const worldEnv = buildWorldEnvironment(engine, materials);
const architecture = buildWorldArchitecture(engine.scene, collisions, materials);
const foliage = buildFoliageInstancer(engine.scene, collisions, materials);
const worldObjectives = new WorldObjectivesManager(engine.scene);

const lootManager = new LootAndVfxManager(engine.scene);
const monsterManager = new MonsterManager(engine.scene);
const questSystem = new QuestSystem();

let player: PlayerController | null = null;
let aiManager: AIAdventurerManager | null = null;
let inventory: InventorySystem | null = null;
let combat: CombatSystem | null = null;
let hud: HudManager | null = null;
let panels: PanelsUI | null = null;
let mpClient: MultiplayerClient | null = null;

let currentAvatar: AvatarConfig = { ...CHARACTER_PRESETS[0].avatar };
let currentPreset: CharacterPreset = CHARACTER_PRESETS[0];
let nearestInteractable: WorldInteractable | null = null;
let activeStudio: AvatarStudioUI | null = null;
let aiChatTimer = 22;

function pushLog(text: string, color = '#e2e8f0'): void {
  hud?.pushLog(text, color);
}

function showVictoryBanner(bossName: string): void {
  const banner = document.createElement('div');
  banner.className = 'sao-panel victory-banner';
  banner.innerHTML = `
    <div style="color:var(--accent-amber);font-family:var(--font-display);font-size:26px;letter-spacing:0.12em;">
      CONGRATULATIONS!
    </div>
    <div style="font-size:15px;margin-top:6px;">
      Floor 1 Boss <b>${bossName}</b> Defeated — Last Attack Bonus Awarded!
    </div>
    <div style="font-size:12px;color:var(--text-dim);margin-top:8px;">
      Floor 1 Liberated! Continue exploring Aethelgard, collecting Relics, and mastering Dual Blades!
    </div>
  `;
  uiLayer.appendChild(banner);
  setTimeout(() => banner.remove(), 5500);
}

function saveProgress(): void {
  if (!inventory) return;
  localStorage.setItem(
    SAVE_KEY,
    JSON.stringify({
      avatar: currentAvatar,
      inventory: inventory.serialize(),
      quests: questSystem.serialize(),
      objectives: worldObjectives.serialize(),
    })
  );
}

function rebuildPlayerGear(): void {
  if (!player || !inventory) return;
  const mainOwned = inventory.getMainWeaponOwned();
  const offOwned = inventory.getOffhandWeaponOwned();
  player.rebuildVisuals(
    currentAvatar,
    inventory.getMainWeaponDef(),
    inventory.getOffhandWeaponDef(),
    inventory.getEquippedArtifactDefs(),
    mainOwned.upgradeLevel,
    offOwned?.upgradeLevel || 0
  );
  const bestWep = inventory.getBestCollectedWeapon();
  const bestOwned = [...inventory.bagWeapons, ...inventory.houseWeapons]
    .filter((w) => w.weaponId === bestWep.id)
    .sort((a, b) => b.upgradeLevel - a.upgradeLevel)[0];
  architecture.updateTrophyWeapon(bestWep, bestOwned?.upgradeLevel || 0);
}

function refreshPartyPanel(): void {
  if (!hud || !aiManager) return;
  const party = aiManager.getPartyMembers();
  const candidates = aiManager.actors.slice(0, 4);
  hud.partyEl.innerHTML = `
    <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;">
      Active Party (${party.length}/2) · Triggers with Skill [3]
    </div>
    <div style="display:flex;flex-direction:column;gap:4px;">
      ${candidates
        .map(
          (c) => `
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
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
    combat.lockedTarget = null;
    combat.lastDamagedTarget = null;
    audio.playLoot();
    pushLog('Teleport Crystal: Warped to Sword Haven Monument of Life.', '#38bdf8');
  } else {
    const stats = inventory.computeStats();
    combat.hp = Math.min(stats.maxHp, combat.hp + def.healHp);
    combat.sp = Math.min(stats.maxSp, combat.sp + def.healSp);
    audio.playLoot();
    combat.spawnFloatingText(`+${def.healHp} HP`, '#34d399', player.pos.x, player.pos.y + 2.1, player.pos.z);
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
  const fwd = player.getForwardXZ();
  const tx = target ? target.pos.x : player.pos.x + fwd.x * 4.5;
  const tz = target ? target.pos.z : player.pos.z + fwd.z * 4.5;
  const ally = aiManager.triggerPartySwitch(tx, tz);
  if (ally) {
    combat.activateSwitchBuff();
    if (target) {
      const dmg = Math.round(32 + ally.level * 7);
      target.hp = Math.max(0, target.hp - dmg);
      target.state = 'staggered';
      target.stateTimer = 1.4;
      combat.spawnFloatingText(`SWITCH ${dmg}!`, '#38bdf8', target.pos.x, target.pos.y + 2.1, target.pos.z);
    }
    pushLog(`SWITCH! ${ally.preset.name} strikes & boosts next skill +35%!`, '#38bdf8');
  }
}

function openPanel(tab: PanelTab): void {
  if (!panels || !player) return;
  hud?.closeDrawer();
  player.setInputEnabled(false);
  panels.open(tab);
}

function openInGameStudio(): void {
  if (activeStudio || !player || !inventory) return;
  hud?.closeDrawer();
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
  hydrateInv?: Record<string, unknown>,
  hydrateQuests?: Record<string, QuestProgress>,
  hydrateObj?: ReturnType<WorldObjectivesManager['serialize']>
): void {
  currentAvatar = cfg;
  currentPreset = preset;

  const warp = document.createElement('div');
  warp.className = 'link-start-overlay';
  warp.innerHTML = `<div class="link-rings"></div><div class="link-text">LINK START</div>`;
  uiLayer.appendChild(warp);

  setTimeout(() => {
    warp.remove();
    spawnInWorld(cfg, preset, hydrateInv, hydrateQuests, hydrateObj);
  }, 1050);
}

function syncHudImmediate(): void {
  if (!player || !combat || !inventory || !hud) return;
  const obj = worldObjectives.getNextObjective(player.pos.x, player.pos.z);
  hud.update(
    0,
    currentAvatar.displayName,
    currentPreset.role,
    player.pos.x,
    player.pos.z,
    player.lookYaw,
    inventory,
    combat,
    monsterManager,
    lootManager.drops,
    aiManager?.actors || [],
    obj,
    worldObjectives.seals
  );
}

function spawnInWorld(
  cfg: AvatarConfig,
  preset: CharacterPreset,
  hydrateInv?: Record<string, unknown>,
  hydrateQuests?: Record<string, QuestProgress>,
  hydrateObj?: ReturnType<WorldObjectivesManager['serialize']>
): void {
  inventory = new InventorySystem(preset);
  if (hydrateInv) inventory.hydrate(hydrateInv);
  if (hydrateQuests) questSystem.hydrate(hydrateQuests);
  if (hydrateObj) worldObjectives.hydrate(hydrateObj);

  combat = new CombatSystem(
    engine.scene,
    uiLayer,
    inventory,
    lootManager,
    pushLog,
    (mob, isBoss) => {
      const newlyDone = questSystem.recordKill(mob.def.id);
      for (const q of newlyDone) {
        pushLog(`Quest Ready: "${q.title}" — Claim in Quests!`, '#fbbf24');
      }
      const sealMsgs = worldObjectives.recordBiomeKill(mob.def.biome, inventory!);
      for (const sm of sealMsgs) {
        audio.playLevelUp();
        pushLog(sm, '#fbbf24');
      }
      if (isBoss) {
        worldObjectives.bossDefeated = true;
        audio.playLevelUp();
        showVictoryBanner(mob.def.name);
        pushLog(`VICTORY! Floor 1 Boss ${mob.def.name} defeated!`, '#fbbf24');
      } else {
        pushLog(`Defeated Lv.${mob.def.level} ${mob.def.name} (+${mob.def.xpReward} XP)`, '#34d399');
      }
      saveProgress();
    },
    (sfx) => {
      if (sfx === 'slash') audio.playSlash(false);
      else if (sfx === 'skill') audio.playSlash(true);
      else if (sfx === 'parry') audio.playParry();
      else if (sfx === 'levelup') audio.playLevelUp();
    },
    triggerPartySwitch
  );

  const mainOwned = inventory.getMainWeaponOwned();
  const offOwned = inventory.getOffhandWeaponOwned();
  player = new PlayerController(
    engine.scene,
    engine.camera,
    cfg,
    inventory.getMainWeaponDef(),
    inventory.getOffhandWeaponDef(),
    inventory.getEquippedArtifactDefs(),
    engine.renderer.domElement,
    mainOwned.upgradeLevel,
    offOwned?.upgradeLevel || 0
  );
  player.setInputEnabled(true);

  const bestWep = inventory.getBestCollectedWeapon();
  const bestOwned = [...inventory.bagWeapons, ...inventory.houseWeapons]
    .filter((w) => w.weaponId === bestWep.id)
    .sort((a, b) => b.upgradeLevel - a.upgradeLevel)[0];
  architecture.updateTrophyWeapon(bestWep, bestOwned?.upgradeLevel || 0);

  player.onQuickAttack = () => {
    if (!player || !combat || activeStudio || panels?.isOpen()) return;
    combat.performLightAttack(player, monsterManager);
  };
  player.onGuardChange = (guarding) => {
    if (!player || !combat || activeStudio || panels?.isOpen()) return;
    combat.setGuarding(guarding, player);
  };
  player.onCameraModeChange = (mode) => {
    hud?.syncCameraMode(mode);
  };

  aiManager = new AIAdventurerManager(engine.scene, preset.id);

  mpClient = new MultiplayerClient(engine.scene, (sender, text) => {
    pushLog(`[MP] ${sender}: ${text}`, '#7dd3fc');
  });
  mpClient.connect(
    cfg,
    inventory.getMainWeaponDef().id,
    inventory.level,
    player.pos.x,
    player.pos.y,
    player.pos.z
  );

  hud = new HudManager(uiLayer, {
    onUseSkill: (i) => player && combat?.performSwordSkill(i, player, monsterManager),
    onUsePotion: useBestHealingPotion,
    onUseTeleport: () => useConsumableById('tp_crystal'),
    onOpenPanel: openPanel,
    onOpenStudio: openInGameStudio,
    onToggleCamMode: () => (player ? player.toggleCameraMode() : 'tpp'),
    onToggleTime: () => worldEnv.setTimeOfDay(worldEnv.timeOfDay > 0.55 ? 0.42 : 0.72),
    onCycleQuality: () => {
      const presets: QualityPreset[] = ['low', 'medium', 'high'];
      const next = presets[(presets.indexOf(engine.getQuality()) + 1) % presets.length];
      engine.setQuality(next);
      foliage.setQuality(next);
      return next;
    },
    onToggleCamLock: () => player?.togglePointerLock(),
    onToggleMute: () => audio.toggleMute(),
    onSendChat: (text) => {
      pushLog(`${currentAvatar.displayName}: ${text}`, '#e0f2fe');
      mpClient?.sendChat(currentAvatar.displayName, text);
    },
    onConnectMp: () => {
      if (!player || !inventory || !mpClient) return;
      mpClient.connect(
        currentAvatar,
        inventory.getMainWeaponDef().id,
        inventory.level,
        player.pos.x,
        player.pos.y,
        player.pos.z,
        true
      );
      pushLog('Connecting to WebSocket MP Server (ws://localhost:3001)...', '#38bdf8');
    },
  });

  panels = new PanelsUI(uiLayer, inventory, {
    onEquipChanged: () => {
      rebuildPlayerGear();
      saveProgress();
    },
    onUseConsumable: useConsumableById,
    onFastTravel: (x, z, label) => {
      player?.teleport(x, z);
      if (combat) {
        combat.lockedTarget = null;
        combat.lastDamagedTarget = null;
      }
      audio.playLoot();
      pushLog(`Waystone Warp: ${label}`, '#38bdf8');
      syncHudImmediate();
    },
    onClose: () => player?.setInputEnabled(true),
    onLog: pushLog,
    getQuestHtml: () => questSystem.renderHtml(),
    onClaimQuestReward: (qid) => {
      const res = questSystem.claimReward(qid, inventory!);
      if (res.ok) {
        audio.playLevelUp();
        pushLog(res.message, '#34d399');
        saveProgress();
      } else {
        pushLog(res.message, '#fbbf24');
      }
    },
  });

  refreshPartyPanel();
  syncHudImmediate();
  saveProgress();

  // Read-only telemetry for debugging & E2E validation
  (window as unknown as Record<string, unknown>).__sgDebug = () => ({
    x: player?.pos.x,
    y: player?.pos.y,
    z: player?.pos.z,
    lookYaw: player?.lookYaw,
    camMode: player?.camMode,
    swimming: player?.swimming,
    isDead: combat?.isDead,
    sp: combat?.sp,
    hp: combat?.hp,
    soul: combat?.soulGauge,
    cds: combat?.skillCooldowns,
    locked: combat?.lockedTarget?.def.name || null,
    sealsBroken: worldObjectives.getBrokenSealCount(),
    chestsOpened: worldObjectives.chests.filter((c) => c.opened).length,
    houseWeapons: inventory?.houseWeapons.length || 0,
    houseArtifacts: inventory?.houseArtifacts.length || 0,
    fps: engine.getStats().fps,
    drawCalls: engine.getStats().drawCalls,
    activeStudio: Boolean(activeStudio),
    panelOpen: Boolean(panels?.isOpen()),
  });

  engine.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  pushLog(`Welcome, ${cfg.displayName}! Drag mouse to look 360° · Scroll or [V] for FPP/TPP.`, '#38bdf8');
}

// Ergonomic Combat, Camera & Menu Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (!player || !combat || !inventory) return;
  if (document.activeElement === hud?.chatInput) return;

  if (e.code === 'Enter' && hud && !activeStudio && !panels?.isOpen()) {
    e.preventDefault();
    hud.chatInput.focus();
    return;
  }
  if (e.code === 'Escape') {
    if (panels?.isOpen()) panels.close();
    else hud?.closeDrawer();
    return;
  }
  if (activeStudio || panels?.isOpen()) return;

  // Easy one-hand combat shortcuts right around WASD!
  if (e.code === 'KeyJ') combat.performLightAttack(player, monsterManager);
  else if (e.code === 'KeyK') combat.setGuarding(true, player);
  else if (e.code === 'KeyQ') combat.performSwordSkill(0, player, monsterManager);
  else if (e.code === 'KeyE') combat.performSwordSkill(1, player, monsterManager);
  else if (e.code === 'KeyR') combat.performSwordSkill(2, player, monsterManager);
  else if (e.code === 'Digit1') combat.performSwordSkill(3, player, monsterManager);
  else if (e.code === 'Digit2') combat.performSwordSkill(4, player, monsterManager);
  else if (e.code === 'Digit3') combat.performSwordSkill(5, player, monsterManager);
  else if (e.code === 'KeyX' || e.code === 'Digit4') combat.performSwordSkill(6, player, monsterManager);
  else if (e.code === 'Digit5') useBestHealingPotion();
  else if (e.code === 'Digit6') useConsumableById('tp_crystal');
  else if (e.code === 'KeyV' || e.code === 'F5') {
    e.preventDefault();
    const m = player.toggleCameraMode();
    hud?.syncCameraMode(m);
  } else if (e.code === 'Tab' || e.code === 'KeyT') {
    e.preventDefault();
    combat.cycleLockTarget(player, monsterManager);
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (combat.stamina >= 16 && player.triggerDodge(true)) {
      combat.stamina -= 16;
    }
  } else if (e.code === 'KeyI') openPanel('inventory');
  else if (e.code === 'KeyM') openPanel('map');
  else if (e.code === 'KeyL') openPanel('quests');
  else if (e.code === 'KeyC') openInGameStudio();
  else if (e.code === 'KeyF') {
    // 1. Open Hidden World Treasure Chest!
    const chestMsg = worldObjectives.tryOpenNearestChest(player.pos.x, player.pos.z, inventory);
    if (chestMsg) {
      audio.playLevelUp();
      lootManager.spawnPolygonShatter(player.pos.x, player.pos.y, player.pos.z, '#fbbf24', 18);
      pushLog(chestMsg, '#fbbf24');
      saveProgress();
      return;
    }
    // 2. Pickup ground loot if just out of magnet range
    const picked = lootManager.pickupNearest(player.pos.x, player.pos.z, inventory, 4.2);
    if (picked) {
      audio.playLoot();
      pushLog(`Looted: ${picked.label}!`, RARITY_COLORS[picked.rarity]);
      saveProgress();
      return;
    }
    // 3. Interact with World Building / NPC
    if (nearestInteractable) {
      if (nearestInteractable.action === 'wardrobe_mirror') openInGameStudio();
      else if (nearestInteractable.action === 'blacksmith') openPanel('forge');
      else if (nearestInteractable.action === 'merchant') openPanel('shop');
      else if (nearestInteractable.action === 'house_chest') openPanel('house');
      else if (nearestInteractable.action === 'waystone') openPanel('map');
      else if (nearestInteractable.action === 'guild_board') openPanel('quests');
      else if (nearestInteractable.action === 'bed_rest' || nearestInteractable.action === 'fountain_heal') {
        combat.fullRestore();
        audio.playLoot();
        saveProgress();
        pushLog(`${nearestInteractable.label} — Full HP/SP Restored & Saved!`, '#34d399');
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
let savedPayload: {
  avatar?: AvatarConfig;
  inventory?: Record<string, unknown>;
  quests?: Record<string, QuestProgress>;
  objectives?: ReturnType<WorldObjectivesManager['serialize']>;
} | null = null;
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
    playLinkStartAndEnterWorld(cfg, preset, savedPayload!.inventory, savedPayload!.quests, savedPayload!.objectives);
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

  // Suspend heavy background 3D world simulation/render while fullscreen Avatar Studio is open!
  if (activeStudio) {
    requestAnimationFrame(tick);
    return;
  }

  if (player && combat && inventory && hud) {
    const stats = inventory.computeStats();
    const moveMult = stats.moveSpeed * combat.getOverdriveSpeedBonus();
    player.update(dt, engine.camera, collisions, moveMult, stats.swimSpeed, combat.isDead);
    const allyTarget =
      combat.lockedTarget && combat.lockedTarget.state !== 'dead'
        ? combat.lockedTarget
        : combat.lastDamagedTarget && combat.lastDamagedTarget.state !== 'dead'
        ? combat.lastDamagedTarget
        : null;
    aiManager?.update(dt, player.pos, player.yaw, collisions, allyTarget, (ally, mob) => {
      combat?.dealAllyDamage(mob, ally.level);
    });

    aiChatTimer -= dt;
    if (aiChatTimer <= 0 && aiManager && aiManager.actors.length > 0) {
      aiChatTimer = 26;
      const speaker = aiManager.actors[Math.floor(Math.random() * aiManager.actors.length)];
      pushLog(`${speaker.preset.name}: ${speaker.chatLine}`, '#94a3b8');
    }

    mpClient?.update(
      dt,
      player.pos.x,
      player.pos.y,
      player.pos.z,
      player.yaw,
      player.animator.getState(),
      inventory.getMainWeaponDef().id,
      inventory.level
    );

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

    combat.update(dt, player, engine.camera, monsterManager);
    lootManager.update(dt, player.pos, inventory, (autoItem) => {
      audio.playLoot();
      pushLog(`+${autoItem.label}`, RARITY_COLORS[autoItem.rarity]);
      saveProgress();
    });

    worldEnv.update(dt, player.pos.x, player.pos.y, player.pos.z);
    worldObjectives.update(dt, elapsed);

    const nearbyChest = worldObjectives.getNearestClosedChest(player.pos.x, player.pos.z);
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

    if (nearbyChest) {
      hud.promptEl.style.display = 'block';
      hud.promptEl.textContent = `[F] Open ${nearbyChest.label}`;
    } else if (bestInter) {
      hud.promptEl.style.display = 'block';
      hud.promptEl.textContent = `[F] ${bestInter.label}`;
    } else {
      hud.promptEl.style.display = 'none';
    }

    const obj = worldObjectives.getNextObjective(player.pos.x, player.pos.z);
    hud.update(
      dt,
      currentAvatar.displayName,
      currentPreset.role,
      player.pos.x,
      player.pos.z,
      player.lookYaw,
      inventory,
      combat,
      monsterManager,
      lootManager.drops,
      aiManager?.actors || [],
      obj,
      worldObjectives.seals
    );

    const st = engine.getStats();
    const mpNote = mpClient?.isConnected() ? ` · MP:${mpClient.getRemoteCount() + 1}` : '';
    hud.perfEl.textContent = `${st.fps} FPS${mpNote}`;
  } else {
    titleYaw += dt * 0.16;
    engine.camera.position.set(Math.sin(titleYaw) * 30, 14, Math.cos(titleYaw) * 30);
    engine.camera.lookAt(0, 6.5, 0);
    worldEnv.update(dt, 0, 5, 0);
    worldObjectives.update(dt, elapsed);
  }

  architecture.update(dt, elapsed);
  foliage.update(elapsed);
  engine.tickFps(dt);
  if (!panels?.isOpen()) {
    engine.render();
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
