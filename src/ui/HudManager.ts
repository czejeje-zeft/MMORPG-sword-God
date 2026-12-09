import { CombatSystem } from '../systems/CombatSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { MonsterInstance, MonsterManager } from '../entities/MonsterEntity';
import { GroundLootItem } from '../entities/LootDrop';
import { AIPlayerInstance } from '../entities/AIAdventurer';
import { ActiveObjectiveInfo, FloorSeal } from '../world/WorldObjectives';
import { CameraMode } from '../entities/PlayerController';
import { LAKE_CENTER, CITADEL_CENTER, getBiomeAt, getBiomeDisplayName } from '../world/terrainMath';
import { QualityPreset } from '../core/Engine';

export interface HudCallbacks {
  onUseSkill: (idx: number) => void;
  onUsePotion: () => void;
  onUseTeleport: () => void;
  onOpenPanel: (tab: 'inventory' | 'forge' | 'map' | 'bestiary' | 'quests' | 'shop' | 'house') => void;
  onOpenStudio: () => void;
  onToggleCamMode: () => CameraMode;
  onToggleTime: () => void;
  onCycleQuality: () => QualityPreset;
  onToggleCamLock: () => void;
  onToggleMute: () => boolean;
  onSendChat: (text: string) => void;
  onConnectMp: () => void;
}

function directionArrow(lookYaw: number, px: number, pz: number, tx: number, tz: number): string {
  const targetYaw = Math.atan2(tx - px, tz - pz);
  let rel = targetYaw - lookYaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 0.35) return '↑';
  if (rel > 0.35 && rel < 1.2) return '↖';
  if (rel >= 1.2 && rel < 2.1) return '←';
  if (rel < -0.35 && rel > -1.2) return '↗';
  if (rel <= -1.2 && rel > -2.1) return '→';
  return '↓';
}

function compassLabel(lookYaw: number): string {
  // forward = (sin(yaw), cos(yaw)); PI = North (-Z), 0 = South (+Z), PI/2 = East (+X), -PI/2 = West (-X)
  let deg = (lookYaw * 180) / Math.PI;
  deg = ((deg % 360) + 360) % 360;
  // Convert so North (180) -> 0°
  const compass = (180 - deg + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(compass / 45) % 8];
}

export class HudManager {
  private readonly root: HTMLDivElement;
  private readonly hpFill: HTMLDivElement;
  private readonly spFill: HTMLDivElement;
  private readonly stamFill: HTMLDivElement;
  private readonly xpFill: HTMLDivElement;
  private readonly hpText: HTMLElement;
  private readonly spText: HTMLElement;
  private readonly unitMeta: HTMLElement;
  private readonly nameEl: HTMLElement;
  private readonly colEl: HTMLElement;
  private readonly buffBadgeEl: HTMLElement;

  private readonly objTitleEl: HTMLElement;
  private readonly objSubEl: HTMLElement;
  private readonly zoneLabel: HTMLElement;
  private readonly compassEl: HTMLElement;

  private readonly targetBox: HTMLDivElement;
  private readonly targetName: HTMLElement;
  private readonly targetMeta: HTMLElement;
  private readonly targetFill: HTMLDivElement;
  private readonly targetBarsEl: HTMLElement;

  private readonly minimapCtx: CanvasRenderingContext2D | null;
  private readonly skillBtns: HTMLButtonElement[] = [];
  private readonly potionCountEl: HTMLElement;
  private readonly camModeBtn: HTMLButtonElement;
  private readonly crosshairEl: HTMLDivElement;
  private readonly drawerEl: HTMLDivElement;
  private readonly chatWrapEl: HTMLDivElement;

  readonly promptEl: HTMLDivElement;
  readonly chatEl: HTMLDivElement;
  readonly chatInput: HTMLInputElement;
  readonly partyEl: HTMLDivElement;
  readonly perfEl: HTMLDivElement;

  private minimapTick = 0;
  private chatFadeTimer = 0;

  constructor(parent: HTMLElement, private readonly cb: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-container';
    this.root.innerHTML = `
      <!-- Subtle Aim Reticle (sharpens in FPP) -->
      <div class="aim-reticle" id="hud-reticle"></div>

      <!-- Top Left: Slim Minimalist SAO Unit Bar -->
      <div class="sao-panel unit-slim">
        <div class="unit-header">
          <span id="hud-p-name">Adventurer</span>
          <span id="hud-p-meta" style="color:var(--accent-cyan)">Lv.1</span>
        </div>
        <div class="bar-track" style="height:8px"><div class="bar-fill" id="hud-hp-fill" style="width:100%;background:var(--accent-emerald)"></div></div>
        <div class="bar-meta"><span id="hud-hp-text">140 / 140</span><span id="hud-col" style="color:var(--accent-amber)">250 Col</span></div>
        <div class="dual-mini-bars">
          <div class="bar-track" style="height:4px;flex:1"><div class="bar-fill" id="hud-sp-fill" style="width:100%;background:#38bdf8"></div></div>
          <div class="bar-track" style="height:4px;flex:1"><div class="bar-fill" id="hud-stam-fill" style="width:100%;background:#f59e0b"></div></div>
        </div>
        <div class="bar-track" style="height:3px;margin-top:2px"><div class="bar-fill" id="hud-xp-fill" style="width:0%;background:#a855f7"></div></div>
        <div class="bar-meta" style="font-size:10px"><span id="hud-sp-text">SP 100</span><span id="hud-buffs" style="color:#fbbf24"></span></div>
      </div>

      <!-- Top Center: Sleek Compass & Single Objective Tracker (Zero Button Clutter!) -->
      <div class="top-center-stack">
        <div class="sao-panel compass-pill">
          <span class="compass-dir" id="hud-compass">N</span>
          <span class="zone-title" id="hud-zone">Safe Zone — Sword Haven</span>
        </div>
        <div class="objective-ribbon" id="hud-objective">
          <div class="obj-title" id="hud-obj-title">Break Emerald Meadow Seal (0/3)</div>
          <div class="obj-sub" id="hud-obj-sub">Follow the Emerald Sky Beam</div>
        </div>
        <div class="sao-panel target-unit-box" id="hud-target-box" style="display:none">
          <div class="unit-header">
            <span id="hud-t-name">Monster</span>
            <span id="hud-t-meta">Lv.1</span>
          </div>
          <div class="bar-track" style="height:10px">
            <div class="bar-fill" id="hud-t-fill" style="width:100%;background:#22c55e"></div>
          </div>
          <div class="bar-meta"><span id="hud-t-bars"></span></div>
        </div>
      </div>

      <!-- Top Right: Compact Minimap + Clean Toggle Pill -->
      <div class="sao-panel minimap-compact interactive">
        <canvas id="hud-minimap" width="118" height="118"></canvas>
        <div class="mini-pill-row">
          <button class="mini-btn" id="hud-btn-pov" title="Toggle Third/First Person (V / Scroll)">TPP</button>
          <button class="mini-btn" id="hud-btn-menu" title="Open Menus, Party & Controls">Menu</button>
          <button class="mini-btn" id="hud-open-map" title="World Map">Map</button>
        </div>
      </div>

      <!-- Collapsible Menu, Party & Controls Drawer (Hidden by default -> clean screen!) -->
      <div class="sao-panel menu-drawer interactive" id="hud-drawer" style="display:none">
        <div class="drawer-section">
          <div class="drawer-title">Menus</div>
          <div class="drawer-grid">
            <button class="sao-btn" id="hud-btn-inv">Gear &amp; Relics</button>
            <button class="sao-btn" id="hud-btn-quests">Quests</button>
            <button class="sao-btn" id="hud-open-bestiary">Bestiary (24)</button>
            <button class="sao-btn" id="hud-btn-studio">Avatar Studio</button>
          </div>
        </div>
        <div class="drawer-section">
          <div class="drawer-title">Camera &amp; Settings</div>
          <div class="drawer-grid">
            <button class="sao-btn" id="hud-btn-cam">Mouse Look</button>
            <button class="sao-btn" id="hud-btn-time">Day / Dusk</button>
            <button class="sao-btn" id="hud-btn-qual">Qual: Med</button>
            <button class="sao-btn" id="hud-btn-mute">Sound: ON</button>
            <button class="sao-btn" id="hud-btn-mp">Join MP</button>
            <button class="sao-btn" id="hud-btn-tp">TP Town</button>
          </div>
        </div>
        <div class="drawer-section">
          <div class="drawer-title">AI Party Allies</div>
          <div id="hud-party"></div>
        </div>
        <div class="drawer-section">
          <div class="drawer-title">Controls Guide</div>
          <div class="controls-mini-list">
            <div><b>Move / Jump / Dodge:</b> WASD · Space · Shift</div>
            <div><b>Look 360°:</b> Drag Mouse · Arrows · Mouse Look</div>
            <div><b>TPP ↔ FPP:</b> Scroll In/Out · [V] · [F5]</div>
            <div><b>Attack / Parry:</b> Click (Hold Combo) · Right-Click</div>
            <div><b>Skills / Ultimate:</b> Q · E · R · 1 · 2 · 3 · [X] Ult</div>
            <div><b>Interact / Potion:</b> [F] Chest/NPC · [5] Potion</div>
          </div>
        </div>
      </div>

      <!-- Context Prompt (Appears ONLY when near NPC/Chest/Door) -->
      <div class="sao-panel prompt-banner" id="hud-prompt"></div>

      <!-- Bottom Left: Auto-fading Compact Chat & Event Feed -->
      <div class="sao-panel chat-box-slim interactive" id="hud-chat-wrap">
        <div class="chat-feed-inner" id="hud-chat"></div>
        <input type="text" id="hud-chat-input" class="chat-input" maxlength="100" placeholder="Enter to chat..." />
      </div>

      <!-- Bottom Center: Ultra-Clean Ergonomic Action Bar (Q E R 1 2 3 + Ult X + Potion) -->
      <div class="sao-panel action-bar-clean interactive">
        <button class="sk-tile" id="sk-0"><span class="sk-k">Q</span><span class="sk-n">Leap</span><span class="sk-c"></span></button>
        <button class="sk-tile" id="sk-1"><span class="sk-k">E</span><span class="sk-n">Cyclone</span><span class="sk-c"></span></button>
        <button class="sk-tile" id="sk-2"><span class="sk-k">R</span><span class="sk-n">Wave</span><span class="sk-c"></span></button>
        <button class="sk-tile" id="sk-3"><span class="sk-k">1</span><span class="sk-n">Blink</span><span class="sk-c"></span></button>
        <button class="sk-tile" id="sk-4"><span class="sk-k">2</span><span class="sk-n">Heal</span><span class="sk-c"></span></button>
        <button class="sk-tile" id="sk-5"><span class="sk-k">3</span><span class="sk-n">Overdrv</span><span class="sk-c"></span></button>
        <button class="sk-tile ult" id="sk-6"><span class="sk-k">X</span><span class="sk-n">ULT</span><span class="sk-c">0%</span></button>
        <button class="sk-tile pot" id="sk-pot"><span class="sk-k">5</span><span class="sk-n">Pot</span><span class="sk-c" id="qty-pot">4</span></button>
      </div>

      <!-- Minimal FPS Readout -->
      <div class="perf-subtle" id="hud-perf">60 FPS</div>
    `;

    parent.appendChild(this.root);

    this.nameEl = this.root.querySelector('#hud-p-name')!;
    this.unitMeta = this.root.querySelector('#hud-p-meta')!;
    this.hpFill = this.root.querySelector('#hud-hp-fill')!;
    this.spFill = this.root.querySelector('#hud-sp-fill')!;
    this.stamFill = this.root.querySelector('#hud-stam-fill')!;
    this.xpFill = this.root.querySelector('#hud-xp-fill')!;
    this.hpText = this.root.querySelector('#hud-hp-text')!;
    this.spText = this.root.querySelector('#hud-sp-text')!;
    this.colEl = this.root.querySelector('#hud-col')!;
    this.buffBadgeEl = this.root.querySelector('#hud-buffs')!;

    this.objTitleEl = this.root.querySelector('#hud-obj-title')!;
    this.objSubEl = this.root.querySelector('#hud-obj-sub')!;
    this.zoneLabel = this.root.querySelector('#hud-zone')!;
    this.compassEl = this.root.querySelector('#hud-compass')!;

    this.targetBox = this.root.querySelector('#hud-target-box')!;
    this.targetName = this.root.querySelector('#hud-t-name')!;
    this.targetMeta = this.root.querySelector('#hud-t-meta')!;
    this.targetFill = this.root.querySelector('#hud-t-fill')!;
    this.targetBarsEl = this.root.querySelector('#hud-t-bars')!;

    this.promptEl = this.root.querySelector('#hud-prompt')!;
    this.chatEl = this.root.querySelector('#hud-chat')!;
    this.chatWrapEl = this.root.querySelector('#hud-chat-wrap')!;
    this.chatInput = this.root.querySelector('#hud-chat-input') as HTMLInputElement;
    this.partyEl = this.root.querySelector('#hud-party')!;
    this.perfEl = this.root.querySelector('#hud-perf')!;
    this.potionCountEl = this.root.querySelector('#qty-pot')!;
    this.camModeBtn = this.root.querySelector('#hud-btn-pov') as HTMLButtonElement;
    this.crosshairEl = this.root.querySelector('#hud-reticle')!;
    this.drawerEl = this.root.querySelector('#hud-drawer')!;

    const mapCanvas = this.root.querySelector('#hud-minimap') as HTMLCanvasElement;
    this.minimapCtx = mapCanvas.getContext('2d');

    for (let i = 0; i < 7; i++) {
      const btn = this.root.querySelector(`#sk-${i}`) as HTMLButtonElement;
      btn.addEventListener('click', () => this.cb.onUseSkill(i));
      this.skillBtns.push(btn);
    }

    this.camModeBtn.addEventListener('click', () => {
      const mode = this.cb.onToggleCamMode();
      this.syncCameraMode(mode);
    });

    this.root.querySelector('#hud-btn-menu')?.addEventListener('click', () => {
      this.toggleDrawer();
    });

    this.root.querySelector('#sk-pot')?.addEventListener('click', this.cb.onUsePotion);
    this.root.querySelector('#hud-btn-tp')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onUseTeleport();
    });
    this.root.querySelector('#hud-btn-inv')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onOpenPanel('inventory');
    });
    this.root.querySelector('#hud-btn-quests')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onOpenPanel('quests');
    });
    this.root.querySelector('#hud-open-map')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onOpenPanel('map');
    });
    this.root.querySelector('#hud-open-bestiary')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onOpenPanel('bestiary');
    });
    this.root.querySelector('#hud-btn-studio')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onOpenStudio();
    });
    this.root.querySelector('#hud-btn-time')?.addEventListener('click', this.cb.onToggleTime);
    this.root.querySelector('#hud-btn-cam')?.addEventListener('click', () => {
      this.closeDrawer();
      this.cb.onToggleCamLock();
    });
    this.root.querySelector('#hud-btn-mp')?.addEventListener('click', this.cb.onConnectMp);

    const muteBtn = this.root.querySelector('#hud-btn-mute') as HTMLButtonElement;
    muteBtn.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      muteBtn.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
    });

    const qualBtn = this.root.querySelector('#hud-btn-qual') as HTMLButtonElement;
    qualBtn.addEventListener('click', () => {
      const next = this.cb.onCycleQuality();
      qualBtn.textContent = `Qual: ${next.slice(0, 3).toUpperCase()}`;
    });

    this.chatInput.addEventListener('focus', () => {
      this.chatWrapEl.classList.remove('faded');
      this.chatFadeTimer = 10;
    });
    this.chatInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const val = this.chatInput.value.trim();
        if (val) {
          this.cb.onSendChat(val);
          this.chatInput.value = '';
        }
        this.chatInput.blur();
      } else if (e.key === 'Escape') {
        this.chatInput.blur();
      }
    });
  }

  toggleDrawer(): void {
    const open = this.drawerEl.style.display === 'flex';
    this.drawerEl.style.display = open ? 'none' : 'flex';
  }

  closeDrawer(): void {
    this.drawerEl.style.display = 'none';
  }

  syncCameraMode(mode: CameraMode): void {
    this.camModeBtn.textContent = mode.toUpperCase();
    this.crosshairEl.classList.toggle('fpp', mode === 'fpp');
  }

  pushLog(text: string, color = '#e2e8f0'): void {
    const line = document.createElement('div');
    line.style.color = color;
    line.textContent = text;
    this.chatEl.appendChild(line);
    while (this.chatEl.children.length > 12) {
      this.chatEl.firstElementChild?.remove();
    }
    this.chatEl.scrollTop = this.chatEl.scrollHeight;
    this.chatWrapEl.classList.remove('faded');
    this.chatFadeTimer = 6.5;
  }

  update(
    dt: number,
    playerName: string,
    role: string,
    px: number,
    pz: number,
    lookYaw: number,
    inventory: InventorySystem,
    combat: CombatSystem,
    monsters: MonsterManager,
    lootDrops: GroundLootItem[],
    aiActors: AIPlayerInstance[],
    objective: ActiveObjectiveInfo,
    seals: FloorSeal[]
  ): void {
    // Auto-fade chat feed gently when quiet for unobstructed screen
    if (document.activeElement !== this.chatInput && this.chatFadeTimer > 0) {
      this.chatFadeTimer -= dt;
      if (this.chatFadeTimer <= 0) {
        this.chatWrapEl.classList.add('faded');
      }
    }

    const stats = inventory.computeStats();
    this.nameEl.textContent = playerName;
    this.unitMeta.textContent = `Lv.${inventory.level} · ${role}${stats.isDualWield ? ' Dual' : ''}`;
    this.colEl.textContent = `${inventory.col} Col`;

    const hpPct = Math.max(0, Math.min(100, (combat.hp / stats.maxHp) * 100));
    this.hpFill.style.width = `${hpPct}%`;
    this.hpFill.style.background =
      hpPct > 50 ? 'var(--accent-emerald)' : hpPct > 20 ? 'var(--accent-amber)' : 'var(--accent-crimson)';
    this.hpText.textContent = `${Math.ceil(combat.hp)} / ${stats.maxHp}`;

    this.spFill.style.width = `${Math.max(0, Math.min(100, (combat.sp / stats.maxSp) * 100))}%`;
    this.stamFill.style.width = `${Math.max(0, Math.min(100, (combat.stamina / stats.maxStamina) * 100))}%`;
    this.xpFill.style.width = `${Math.min(100, (inventory.xp / inventory.xpToNextLevel()) * 100)}%`;
    this.spText.textContent = `SP ${Math.floor(combat.sp)}`;

    const buffs: string[] = [];
    if (combat.overdriveTimer > 0) buffs.push(`ATK+40% ${combat.overdriveTimer.toFixed(0)}s`);
    if (combat.barrierDomeTimer > 0) buffs.push(`AEGIS ${combat.barrierDomeTimer.toFixed(0)}s`);
    this.buffBadgeEl.textContent = buffs.join(' · ');

    // Top Compass & Active Objective
    this.compassEl.textContent = compassLabel(lookYaw);
    this.zoneLabel.textContent = getBiomeDisplayName(getBiomeAt(px, pz));
    const arrow = directionArrow(lookYaw, px, pz, objective.x, objective.z);
    this.objTitleEl.textContent = `${arrow} ${objective.title} (${objective.dist}m)`;
    this.objSubEl.textContent = objective.sub;

    // 7-Slot Clean Action Bar
    const skills = combat.getActiveSkills();
    for (let i = 0; i < 7; i++) {
      const btn = this.skillBtns[i];
      const sk = skills[i];
      const cd = combat.skillCooldowns[i] || 0;
      if (!sk || !btn) continue;
      btn.querySelector('.sk-n')!.textContent = sk.shortLabel;
      const cdEl = btn.querySelector('.sk-c')!;
      if (sk.kind === 'ultimate') {
        const ready = combat.soulGauge >= 100 && cd <= 0.05;
        cdEl.textContent = cd > 0.05 ? `${cd.toFixed(0)}s` : `${Math.floor(combat.soulGauge)}%`;
        btn.classList.toggle('ready-ult', ready);
        btn.classList.toggle('cooling', !ready);
      } else {
        cdEl.textContent = cd > 0.05 ? `${cd.toFixed(1)}s` : `${sk.spCost}`;
        btn.classList.toggle('cooling', cd > 0.05 || combat.sp < sk.spCost);
      }
    }

    const totalPotions =
      (inventory.consumables['hp_potion_s'] || 0) +
      (inventory.consumables['hp_potion_m'] || 0) +
      (inventory.consumables['hp_potion_l'] || 0);
    this.potionCountEl.textContent = `${totalPotions}`;

    // Target / Boss HP Bar
    const target: MonsterInstance | null =
      combat.lockedTarget && combat.lockedTarget.state !== 'dead'
        ? combat.lockedTarget
        : combat.lastDamagedTarget &&
          combat.lastDamagedTarget.state !== 'dead' &&
          Math.hypot(combat.lastDamagedTarget.pos.x - px, combat.lastDamagedTarget.pos.z - pz) < 28
        ? combat.lastDamagedTarget
        : null;

    if (target) {
      this.targetBox.style.display = 'block';
      this.targetName.textContent = target.def.name;
      const statusTag = target.state === 'staggered' ? ' [STAGGERED]' : target.chillTimer > 0 ? ' [CHILL]' : '';
      this.targetMeta.textContent = `Lv.${target.def.level}${statusTag}`;

      if (target.def.tier === 'boss') {
        const barSize = target.maxHp / 3;
        const barsLeft = Math.max(1, Math.ceil(target.hp / barSize));
        const currentBarHp = target.hp - (barsLeft - 1) * barSize;
        const pct = Math.max(0, Math.min(100, (currentBarHp / barSize) * 100));
        this.targetFill.style.width = `${pct}%`;
        this.targetFill.style.background =
          barsLeft === 3 ? '#22c55e' : barsLeft === 2 ? '#eab308' : '#ef4444';
        this.targetBarsEl.textContent = `x${barsLeft} · ${Math.ceil(target.hp)} / ${target.maxHp} · Phase ${target.bossPhase}`;
      } else {
        const pct = Math.max(0, Math.min(100, (target.hp / target.maxHp) * 100));
        this.targetFill.style.width = `${pct}%`;
        this.targetFill.style.background = pct > 50 ? '#22c55e' : pct > 20 ? '#f59e0b' : '#ef4444';
        this.targetBarsEl.textContent = `${Math.ceil(target.hp)} / ${target.maxHp}`;
      }
    } else {
      this.targetBox.style.display = 'none';
    }

    // Minimap (15Hz)
    this.minimapTick += dt;
    if (this.minimapCtx && this.minimapTick >= 0.065) {
      this.minimapTick = 0;
      this.drawMinimap(px, pz, lookYaw, monsters.monsters, lootDrops, aiActors, seals);
    }
  }

  private drawMinimap(
    px: number,
    pz: number,
    lookYaw: number,
    mobs: MonsterInstance[],
    drops: GroundLootItem[],
    aiActors: AIPlayerInstance[],
    seals: FloorSeal[]
  ): void {
    const ctx = this.minimapCtx!;
    const size = 118;
    const half = size / 2;
    const scale = 0.56;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0e1e2e';
    ctx.fillRect(0, 0, size, size);

    const toMap = (wx: number, wz: number): [number, number] => [
      half + (wx - px) * scale,
      half + (wz - pz) * scale,
    ];

    // Town Safe Zone
    const [tx, tz] = toMap(0, 0);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.arc(tx, tz, 50 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Lake
    const [lx, lz] = toMap(LAKE_CENTER.x, LAKE_CENTER.z);
    ctx.fillStyle = 'rgba(37, 150, 190, 0.45)';
    ctx.beginPath();
    ctx.arc(lx, lz, 54 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Unbroken Floor Seal Diamonds
    for (const s of seals) {
      if (s.broken) continue;
      const [sx, sz] = toMap(s.x, s.z);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sz, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boss Citadel
    const [cx, cz] = toMap(CITADEL_CENTER.x, CITADEL_CENTER.z);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx - 3.5, cz - 3.5, 7, 7);

    // Mobs
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (m.state === 'dead') continue;
      const [mx, mz] = toMap(m.pos.x, m.pos.z);
      if (mx < 0 || mx > size || mz < 0 || mz > size) continue;
      ctx.fillStyle = m.def.tier === 'boss' || m.def.tier === 'miniboss' ? '#fbbf24' : '#f87171';
      ctx.beginPath();
      ctx.arc(mx, mz, m.def.tier === 'boss' ? 3.5 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Loot Drops
    ctx.fillStyle = '#4ade80';
    for (let i = 0; i < drops.length; i++) {
      const [dx, dz] = toMap(drops[i].x, drops[i].z);
      ctx.fillRect(dx - 1.5, dz - 1.5, 3, 3);
    }

    // AI Party / Adventurers
    for (let i = 0; i < aiActors.length; i++) {
      const a = aiActors[i];
      const [ax, az] = toMap(a.pos.x, a.pos.z);
      ctx.fillStyle = a.inParty ? '#34d399' : '#93c5fd';
      ctx.beginPath();
      ctx.arc(ax, az, a.inParty ? 2.8 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center Player Eye-Direction Arrow (matches exact lookYaw!)
    ctx.translate(half, half);
    ctx.rotate(-lookYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
