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
import { WEAPONS_BY_ID } from './data/weapons';
import { PlayerController } from './entities/PlayerController';
import { AIAdventurerManager } from './entities/AIAdventurer';
import { TitleScreenUI } from './ui/TitleScreenUI';
import { AvatarStudioUI } from './ui/AvatarStudioUI';
import { getBiomeAt, getBiomeDisplayName } from './world/terrainMath';

const SAVE_KEY = 'sword_god_avatar_v1';

const viewport = document.getElementById('viewport')!;
const uiLayer = document.getElementById('ui-layer')!;

const engine = new Engine(viewport);
const collisions = new CollisionWorld();
const materials = createMaterialBank();
const worldEnv = buildWorldEnvironment(engine, materials);
const architecture = buildWorldArchitecture(engine.scene, collisions, materials);
const foliage = buildFoliageInstancer(engine.scene, collisions, materials);

let player: PlayerController | null = null;
let aiManager: AIAdventurerManager | null = null;
let currentAvatar: AvatarConfig = { ...CHARACTER_PRESETS[0].avatar };
let currentPreset: CharacterPreset = CHARACTER_PRESETS[0];

// HUD Containers (created once game enters world)
let hudInitialized = false;
let perfEl: HTMLDivElement;
let zoneLabel: HTMLElement;
let unitNameEl: HTMLElement;
let hpFillEl: HTMLDivElement;
let hpTextEl: HTMLElement;
let partyListEl: HTMLDivElement;
let promptEl: HTMLDivElement;
let chatFeedEl: HTMLDivElement;
let nearestInteractable: WorldInteractable | null = null;

function pushLog(text: string, color = '#e2e8f0'): void {
  if (!chatFeedEl) return;
  const line = document.createElement('div');
  line.style.color = color;
  line.textContent = text;
  chatFeedEl.appendChild(line);
  while (chatFeedEl.children.length > 16) {
    chatFeedEl.firstElementChild?.remove();
  }
  chatFeedEl.scrollTop = chatFeedEl.scrollHeight;
}

function initHud(): void {
  if (hudInitialized) return;
  hudInitialized = true;

  // Player Unit Frame
  const unitFrame = document.createElement('div');
  unitFrame.className = 'sao-panel player-unit-frame';
  unitFrame.innerHTML = `
    <div class="unit-header">
      <span id="hud-player-name">${currentAvatar.displayName}</span>
      <span style="color:var(--accent-cyan)">Lv. 1 · ${currentPreset.role}</span>
    </div>
    <div class="bar-track"><div class="bar-fill" id="hud-hp-fill" style="width:100%;background:var(--accent-emerald)"></div></div>
    <div class="bar-meta"><span id="hud-hp-text">HP 120 / 120</span><span>SP 100 / 100</span></div>
  `;
  uiLayer.appendChild(unitFrame);
  unitNameEl = unitFrame.querySelector('#hud-player-name') as HTMLElement;
  hpFillEl = unitFrame.querySelector('#hud-hp-fill') as HTMLDivElement;
  hpTextEl = unitFrame.querySelector('#hud-hp-text') as HTMLElement;

  // Party & AI Recruitment Quick Panel
  partyListEl = document.createElement('div');
  partyListEl.className = 'sao-panel party-list-panel interactive';
  uiLayer.appendChild(partyListEl);

  // Top World Bar
  const topBar = document.createElement('div');
  topBar.className = 'sao-panel world-hud-bar interactive';
  topBar.innerHTML = `
    <span class="zone-title" id="hud-zone">Safe Zone — Sword Haven</span>
    <button class="sao-btn" id="btn-time">Day / Dusk</button>
    <button class="sao-btn" id="btn-quality">Quality: Medium</button>
  `;
  uiLayer.appendChild(topBar);
  zoneLabel = topBar.querySelector('#hud-zone') as HTMLElement;

  topBar.querySelector('#btn-time')?.addEventListener('click', () => {
    worldEnv.setTimeOfDay(worldEnv.timeOfDay > 0.55 ? 0.42 : 0.72);
  });
  const presets: QualityPreset[] = ['low', 'medium', 'high'];
  const qBtn = topBar.querySelector('#btn-quality') as HTMLButtonElement;
  qBtn.addEventListener('click', () => {
    const next = presets[(presets.indexOf(engine.getQuality()) + 1) % presets.length];
    engine.setQuality(next);
    foliage.setQuality(next);
    qBtn.textContent = `Quality: ${next.charAt(0).toUpperCase() + next.slice(1)}`;
  });

  // Action Strip
  const actionStrip = document.createElement('div');
  actionStrip.className = 'sao-panel hud-actions-strip interactive';
  actionStrip.innerHTML = `
    <button class="sao-btn" id="btn-avatar-studio">[C] Avatar Studio</button>
    <button class="sao-btn" id="btn-switch-ally">[R] Switch!</button>
    <button class="sao-btn" id="btn-tp-home">Player House</button>
    <button class="sao-btn" id="btn-tp-lake">Crystal Lake</button>
    <button class="sao-btn" id="btn-tp-forest">Forest</button>
    <button class="sao-btn" id="btn-lock-cam">[V] Action Cam</button>
  `;
  uiLayer.appendChild(actionStrip);

  actionStrip.querySelector('#btn-avatar-studio')?.addEventListener('click', openInGameStudio);
  actionStrip.querySelector('#btn-switch-ally')?.addEventListener('click', triggerPartySwitch);
  actionStrip.querySelector('#btn-tp-home')?.addEventListener('click', () => {
    player?.teleport(-28, 13);
    pushLog('Teleported outside Player House (-28, 13). Walk straight in!', '#38bdf8');
  });
  actionStrip.querySelector('#btn-tp-lake')?.addEventListener('click', () => {
    player?.teleport(-50, 110);
    pushLog('Waystone Warp: Crystal Lake Fishing Pier.', '#38bdf8');
  });
  actionStrip.querySelector('#btn-tp-forest')?.addEventListener('click', () => {
    player?.teleport(-135, -15);
    pushLog('Waystone Warp: Whispering Pine Forest.', '#38bdf8');
  });
  actionStrip.querySelector('#btn-lock-cam')?.addEventListener('click', () => {
    player?.togglePointerLock();
  });

  // Interaction Prompt
  promptEl = document.createElement('div');
  promptEl.className = 'sao-panel prompt-banner';
  uiLayer.appendChild(promptEl);

  // Chat / Event Log
  chatFeedEl = document.createElement('div');
  chatFeedEl.className = 'sao-panel chat-feed';
  uiLayer.appendChild(chatFeedEl);

  // Perf Badge
  perfEl = document.createElement('div');
  perfEl.className = 'sao-panel perf-badge';
  uiLayer.appendChild(perfEl);

  refreshPartyPanel();
}

function refreshPartyPanel(): void {
  if (!partyListEl || !aiManager) return;
  const party = aiManager.getPartyMembers();
  const candidates = aiManager.actors.slice(0, 4);
  partyListEl.innerHTML = `
    <div style="font-weight:700;color:#7dd3fc;margin-bottom:6px;">
      Party (${party.length}/2) · Press [R] to Switch!
    </div>
    <div style="display:flex;flex-direction:column;gap:4px;">
      ${candidates
        .map(
          (c) => `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span>${c.inParty ? '★ ' : ''}${c.preset.name} <small style="color:#94a3b8">Lv.${c.level}</small></span>
            <button class="sao-btn" style="padding:3px 8px;font-size:11px;" data-ai-id="${c.id}">
              ${c.inParty ? 'Leave' : 'Recruit'}
            </button>
          </div>
        `
        )
        .join('')}
    </div>
  `;
  partyListEl.querySelectorAll('button[data-ai-id]').forEach((btn) => {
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

function triggerPartySwitch(): void {
  if (!player || !aiManager) return;
  const fwdX = player.pos.x + Math.sin(player.yaw) * 4.0;
  const fwdZ = player.pos.z + Math.cos(player.yaw) * 4.0;
  const ally = aiManager.triggerPartySwitch(fwdX, fwdZ);
  if (ally) {
    pushLog(`SWITCH! ${ally.preset.name} dashes forward! (+35% Next Skill DMG)`, '#38bdf8');
  } else {
    pushLog('Recruit a Party Ally first or wait for Switch cooldown.', '#fbbf24');
  }
}

let activeStudio: AvatarStudioUI | null = null;
function openInGameStudio(): void {
  if (activeStudio || !player) return;
  player.setInputEnabled(false);
  activeStudio = new AvatarStudioUI(uiLayer, {
    mode: 'customize',
    initialConfig: currentAvatar,
    onConfirm: (cfg, preset) => {
      currentAvatar = cfg;
      currentPreset = preset;
      const mw = WEAPONS_BY_ID[preset.starterWeaponId] || WEAPONS_BY_ID['iron_starter_blade'];
      const ow = preset.starterOffhandId ? WEAPONS_BY_ID[preset.starterOffhandId] : null;
      player!.rebuildVisuals(cfg, mw, ow, []);
      localStorage.setItem(SAVE_KEY, JSON.stringify(cfg));
      if (unitNameEl) unitNameEl.textContent = cfg.displayName;
      pushLog(`Updated Avatar look to ${cfg.displayName} (${preset.title})!`, '#34d399');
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

function playLinkStartAndEnterWorld(cfg: AvatarConfig, preset: CharacterPreset): void {
  currentAvatar = cfg;
  currentPreset = preset;
  localStorage.setItem(SAVE_KEY, JSON.stringify(cfg));

  const warp = document.createElement('div');
  warp.className = 'link-start-overlay';
  warp.innerHTML = `<div class="link-rings"></div><div class="link-text">LINK START</div>`;
  uiLayer.appendChild(warp);

  setTimeout(() => {
    warp.remove();
    spawnInWorld(cfg, preset);
  }, 1150);
}

function spawnInWorld(cfg: AvatarConfig, preset: CharacterPreset): void {
  const mw = WEAPONS_BY_ID[preset.starterWeaponId] || WEAPONS_BY_ID['iron_starter_blade'];
  const ow = preset.starterOffhandId ? WEAPONS_BY_ID[preset.starterOffhandId] : null;

  player = new PlayerController(engine.scene, cfg, mw, ow, [], engine.renderer.domElement);
  player.setInputEnabled(true);
  aiManager = new AIAdventurerManager(engine.scene, preset.id);

  initHud();
  pushLog(`Welcome to Sword Haven, ${cfg.displayName}!`, '#38bdf8');
  pushLog('Explore Town, enter your Player House (-28, 22), cross Bridges to Forest & Crystal Lake!', '#cbd5e1');
}

// Global hotkeys
window.addEventListener('keydown', (e) => {
  if (!player || activeStudio) return;
  if (e.code === 'KeyC') openInGameStudio();
  else if (e.code === 'KeyV') player.togglePointerLock();
  else if (e.code === 'KeyR') triggerPartySwitch();
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    player.triggerDodge(true);
  } else if (e.code === 'KeyF' && nearestInteractable) {
    if (nearestInteractable.action === 'wardrobe_mirror') {
      openInGameStudio();
    } else if (nearestInteractable.action === 'bed_rest' || nearestInteractable.action === 'fountain_heal') {
      pushLog(`${nearestInteractable.label} — Fully restored HP & SP!`, '#34d399');
    } else {
      pushLog(`Interacted with: ${nearestInteractable.label}`, '#7dd3fc');
    }
  }
});

// Boot Title Screen
const savedRaw = localStorage.getItem(SAVE_KEY);
let savedConfig: AvatarConfig | null = null;
if (savedRaw) {
  try {
    savedConfig = JSON.parse(savedRaw) as AvatarConfig;
  } catch {
    savedConfig = null;
  }
}

const titleUI = new TitleScreenUI(uiLayer, {
  hasSave: Boolean(savedConfig),
  onContinue: () => {
    titleUI.destroy();
    const preset = PRESETS_BY_ID[savedConfig!.presetId] || CHARACTER_PRESETS[0];
    playLinkStartAndEnterWorld(savedConfig!, preset);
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

// Main Frame Loop
let lastTime = performance.now();
let elapsed = 0;
let titleYaw = 0.25;

function tick(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (player) {
    player.update(dt, engine.camera, collisions, 1 + currentPreset.statBonuses.speed, 1.0, false);
    aiManager?.update(dt, player.pos, player.yaw, collisions);
    worldEnv.update(dt, player.pos.x, player.pos.y, player.pos.z);

    // Nearest Interactable check
    let best: WorldInteractable | null = null;
    let bestDist = Infinity;
    for (const inter of architecture.interactables) {
      const d = Math.hypot(player.pos.x - inter.x, player.pos.z - inter.z);
      if (d <= inter.radius && d < bestDist) {
        best = inter;
        bestDist = d;
      }
    }
    nearestInteractable = best;
    if (promptEl) {
      if (best) {
        promptEl.style.display = 'block';
        promptEl.textContent = `[F] ${best.label}`;
      } else {
        promptEl.style.display = 'none';
      }
    }

    if (zoneLabel) {
      zoneLabel.textContent = getBiomeDisplayName(getBiomeAt(player.pos.x, player.pos.z));
    }
    if (hpFillEl && hpTextEl) {
      const maxHp = 120 + currentPreset.statBonuses.hp;
      hpFillEl.style.width = '100%';
      hpTextEl.textContent = `HP ${maxHp} / ${maxHp}`;
    }
  } else {
    // Live Title Camera Orbiting Monument of Life
    titleYaw += dt * 0.16;
    engine.camera.position.set(Math.sin(titleYaw) * 30, 14, Math.cos(titleYaw) * 30);
    engine.camera.lookAt(0, 6.5, 0);
    worldEnv.update(dt, 0, 5, 0);
  }

  architecture.update(dt, elapsed);
  foliage.update(elapsed);

  engine.tickFps(dt);
  engine.render();

  if (perfEl) {
    const stats = engine.getStats();
    perfEl.textContent = `${stats.fps} FPS | ${stats.drawCalls} Draws`;
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
