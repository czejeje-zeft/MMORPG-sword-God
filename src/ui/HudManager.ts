import { CombatSystem } from '../systems/CombatSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { MonsterInstance, MonsterManager } from '../entities/MonsterEntity';
import { GroundLootItem } from '../entities/LootDrop';
import { AIPlayerInstance } from '../entities/AIAdventurer';
import { LAKE_CENTER, CITADEL_CENTER, getBiomeAt, getBiomeDisplayName } from '../world/terrainMath';
import { QualityPreset } from '../core/Engine';

export interface HudCallbacks {
  onUseSkill: (idx: number) => void;
  onUsePotion: () => void;
  onUseTeleport: () => void;
  onSwitchAlly: () => void;
  onLockTarget: () => void;
  onOpenPanel: (tab: 'inventory' | 'forge' | 'map' | 'bestiary' | 'quests' | 'shop' | 'house') => void;
  onOpenStudio: () => void;
  onToggleTime: () => void;
  onCycleQuality: () => QualityPreset;
  onToggleCamLock: () => void;
  onToggleMute: () => boolean;
  onSendChat: (text: string) => void;
  onConnectMp: () => void;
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
  private readonly artBadgesEl: HTMLElement;

  private readonly targetBox: HTMLDivElement;
  private readonly targetName: HTMLElement;
  private readonly targetMeta: HTMLElement;
  private readonly targetFill: HTMLDivElement;
  private readonly targetBarsEl: HTMLElement;

  private readonly zoneLabel: HTMLElement;
  private readonly minimapCtx: CanvasRenderingContext2D | null;
  private readonly skillBtns: HTMLButtonElement[] = [];
  private readonly potionCountEl: HTMLElement;
  private readonly tpCountEl: HTMLElement;

  readonly promptEl: HTMLDivElement;
  readonly chatEl: HTMLDivElement;
  readonly chatInput: HTMLInputElement;
  readonly partyEl: HTMLDivElement;
  readonly perfEl: HTMLDivElement;

  private minimapTick = 0;

  constructor(parent: HTMLElement, private readonly cb: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-container';
    this.root.innerHTML = `
      <!-- Top Left: Player Unit Frame -->
      <div class="sao-panel player-unit-frame">
        <div class="unit-header">
          <span id="hud-p-name">Adventurer</span>
          <span id="hud-p-meta" style="color:var(--accent-cyan)">Lv.1</span>
        </div>
        <div class="bar-track"><div class="bar-fill" id="hud-hp-fill" style="width:100%;background:var(--accent-emerald)"></div></div>
        <div class="bar-meta"><span id="hud-hp-text">HP 120/120</span><span id="hud-col" style="color:var(--accent-amber)">250 Col</span></div>
        <div class="bar-track" style="height:6px"><div class="bar-fill" id="hud-sp-fill" style="width:100%;background:#38bdf8"></div></div>
        <div class="bar-track" style="height:5px"><div class="bar-fill" id="hud-stam-fill" style="width:100%;background:#f59e0b"></div></div>
        <div class="bar-track" style="height:4px"><div class="bar-fill" id="hud-xp-fill" style="width:0%;background:#a855f7"></div></div>
        <div class="bar-meta"><span id="hud-sp-text">SP 100/100</span><span id="hud-art-badges"></span></div>
      </div>

      <!-- Party Panel -->
      <div class="sao-panel party-list-panel interactive" id="hud-party"></div>

      <!-- Top Center: Zone & Target/Boss Bar -->
      <div class="top-center-stack">
        <div class="sao-panel world-top-bar interactive">
          <span class="zone-title" id="hud-zone">Safe Zone — Sword Haven</span>
          <button class="sao-btn" id="hud-btn-time">Day/Dusk</button>
          <button class="sao-btn" id="hud-btn-qual">Qual: Med</button>
          <button class="sao-btn" id="hud-btn-cam">[V] Cam</button>
          <button class="sao-btn" id="hud-btn-mute">Sound: ON</button>
          <button class="sao-btn" id="hud-btn-mp">Join MP</button>
        </div>

        <div class="sao-panel target-unit-box" id="hud-target-box" style="display:none">
          <div class="unit-header">
            <span id="hud-t-name">Monster</span>
            <span id="hud-t-meta">Lv.1</span>
          </div>
          <div class="bar-track" style="height:12px">
            <div class="bar-fill" id="hud-t-fill" style="width:100%;background:#22c55e"></div>
          </div>
          <div class="bar-meta"><span id="hud-t-bars"></span></div>
        </div>
      </div>

      <!-- Top Right: Circular Radar Minimap -->
      <div class="sao-panel minimap-wrap interactive">
        <canvas id="hud-minimap" width="144" height="144"></canvas>
        <div class="minimap-btns">
          <button class="sao-btn" id="hud-open-map">[M] Map</button>
          <button class="sao-btn" id="hud-open-bestiary">Bestiary</button>
        </div>
      </div>

      <!-- Context Prompt -->
      <div class="sao-panel prompt-banner" id="hud-prompt"></div>

      <!-- Bottom Left: Chat & Combat Log -->
      <div class="sao-panel chat-box-wrap interactive">
        <div class="chat-feed-inner" id="hud-chat"></div>
        <input type="text" id="hud-chat-input" class="chat-input" maxlength="100" placeholder="Press [Enter] to chat..." />
      </div>

      <!-- Bottom Center: Sword Skills & Menu Bar -->
      <div class="sao-panel skill-hotbar interactive">
        <button class="skill-slot" data-skill="0" id="sk-0"><span class="sk-key">1</span><span class="sk-name">Slant</span><span class="sk-cd"></span></button>
        <button class="skill-slot" data-skill="1" id="sk-1"><span class="sk-key">2</span><span class="sk-name">Square</span><span class="sk-cd"></span></button>
        <button class="skill-slot" data-skill="2" id="sk-2"><span class="sk-key">3</span><span class="sk-name">Vorpal</span><span class="sk-cd"></span></button>
        <button class="skill-slot" data-skill="3" id="sk-3"><span class="sk-key">4</span><span class="sk-name">Nova</span><span class="sk-cd"></span></button>
        <div class="hotbar-sep"></div>
        <button class="skill-slot util" id="sk-lock"><span class="sk-key">T</span><span class="sk-name">Lock</span></button>
        <button class="skill-slot util" id="sk-switch"><span class="sk-key">R</span><span class="sk-name">Switch!</span></button>
        <button class="skill-slot util" id="sk-pot"><span class="sk-key">5</span><span class="sk-name">Potion</span><span class="sk-qty" id="qty-pot">4</span></button>
        <button class="skill-slot util" id="sk-tp"><span class="sk-key">6</span><span class="sk-name">TP</span><span class="sk-qty" id="qty-tp">2</span></button>
        <div class="hotbar-sep"></div>
        <button class="sao-btn" id="hud-btn-inv">[I] Gear</button>
        <button class="sao-btn" id="hud-btn-quests">[L] Quests</button>
        <button class="sao-btn" id="hud-btn-studio">[C] Avatar</button>
      </div>

      <!-- Bottom Right: Perf Badge -->
      <div class="sao-panel perf-badge" id="hud-perf">60 FPS</div>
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
    this.artBadgesEl = this.root.querySelector('#hud-art-badges')!;

    this.targetBox = this.root.querySelector('#hud-target-box')!;
    this.targetName = this.root.querySelector('#hud-t-name')!;
    this.targetMeta = this.root.querySelector('#hud-t-meta')!;
    this.targetFill = this.root.querySelector('#hud-t-fill')!;
    this.targetBarsEl = this.root.querySelector('#hud-t-bars')!;

    this.zoneLabel = this.root.querySelector('#hud-zone')!;
    this.promptEl = this.root.querySelector('#hud-prompt')!;
    this.chatEl = this.root.querySelector('#hud-chat')!;
    this.chatInput = this.root.querySelector('#hud-chat-input') as HTMLInputElement;
    this.partyEl = this.root.querySelector('#hud-party')!;
    this.perfEl = this.root.querySelector('#hud-perf')!;
    this.potionCountEl = this.root.querySelector('#qty-pot')!;
    this.tpCountEl = this.root.querySelector('#qty-tp')!;

    const mapCanvas = this.root.querySelector('#hud-minimap') as HTMLCanvasElement;
    this.minimapCtx = mapCanvas.getContext('2d');

    for (let i = 0; i < 4; i++) {
      const btn = this.root.querySelector(`#sk-${i}`) as HTMLButtonElement;
      btn.addEventListener('click', () => this.cb.onUseSkill(i));
      this.skillBtns.push(btn);
    }

    this.root.querySelector('#sk-lock')?.addEventListener('click', this.cb.onLockTarget);
    this.root.querySelector('#sk-switch')?.addEventListener('click', this.cb.onSwitchAlly);
    this.root.querySelector('#sk-pot')?.addEventListener('click', this.cb.onUsePotion);
    this.root.querySelector('#sk-tp')?.addEventListener('click', this.cb.onUseTeleport);
    this.root.querySelector('#hud-btn-inv')?.addEventListener('click', () => this.cb.onOpenPanel('inventory'));
    this.root.querySelector('#hud-btn-quests')?.addEventListener('click', () => this.cb.onOpenPanel('quests'));
    this.root.querySelector('#hud-btn-studio')?.addEventListener('click', this.cb.onOpenStudio);
    this.root.querySelector('#hud-open-map')?.addEventListener('click', () => this.cb.onOpenPanel('map'));
    this.root.querySelector('#hud-open-bestiary')?.addEventListener('click', () => this.cb.onOpenPanel('bestiary'));
    this.root.querySelector('#hud-btn-time')?.addEventListener('click', this.cb.onToggleTime);
    this.root.querySelector('#hud-btn-cam')?.addEventListener('click', this.cb.onToggleCamLock);

    const muteBtn = this.root.querySelector('#hud-btn-mute') as HTMLButtonElement;
    muteBtn.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      muteBtn.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
    });

    this.root.querySelector('#hud-btn-mp')?.addEventListener('click', () => this.cb.onConnectMp());

    const qualBtn = this.root.querySelector('#hud-btn-qual') as HTMLButtonElement;
    qualBtn.addEventListener('click', () => {
      const next = this.cb.onCycleQuality();
      qualBtn.textContent = `Qual: ${next.slice(0, 3).toUpperCase()}`;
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

  pushLog(text: string, color = '#e2e8f0'): void {
    const line = document.createElement('div');
    line.style.color = color;
    line.textContent = text;
    this.chatEl.appendChild(line);
    while (this.chatEl.children.length > 18) {
      this.chatEl.firstElementChild?.remove();
    }
    this.chatEl.scrollTop = this.chatEl.scrollHeight;
  }

  update(
    dt: number,
    playerName: string,
    role: string,
    px: number,
    pz: number,
    playerYaw: number,
    inventory: InventorySystem,
    combat: CombatSystem,
    monsters: MonsterManager,
    lootDrops: GroundLootItem[],
    aiActors: AIPlayerInstance[]
  ): void {
    const stats = inventory.computeStats();
    this.nameEl.textContent = playerName;
    this.unitMeta.textContent = `Lv.${inventory.level} · ${role}${stats.isDualWield ? ' (Dual)' : ''}`;
    this.colEl.textContent = `${inventory.col} Col`;

    // SAO Color-shifting HP bar!
    const hpPct = Math.max(0, Math.min(100, (combat.hp / stats.maxHp) * 100));
    this.hpFill.style.width = `${hpPct}%`;
    this.hpFill.style.background =
      hpPct > 50 ? 'var(--accent-emerald)' : hpPct > 20 ? 'var(--accent-amber)' : 'var(--accent-crimson)';
    this.hpText.textContent = `HP ${Math.ceil(combat.hp)} / ${stats.maxHp}`;

    this.spFill.style.width = `${Math.max(0, Math.min(100, (combat.sp / stats.maxSp) * 100))}%`;
    this.stamFill.style.width = `${Math.max(0, Math.min(100, (combat.stamina / stats.maxStamina) * 100))}%`;
    this.xpFill.style.width = `${Math.min(100, (inventory.xp / inventory.xpToNextLevel()) * 100)}%`;
    this.spText.textContent = `SP ${Math.floor(combat.sp)}/${stats.maxSp}`;

    const arts = inventory.getEquippedArtifactDefs();
    this.artBadgesEl.textContent = arts.length > 0 ? `Relics: ${arts.map((a) => a.name.split(' ')[0]).join(', ')}` : '';

    // Skill bar sync
    const skills = combat.getActiveSkills();
    for (let i = 0; i < 4; i++) {
      const btn = this.skillBtns[i];
      const sk = skills[i];
      const cd = combat.skillCooldowns[i];
      if (!sk) continue;
      btn.querySelector('.sk-name')!.textContent = sk.name.split(' ')[0];
      const cdSpan = btn.querySelector('.sk-cd')!;
      cdSpan.textContent = cd > 0.05 ? `${cd.toFixed(1)}s` : `${sk.spCost}sp`;
      btn.classList.toggle('cooling', cd > 0.05 || combat.sp < sk.spCost);
    }

    const totalPotions =
      (inventory.consumables['hp_potion_s'] || 0) +
      (inventory.consumables['hp_potion_m'] || 0) +
      (inventory.consumables['hp_potion_l'] || 0);
    this.potionCountEl.textContent = `${totalPotions}`;
    this.tpCountEl.textContent = `${inventory.consumables['tp_crystal'] || 0}`;

    this.zoneLabel.textContent = getBiomeDisplayName(getBiomeAt(px, pz));

    // Target / Boss HP Bar
    const target: MonsterInstance | null =
      combat.lockedTarget && combat.lockedTarget.state !== 'dead'
        ? combat.lockedTarget
        : combat.lastDamagedTarget && combat.lastDamagedTarget.state !== 'dead' && combat.lastDamagedTarget.pos.distanceTo({ x: px, y: 0, z: pz } as never) < 28
        ? combat.lastDamagedTarget
        : null;

    if (target) {
      this.targetBox.style.display = 'block';
      this.targetName.textContent = target.def.name;
      const statusTag = target.state === 'staggered' ? ' [STAGGERED!]' : target.chillTimer > 0 ? ' [CHILLED]' : '';
      this.targetMeta.textContent = `Lv.${target.def.level} · ${target.def.tier.toUpperCase()}${statusTag}`;

      if (target.def.tier === 'boss') {
        // Iconic 3-Layer SAO Boss HP Bar!
        const barSize = target.maxHp / 3;
        const barsLeft = Math.max(1, Math.ceil(target.hp / barSize));
        const currentBarHp = target.hp - (barsLeft - 1) * barSize;
        const pct = Math.max(0, Math.min(100, (currentBarHp / barSize) * 100));
        this.targetFill.style.width = `${pct}%`;
        this.targetFill.style.background =
          barsLeft === 3 ? '#22c55e' : barsLeft === 2 ? '#eab308' : '#ef4444';
        this.targetBarsEl.textContent = `Boss Bars: x${barsLeft} (${Math.ceil(target.hp)} / ${target.maxHp}) · Phase ${target.bossPhase}`;
      } else {
        const pct = Math.max(0, Math.min(100, (target.hp / target.maxHp) * 100));
        this.targetFill.style.width = `${pct}%`;
        this.targetFill.style.background = pct > 50 ? '#22c55e' : pct > 20 ? '#f59e0b' : '#ef4444';
        this.targetBarsEl.textContent = `${Math.ceil(target.hp)} / ${target.maxHp} HP`;
      }
    } else {
      this.targetBox.style.display = 'none';
    }

    // Minimap (throttled to ~15Hz for zero perf overhead)
    this.minimapTick += dt;
    if (this.minimapCtx && this.minimapTick >= 0.065) {
      this.minimapTick = 0;
      this.drawMinimap(px, pz, playerYaw, monsters.monsters, lootDrops, aiActors);
    }
  }

  private drawMinimap(
    px: number,
    pz: number,
    yaw: number,
    mobs: MonsterInstance[],
    drops: GroundLootItem[],
    aiActors: AIPlayerInstance[]
  ): void {
    const ctx = this.minimapCtx!;
    const size = 144;
    const half = size / 2;
    const scale = 0.72; // 100m radius view

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#122638';
    ctx.fillRect(0, 0, size, size);

    const toMap = (wx: number, wz: number): [number, number] => [
      half + (wx - px) * scale,
      half + (wz - pz) * scale,
    ];

    // Town Safe Zone circle
    const [tx, tz] = toMap(0, 0);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.arc(tx, tz, 50 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Lake circle
    const [lx, lz] = toMap(LAKE_CENTER.x, LAKE_CENTER.z);
    ctx.fillStyle = 'rgba(37, 150, 190, 0.45)';
    ctx.beginPath();
    ctx.arc(lx, lz, 54 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Boss Citadel marker
    const [cx, cz] = toMap(CITADEL_CENTER.x, CITADEL_CENTER.z);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx - 4, cz - 4, 8, 8);

    // Mobs
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (m.state === 'dead') continue;
      const [mx, mz] = toMap(m.pos.x, m.pos.z);
      if (mx < 0 || mx > size || mz < 0 || mz > size) continue;
      ctx.fillStyle = m.def.tier === 'boss' || m.def.tier === 'miniboss' ? '#fbbf24' : '#f87171';
      ctx.beginPath();
      ctx.arc(mx, mz, m.def.tier === 'boss' ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground Loot Drops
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
      ctx.arc(ax, az, a.inParty ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center Player Arrow
    ctx.translate(half, half);
    ctx.rotate(-yaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
