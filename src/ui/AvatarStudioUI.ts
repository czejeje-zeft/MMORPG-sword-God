import * as THREE from 'three';
import {
  ArmorStyle,
  AvatarConfig,
  BackStyle,
  BodyBuild,
  CHARACTER_PRESETS,
  CharacterPreset,
  HAIR_PALETTE,
  HairStyle,
  HeadgearStyle,
  PRESETS_BY_ID,
  SKIN_PALETTE,
} from '../data/characters';
import { WEAPONS_BY_ID } from '../data/weapons';
import { AvatarAnimator } from '../entities/AvatarAnimator';
import { AvatarJoints, createAvatarRig } from '../entities/AvatarRig';

const BODY_BUILDS: { id: BodyBuild; label: string }[] = [
  { id: 'slim', label: 'Slim' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'petite', label: 'Petite' },
  { id: 'vanguard', label: 'Vanguard' },
];

const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'spiky', label: 'Spiky Hero' },
  { id: 'long_flow', label: 'Long Flowing' },
  { id: 'side_braids', label: 'Side Braids' },
  { id: 'ponytail', label: 'High Ponytail' },
  { id: 'bob', label: 'Sleek Bob' },
  { id: 'topknot', label: 'Ronin Topknot' },
  { id: 'messy', label: 'Messy Rogue' },
  { id: 'twintails', label: 'Twin-Tails' },
  { id: 'swept', label: 'Noble Swept' },
  { id: 'mane', label: 'Wild Mane' },
];

const ARMOR_STYLES: { id: ArmorStyle; label: string }[] = [
  { id: 'trenchcoat', label: 'Blackwyrm Trenchcoat' },
  { id: 'knights_dawn', label: 'Knights of Dawn' },
  { id: 'sovereign_plate', label: 'Sovereign Plate' },
  { id: 'ranger_tunic', label: 'Forest Ranger Tunic' },
  { id: 'ronin_haori', label: 'Eastern Ronin Haori' },
  { id: 'shadow_shroud', label: 'Shadow Shroud' },
  { id: 'valkyrie_mail', label: 'Valkyrie Scale Mail' },
  { id: 'astral_coat', label: 'Astral Spellblade Coat' },
];

const HEADGEARS: { id: HeadgearStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'hood', label: 'Ranger Hood' },
  { id: 'circlet', label: 'Winged Circlet' },
  { id: 'mask', label: 'Shadow Mask' },
  { id: 'visor', label: 'Knight Visor' },
  { id: 'bandana', label: 'Adventurer Bandana' },
];

const BACK_ACCESSORIES: { id: BackStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'cape', label: 'Hero Cape' },
  { id: 'scarf', label: 'Traveler Scarf' },
  { id: 'scabbards', label: 'Dual Scabbards' },
  { id: 'wings', label: 'Crystal Wings' },
];

export interface AvatarStudioOptions {
  mode: 'create' | 'customize';
  initialConfig?: AvatarConfig;
  onConfirm: (config: AvatarConfig, preset: CharacterPreset) => void;
  onCancel?: () => void;
}

export class AvatarStudioUI {
  private readonly el: HTMLDivElement;
  private config: AvatarConfig;
  private activePreset: CharacterPreset;

  private previewRenderer!: THREE.WebGLRenderer;
  private previewScene!: THREE.Scene;
  private previewCam!: THREE.PerspectiveCamera;
  private previewJoints!: AvatarJoints;
  private previewAnimator = new AvatarAnimator();
  private resizeObs: ResizeObserver | null = null;
  private rafId = 0;
  private previewYaw = 0.35;
  private dragging = false;
  private lastX = 0;
  private readonly onWinPointerUp = (): void => {
    this.dragging = false;
  };
  private readonly onWinPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.previewYaw += (e.clientX - this.lastX) * 0.012;
    this.lastX = e.clientX;
  };

  constructor(parent: HTMLElement, private readonly opts: AvatarStudioOptions) {
    const startPreset = opts.initialConfig
      ? PRESETS_BY_ID[opts.initialConfig.presetId] || CHARACTER_PRESETS[0]
      : CHARACTER_PRESETS[0];

    this.activePreset = startPreset;
    this.config = opts.initialConfig
      ? { ...opts.initialConfig }
      : { ...startPreset.avatar };

    this.el = document.createElement('div');
    this.el.className = 'studio-overlay interactive';
    this.el.innerHTML = this.renderTemplate();
    parent.appendChild(this.el);

    this.initPreview3D();
    this.bindEvents();
    this.refreshUI();
  }

  private renderTemplate(): string {
    return `
      <div class="studio-shell sao-panel">
        <div class="studio-header">
          <div>
            <h2>${this.opts.mode === 'create' ? 'AINCRAD AVATAR CREATION' : 'WARDROBE MIRROR — AVATAR STUDIO'}</h2>
            <p class="studio-sub">Select from 12 Hero Archetypes and customize body, hair, outfit, colors &amp; gear.</p>
          </div>
          <div style="display:flex;gap:10px;">
            ${this.opts.onCancel ? `<button class="sao-btn" id="studio-cancel">Close</button>` : ''}
            <button class="sao-btn" id="studio-random">Randomize Look</button>
            <button class="sao-btn primary" id="studio-confirm">
              ${this.opts.mode === 'create' ? 'LINK START!' : 'Apply Appearance'}
            </button>
          </div>
        </div>

        <div class="studio-body">
          <!-- Column 1: 12 Archetypes -->
          <div class="studio-presets" id="studio-preset-list"></div>

          <!-- Column 2: Live 3D Turntable -->
          <div class="studio-stage">
            <div class="studio-canvas-wrap" id="studio-canvas-wrap"></div>
            <div class="studio-preset-card" id="studio-preset-info"></div>
          </div>

          <!-- Column 3: Customization Controls -->
          <div class="studio-controls">
            <div class="ctrl-group">
              <label>Adventurer Name</label>
              <input type="text" id="inp-name" maxlength="18" class="sao-input" />
            </div>

            <div class="ctrl-row">
              <div class="ctrl-group">
                <label>Body Build</label>
                <select id="sel-build" class="sao-input">
                  ${BODY_BUILDS.map((b) => `<option value="${b.id}">${b.label}</option>`).join('')}
                </select>
              </div>
              <div class="ctrl-group">
                <label>Hair Style (10)</label>
                <select id="sel-hair" class="sao-input">
                  ${HAIR_STYLES.map((h) => `<option value="${h.id}">${h.label}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="ctrl-group">
              <label>Hair Color</label>
              <div class="swatch-row" id="swatches-hair"></div>
            </div>

            <div class="ctrl-group">
              <label>Skin Tone</label>
              <div class="swatch-row" id="swatches-skin"></div>
            </div>

            <div class="ctrl-row">
              <div class="ctrl-group">
                <label>Armor / Outfit Set (8)</label>
                <select id="sel-armor" class="sao-input">
                  ${ARMOR_STYLES.map((a) => `<option value="${a.id}">${a.label}</option>`).join('')}
                </select>
              </div>
              <div class="ctrl-group">
                <label>Eye Color</label>
                <input type="color" id="inp-eye-color" class="sao-color" />
              </div>
            </div>

            <div class="ctrl-row-3">
              <div class="ctrl-group">
                <label>Primary Dye</label>
                <input type="color" id="inp-col-primary" class="sao-color" />
              </div>
              <div class="ctrl-group">
                <label>Secondary Dye</label>
                <input type="color" id="inp-col-secondary" class="sao-color" />
              </div>
              <div class="ctrl-group">
                <label>Accent Trim</label>
                <input type="color" id="inp-col-accent" class="sao-color" />
              </div>
            </div>

            <div class="ctrl-row">
              <div class="ctrl-group">
                <label>Headgear</label>
                <select id="sel-headgear" class="sao-input">
                  ${HEADGEARS.map((h) => `<option value="${h.id}">${h.label}</option>`).join('')}
                </select>
              </div>
              <div class="ctrl-group">
                <label>Back Accessory</label>
                <select id="sel-back" class="sao-input">
                  ${BACK_ACCESSORIES.map((b) => `<option value="${b.id}">${b.label}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private initPreview3D(): void {
    const wrap = this.el.querySelector('#studio-canvas-wrap') as HTMLDivElement;
    const w = Math.max(wrap.clientWidth, 300);
    const h = Math.max(wrap.clientHeight, 360);

    this.previewScene = new THREE.Scene();
    this.previewScene.background = new THREE.Color('#0d1726');
    this.previewCam = new THREE.PerspectiveCamera(38, w / h, 0.1, 40);
    this.previewCam.position.set(0, 1.32, 4.35);
    this.previewCam.lookAt(0, 0.94, 0);

    this.previewRenderer = new THREE.WebGLRenderer({ antialias: true });
    this.previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.previewRenderer.setSize(w, h);
    this.previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
    wrap.appendChild(this.previewRenderer.domElement);

    const syncSize = () => {
      const cw = wrap.clientWidth;
      const ch = wrap.clientHeight;
      if (cw > 10 && ch > 10) {
        this.previewCam.aspect = cw / ch;
        this.previewCam.updateProjectionMatrix();
        this.previewRenderer.setSize(cw, ch);
      }
    };
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObs = new ResizeObserver(syncSize);
      this.resizeObs.observe(wrap);
    }

    const hemi = new THREE.HemisphereLight('#d6eeff', '#334155', 1.3);
    const keyLight = new THREE.DirectionalLight('#fff5de', 2.2);
    keyLight.position.set(2.5, 4.2, 4.0);
    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.1);
    rimLight.position.set(-3.0, 2.5, -2.5);
    this.previewScene.add(hemi, keyLight, rimLight);

    // Pedestal disc + luminous SAO ring
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.12, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: '#2b3b52', metalness: 0.35, roughness: 0.45 })
    );
    ped.position.y = -0.06;
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.025, 6, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    glowRing.rotation.x = Math.PI / 2;
    this.previewScene.add(ped, glowRing);

    const mw = WEAPONS_BY_ID[this.activePreset.starterWeaponId] || WEAPONS_BY_ID['iron_starter_blade'];
    const ow = this.activePreset.starterOffhandId ? WEAPONS_BY_ID[this.activePreset.starterOffhandId] : null;
    this.previewJoints = createAvatarRig(this.config, mw, ow, []);
    this.previewScene.add(this.previewJoints.root);

    const canvas = this.previewRenderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
    });
    window.addEventListener('pointerup', this.onWinPointerUp);
    window.addEventListener('pointermove', this.onWinPointerMove);

    // Render frame 1 synchronously after syncing layout
    syncSize();
    this.previewJoints.root.rotation.y = this.previewYaw;
    this.previewAnimator.update(this.previewJoints, 0.016, 'idle', 0);
    this.previewRenderer.render(this.previewScene, this.previewCam);

    let last = performance.now();
    const renderLoop = (now: number) => {
      syncSize();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!this.dragging) {
        this.previewYaw += dt * 0.55;
      }
      this.previewJoints.root.rotation.y = this.previewYaw;
      this.previewAnimator.update(this.previewJoints, dt, 'idle', 0);
      this.previewRenderer.render(this.previewScene, this.previewCam);
      this.rafId = requestAnimationFrame(renderLoop);
    };
    this.rafId = requestAnimationFrame(renderLoop);
  }

  private bindEvents(): void {
    const presetList = this.el.querySelector('#studio-preset-list') as HTMLDivElement;
    CHARACTER_PRESETS.forEach((p, idx) => {
      const card = document.createElement('button');
      card.className = 'preset-item';
      card.dataset.presetId = p.id;
      card.innerHTML = `
        <div class="preset-num">#${idx + 1}</div>
        <div class="preset-meta">
          <div class="preset-name">${p.name}</div>
          <div class="preset-role">${p.title} · ${p.role}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.activePreset = p;
        this.config = { ...p.avatar };
        this.rebuildPreviewModel();
        this.refreshUI();
      });
      presetList.appendChild(card);
    });

    const hairSwatches = this.el.querySelector('#swatches-hair') as HTMLDivElement;
    HAIR_PALETTE.forEach((hex) => {
      const sw = document.createElement('button');
      sw.className = 'swatch-btn';
      sw.style.background = hex;
      sw.addEventListener('click', () => {
        this.config.hairColor = hex;
        this.rebuildPreviewModel();
      });
      hairSwatches.appendChild(sw);
    });
    const customHair = document.createElement('input');
    customHair.type = 'color';
    customHair.className = 'sao-color-mini';
    customHair.value = this.config.hairColor;
    customHair.addEventListener('input', () => {
      this.config.hairColor = customHair.value;
      this.rebuildPreviewModel();
    });
    hairSwatches.appendChild(customHair);

    const skinSwatches = this.el.querySelector('#swatches-skin') as HTMLDivElement;
    SKIN_PALETTE.forEach((hex) => {
      const sw = document.createElement('button');
      sw.className = 'swatch-btn';
      sw.style.background = hex;
      sw.addEventListener('click', () => {
        this.config.skinColor = hex;
        this.rebuildPreviewModel();
      });
      skinSwatches.appendChild(sw);
    });

    const bindInput = (selector: string, handler: (val: string) => void) => {
      const el = this.el.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
      el.addEventListener('input', () => {
        handler(el.value);
        this.rebuildPreviewModel();
      });
    };

    bindInput('#inp-name', (v) => (this.config.displayName = v));
    bindInput('#sel-build', (v) => (this.config.bodyBuild = v as BodyBuild));
    bindInput('#sel-hair', (v) => (this.config.hairStyle = v as HairStyle));
    bindInput('#sel-armor', (v) => (this.config.armorStyle = v as ArmorStyle));
    bindInput('#inp-eye-color', (v) => (this.config.eyeColor = v));
    bindInput('#inp-col-primary', (v) => (this.config.primaryColor = v));
    bindInput('#inp-col-secondary', (v) => (this.config.secondaryColor = v));
    bindInput('#inp-col-accent', (v) => (this.config.accentColor = v));
    bindInput('#sel-headgear', (v) => (this.config.headgear = v as HeadgearStyle));
    bindInput('#sel-back', (v) => (this.config.backAccessory = v as BackStyle));

    this.el.querySelector('#studio-random')?.addEventListener('click', () => {
      const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
      this.activePreset = pick(CHARACTER_PRESETS);
      this.config = {
        ...this.activePreset.avatar,
        displayName: this.config.displayName || this.activePreset.name,
        bodyBuild: pick(BODY_BUILDS).id,
        hairStyle: pick(HAIR_STYLES).id,
        hairColor: pick(HAIR_PALETTE),
        skinColor: pick(SKIN_PALETTE),
        armorStyle: pick(ARMOR_STYLES).id,
        headgear: pick(HEADGEARS).id,
        backAccessory: pick(BACK_ACCESSORIES).id,
        primaryColor: `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`,
        secondaryColor: `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`,
      };
      this.rebuildPreviewModel();
      this.refreshUI();
    });

    this.el.querySelector('#studio-confirm')?.addEventListener('click', () => {
      const cleanName = (this.config.displayName || this.activePreset.name).trim();
      this.config.displayName = cleanName || this.activePreset.name;
      this.opts.onConfirm({ ...this.config }, this.activePreset);
    });

    this.el.querySelector('#studio-cancel')?.addEventListener('click', () => {
      this.opts.onCancel?.();
    });
  }

  private rebuildPreviewModel(): void {
    const mw = WEAPONS_BY_ID[this.activePreset.starterWeaponId] || WEAPONS_BY_ID['iron_starter_blade'];
    const ow = this.activePreset.starterOffhandId ? WEAPONS_BY_ID[this.activePreset.starterOffhandId] : null;
    this.previewJoints.rebuild(this.config, mw, ow, []);
  }

  private refreshUI(): void {
    this.el.querySelectorAll('.preset-item').forEach((node) => {
      const btn = node as HTMLButtonElement;
      btn.classList.toggle('active', btn.dataset.presetId === this.activePreset.id);
    });

    (this.el.querySelector('#inp-name') as HTMLInputElement).value = this.config.displayName;
    (this.el.querySelector('#sel-build') as HTMLSelectElement).value = this.config.bodyBuild;
    (this.el.querySelector('#sel-hair') as HTMLSelectElement).value = this.config.hairStyle;
    (this.el.querySelector('#sel-armor') as HTMLSelectElement).value = this.config.armorStyle;
    (this.el.querySelector('#inp-eye-color') as HTMLInputElement).value = this.config.eyeColor;
    (this.el.querySelector('#inp-col-primary') as HTMLInputElement).value = this.config.primaryColor;
    (this.el.querySelector('#inp-col-secondary') as HTMLInputElement).value = this.config.secondaryColor;
    (this.el.querySelector('#inp-col-accent') as HTMLInputElement).value = this.config.accentColor;
    (this.el.querySelector('#sel-headgear') as HTMLSelectElement).value = this.config.headgear;
    (this.el.querySelector('#sel-back') as HTMLSelectElement).value = this.config.backAccessory;

    const p = this.activePreset;
    const starterW = WEAPONS_BY_ID[p.starterWeaponId]?.name || 'Iron Sword';
    (this.el.querySelector('#studio-preset-info') as HTMLDivElement).innerHTML = `
      <div class="info-title">${p.name} — <span>${p.title}</span></div>
      <div class="info-bio">${p.bio}</div>
      <div class="info-stats">
        <span>Weapon: <b>${starterW}</b></span>
        <span>ATK +${p.statBonuses.atk}</span>
        <span>DEF +${p.statBonuses.def}</span>
        <span>HP +${p.statBonuses.hp}</span>
        <span>CRIT +${Math.round(p.statBonuses.crit * 100)}%</span>
      </div>
    `;
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObs?.disconnect();
    window.removeEventListener('pointerup', this.onWinPointerUp);
    window.removeEventListener('pointermove', this.onWinPointerMove);
    this.previewJoints.dispose();
    this.previewRenderer.dispose();
    this.el.remove();
  }
}
