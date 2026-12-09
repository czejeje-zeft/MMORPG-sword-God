import { ARTIFACTS, ARTIFACTS_BY_ID } from '../data/artifacts';
import { MONSTERS } from '../data/monsters';
import { RARITY_COLORS, WEAPONS, WEAPONS_BY_ID } from '../data/weapons';
import { CONSUMABLES, InventorySystem, MATERIALS } from '../systems/InventorySystem';
import { CITADEL_CENTER, LAKE_CENTER } from '../world/terrainMath';

export type PanelTab = 'inventory' | 'forge' | 'shop' | 'map' | 'bestiary' | 'quests' | 'house';

export interface PanelCallbacks {
  onEquipChanged: () => void;
  onUseConsumable: (id: string) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onClose: () => void;
  onLog: (msg: string, color?: string) => void;
  onClaimQuestReward?: (questId: string) => void;
  getQuestHtml?: () => string;
}

export class PanelsUI {
  private readonly el: HTMLDivElement;
  private activeTab: PanelTab = 'inventory';

  constructor(
    parent: HTMLElement,
    private readonly inventory: InventorySystem,
    private readonly cb: PanelCallbacks
  ) {
    this.el = document.createElement('div');
    this.el.className = 'modal-overlay interactive';
    this.el.style.display = 'none';
    parent.appendChild(this.el);
  }

  isOpen(): boolean {
    return this.el.style.display === 'flex';
  }

  open(tab: PanelTab): void {
    this.activeTab = tab;
    this.el.style.display = 'flex';
    this.render();
  }

  close(): void {
    this.el.style.display = 'none';
    this.cb.onClose();
  }

  render(): void {
    const tabs: { id: PanelTab; label: string }[] = [
      { id: 'inventory', label: 'Gear & Artifacts' },
      { id: 'forge', label: 'Blacksmith Forge' },
      { id: 'shop', label: 'Merchant Shop' },
      { id: 'quests', label: 'Quests & Bounties' },
      { id: 'map', label: 'World Map' },
      { id: 'bestiary', label: 'Bestiary (24)' },
      { id: 'house', label: 'House Chest' },
    ];

    this.el.innerHTML = `
      <div class="sao-panel modal-shell">
        <div class="modal-header">
          <div class="modal-tabs">
            ${tabs
              .map(
                (t) =>
                  `<button class="sao-btn ${t.id === this.activeTab ? 'primary' : ''}" data-tab="${t.id}">${t.label}</button>`
              )
              .join('')}
          </div>
          <div style="display:flex;align-items:center;gap:14px;">
            <span style="color:var(--accent-amber);font-weight:700;">${this.inventory.col} Col</span>
            <button class="sao-btn" id="panel-close">Close [Esc]</button>
          </div>
        </div>
        <div class="modal-body" id="panel-body"></div>
      </div>
    `;

    this.el.querySelector('#panel-close')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = (btn as HTMLButtonElement).dataset.tab as PanelTab;
        this.render();
      });
    });

    const body = this.el.querySelector('#panel-body') as HTMLDivElement;
    if (this.activeTab === 'inventory') this.renderInventory(body);
    else if (this.activeTab === 'forge') this.renderForge(body);
    else if (this.activeTab === 'shop') this.renderShop(body);
    else if (this.activeTab === 'map') this.renderMap(body);
    else if (this.activeTab === 'bestiary') this.renderBestiary(body);
    else if (this.activeTab === 'house') this.renderHouseChest(body);
    else if (this.activeTab === 'quests') this.renderQuests(body);
  }

  private renderInventory(body: HTMLDivElement): void {
    const stats = this.inventory.computeStats();
    const dualUnlocked = this.inventory.isDualBladesUnlocked();

    body.innerHTML = `
      <div class="panel-grid-2">
        <div class="panel-col">
          <h3>Character Stats</h3>
          <div class="stat-summary">
            <div>Level: <b>${this.inventory.level}</b></div>
            <div>Attack: <b>${stats.atk}</b></div>
            <div>Defense: <b>${stats.def}</b></div>
            <div>Max HP: <b>${stats.maxHp}</b></div>
            <div>Max SP: <b>${stats.maxSp}</b></div>
            <div>Crit: <b>${Math.round(stats.critChance * 100)}%</b></div>
            <div>Move Spd: <b>${Math.round(stats.moveSpeed * 100)}%</b></div>
            <div>Cooldown Red: <b>${Math.round(stats.cooldownReduction * 100)}%</b></div>
            <div>Lifesteal: <b>${Math.round(stats.lifesteal * 100)}%</b></div>
            <div>Dual Blades: <b style="color:${dualUnlocked ? '#34d399' : '#94a3b8'}">${dualUnlocked ? 'UNLOCKED' : 'Lv.10 or Elucidator+Dark Repulser'}</b></div>
          </div>

          <h3 style="margin-top:14px;">Equipped Artifacts (2 Slots)</h3>
          <div class="equip-slots">
            ${[0, 1]
              .map((slotIdx) => {
                const aid = this.inventory.equippedArtifacts[slotIdx];
                const art = aid ? ARTIFACTS_BY_ID[aid] : null;
                return `<div class="equip-card">${
                  art
                    ? `<b style="color:${RARITY_COLORS[art.rarity]}">${art.name}</b><br><small>${art.description}</small>`
                    : `<span style="color:var(--text-dim)">Artifact Slot ${slotIdx + 1} (Empty)</span>`
                }</div>`;
              })
              .join('')}
          </div>

          <h3 style="margin-top:14px;">Consumables &amp; Materials</h3>
          <div class="item-list">
            ${Object.entries(this.inventory.consumables)
              .filter(([, q]) => q > 0)
              .map(([cid, qty]) => {
                const c = CONSUMABLES[cid];
                return `<div class="item-row">
                  <div><b>${c?.name || cid}</b> ×${qty}<br><small>${c?.description || ''}</small></div>
                  <button class="sao-btn" data-use-cons="${cid}">Use</button>
                </div>`;
              })
              .join('')}
            ${Object.entries(this.inventory.materials)
              .filter(([, q]) => q > 0)
              .map(([mid, qty]) => `<div class="item-row"><span>${MATERIALS[mid]?.name || mid}</span><b>×${qty}</b></div>`)
              .join('')}
          </div>
        </div>

        <div class="panel-col">
          <h3>Weapons (${this.inventory.bagWeapons.length})</h3>
          <div class="item-list">
            ${this.inventory.bagWeapons
              .map((ow) => {
                const w = WEAPONS_BY_ID[ow.weaponId];
                if (!w) return '';
                const isMain = ow.uid === this.inventory.equippedMainUid;
                const isOff = ow.uid === this.inventory.equippedOffhandUid;
                const atk = this.inventory.getWeaponEffectiveAtk(ow);
                return `<div class="item-row">
                  <div>
                    <b style="color:${RARITY_COLORS[w.rarity]}">${w.name} ${ow.upgradeLevel > 0 ? `+${ow.upgradeLevel}` : ''}</b>
                    ${isMain ? '<span class="tag-eq">MAIN</span>' : ''}
                    ${isOff ? '<span class="tag-eq">OFFHAND</span>' : ''}
                    <br><small>${w.category.toUpperCase()} · ATK ${atk} · DEF +${w.bonusDef}</small>
                  </div>
                  <div style="display:flex;gap:4px;">
                    ${w.category !== 'shield' ? `<button class="sao-btn" data-eq-main="${ow.uid}">Main</button>` : ''}
                    ${
                      w.category === 'shield' || w.category === 'sword_1h' || w.category === 'dagger'
                        ? `<button class="sao-btn" data-eq-off="${ow.uid}">Off</button>`
                        : ''
                    }
                  </div>
                </div>`;
              })
              .join('')}
          </div>

          <h3 style="margin-top:14px;">Artifacts Bag (${this.inventory.bagArtifacts.length})</h3>
          <div class="item-list">
            ${
              this.inventory.bagArtifacts.length === 0
                ? `<div style="color:var(--text-dim);font-size:12px;">Defeat monsters &amp; bosses to drop Ancient Artifacts!</div>`
                : this.inventory.bagArtifacts
                    .map((aid) => {
                      const a = ARTIFACTS_BY_ID[aid];
                      if (!a) return '';
                      return `<div class="item-row">
                        <div><b style="color:${RARITY_COLORS[a.rarity]}">${a.name}</b><br><small>${a.description}</small></div>
                        <div style="display:flex;gap:4px;">
                          <button class="sao-btn" data-art-s0="${aid}">Slot 1</button>
                          <button class="sao-btn" data-art-s1="${aid}">Slot 2</button>
                        </div>
                      </div>`;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-eq-main]').forEach((b) =>
      b.addEventListener('click', () => {
        const res = this.inventory.equipWeapon((b as HTMLButtonElement).dataset.eqMain!, 'main');
        if (!res.ok && res.reason) this.cb.onLog(res.reason, '#fbbf24');
        this.cb.onEquipChanged();
        this.render();
      })
    );
    body.querySelectorAll('[data-eq-off]').forEach((b) =>
      b.addEventListener('click', () => {
        const res = this.inventory.equipWeapon((b as HTMLButtonElement).dataset.eqOff!, 'offhand');
        if (!res.ok && res.reason) this.cb.onLog(res.reason, '#fbbf24');
        this.cb.onEquipChanged();
        this.render();
      })
    );
    body.querySelectorAll('[data-art-s0]').forEach((b) =>
      b.addEventListener('click', () => {
        this.inventory.equipArtifact((b as HTMLButtonElement).dataset.artS0!, 0);
        this.cb.onEquipChanged();
        this.render();
      })
    );
    body.querySelectorAll('[data-art-s1]').forEach((b) =>
      b.addEventListener('click', () => {
        this.inventory.equipArtifact((b as HTMLButtonElement).dataset.artS1!, 1);
        this.cb.onEquipChanged();
        this.render();
      })
    );
    body.querySelectorAll('[data-use-cons]').forEach((b) =>
      b.addEventListener('click', () => {
        this.cb.onUseConsumable((b as HTMLButtonElement).dataset.useCons!);
        this.render();
      })
    );
  }

  private renderForge(body: HTMLDivElement): void {
    const ores = this.inventory.materials['iron_ore'] || 0;
    const cores = this.inventory.materials['monster_core'] || 0;

    body.innerHTML = `
      <div style="margin-bottom:12px;font-size:13px;">
        <b>Lisbeth's Blacksmith Forge</b> — Reinforce Weapons from +0 to +10 (+12% Base ATK per level).<br>
        Available Materials: <b style="color:#4ade80">${ores} Iron Ore</b> · <b style="color:#38bdf8">${cores} Monster Cores</b>
      </div>
      <div class="item-list">
        ${this.inventory.bagWeapons
          .map((ow) => {
            const w = WEAPONS_BY_ID[ow.weaponId];
            if (!w) return '';
            const colCost = 85 + ow.upgradeLevel * 95;
            const oreCost = 1 + Math.floor(ow.upgradeLevel / 2);
            const needCore = ow.upgradeLevel >= 5 ? 1 : 0;
            const atkNow = this.inventory.getWeaponEffectiveAtk(ow);
            return `<div class="item-row">
              <div>
                <b style="color:${RARITY_COLORS[w.rarity]}">${w.name} +${ow.upgradeLevel}</b>
                <br><small>Current ATK: ${atkNow} · Cost: ${colCost} Col, ${oreCost} Ore${needCore ? ', 1 Monster Core' : ''}</small>
              </div>
              <button class="sao-btn primary" data-up="${ow.uid}" ${ow.upgradeLevel >= 10 ? 'disabled' : ''}>
                ${ow.upgradeLevel >= 10 ? 'MAX +10' : `Forge +${ow.upgradeLevel + 1}`}
              </button>
            </div>`;
          })
          .join('')}
      </div>
    `;

    body.querySelectorAll('[data-up]').forEach((b) =>
      b.addEventListener('click', () => {
        const res = this.inventory.upgradeWeapon((b as HTMLButtonElement).dataset.up!);
        this.cb.onLog(res.message, res.ok ? '#34d399' : '#f87171');
        this.cb.onEquipChanged();
        this.render();
      })
    );
  }

  private renderShop(body: HTMLDivElement): void {
    const shopWeaponIds = ['iron_starter_blade', 'steel_foil', 'knights_broadsword', 'iron_kite_shield', 'lambent_light'];
    body.innerHTML = `
      <div class="panel-grid-2">
        <div class="panel-col">
          <h3>Buy Potions, Crystals &amp; Weapons</h3>
          <div class="item-list">
            ${Object.values(CONSUMABLES)
              .map(
                (c) => `<div class="item-row">
                <div><b>${c.name}</b><br><small>${c.description}</small></div>
                <button class="sao-btn primary" data-buy-cons="${c.id}">${c.price} Col</button>
              </div>`
              )
              .join('')}
            ${shopWeaponIds
              .map((wid) => {
                const w = WEAPONS_BY_ID[wid];
                return `<div class="item-row">
                  <div><b style="color:${RARITY_COLORS[w.rarity]}">${w.name}</b><br><small>ATK ${w.baseAtk} · DEF +${w.bonusDef}</small></div>
                  <button class="sao-btn primary" data-buy-wep="${w.id}">${w.price} Col</button>
                </div>`;
              })
              .join('')}
          </div>
        </div>
        <div class="panel-col">
          <h3>Sell Materials &amp; Spare Weapons</h3>
          <div class="item-list">
            ${Object.entries(this.inventory.materials)
              .filter(([, q]) => q > 0)
              .map(([mid, qty]) => {
                const m = MATERIALS[mid];
                const price = m?.price || 15;
                return `<div class="item-row">
                  <div><b>${m?.name || mid}</b> ×${qty}</div>
                  <button class="sao-btn" data-sell-mat="${mid}">Sell 1 (+${price} Col)</button>
                </div>`;
              })
              .join('')}
            ${this.inventory.bagWeapons
              .filter((w) => w.uid !== this.inventory.equippedMainUid && w.uid !== this.inventory.equippedOffhandUid)
              .map((ow) => {
                const w = WEAPONS_BY_ID[ow.weaponId];
                const val = Math.round((w?.price || 60) * 0.45);
                return `<div class="item-row">
                  <div><b>${w?.name} +${ow.upgradeLevel}</b></div>
                  <button class="sao-btn" data-sell-wep="${ow.uid}">Sell (+${val} Col)</button>
                </div>`;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-buy-cons]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = (b as HTMLButtonElement).dataset.buyCons!;
        const c = CONSUMABLES[id];
        if (this.inventory.col < c.price) {
          this.cb.onLog(`Not enough Col (${c.price} needed).`, '#f87171');
          return;
        }
        this.inventory.col -= c.price;
        this.inventory.addConsumable(id, 1);
        this.cb.onLog(`Purchased ${c.name}.`, '#34d399');
        this.render();
      })
    );
    body.querySelectorAll('[data-buy-wep]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = (b as HTMLButtonElement).dataset.buyWep!;
        const w = WEAPONS_BY_ID[id];
        if (this.inventory.col < w.price) {
          this.cb.onLog(`Not enough Col (${w.price} needed).`, '#f87171');
          return;
        }
        this.inventory.col -= w.price;
        this.inventory.addWeapon(id, 0);
        this.cb.onLog(`Purchased ${w.name}!`, '#34d399');
        this.render();
      })
    );
    body.querySelectorAll('[data-sell-mat]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = (b as HTMLButtonElement).dataset.sellMat!;
        if ((this.inventory.materials[id] || 0) <= 0) return;
        this.inventory.materials[id]--;
        const val = MATERIALS[id]?.price || 15;
        this.inventory.col += val;
        this.render();
      })
    );
    body.querySelectorAll('[data-sell-wep]').forEach((b) =>
      b.addEventListener('click', () => {
        const uid = (b as HTMLButtonElement).dataset.sellWep!;
        const idx = this.inventory.bagWeapons.findIndex((w) => w.uid === uid);
        if (idx === -1) return;
        const w = WEAPONS_BY_ID[this.inventory.bagWeapons[idx].weaponId];
        this.inventory.col += Math.round((w?.price || 60) * 0.45);
        this.inventory.bagWeapons.splice(idx, 1);
        this.render();
      })
    );
  }

  private renderMap(body: HTMLDivElement): void {
    // Teleport arrival points offset +3.6m south of each Waystone crystal pillar for unobstructed spawns
    const waystones = [
      { label: 'Sword Haven — Town Fountain (Safe Zone)', x: 0, z: 12 },
      { label: 'Player House Front Porch (-28, 13)', x: -28, z: 13 },
      { label: 'Emerald Starter Meadows (Lv 1-4)', x: 112, z: 11.6 },
      { label: 'Whispering Pine Forest Shrine (Lv 5-9)', x: -145, z: -11.4 },
      { label: 'Crystal Lake Shrine Island (Lv 8-13)', x: LAKE_CENTER.x + 4, z: LAKE_CENTER.z - 0.4 },
      { label: 'Sunken Stone Ruins (Lv 11-16)', x: 64, z: 138 },
      { label: 'Grand Boss Citadel Approach (Lv 14-22)', x: CITADEL_CENTER.x, z: CITADEL_CENTER.z + 46.5 },
    ];
    body.innerHTML = `
      <div class="panel-grid-2">
        <div class="panel-col">
          <h3>Aincrad Floor 1 — Waystone Fast Travel</h3>
          <div class="item-list">
            ${waystones
              .map(
                (w, i) => `<div class="item-row">
                  <span>${w.label}</span>
                  <button class="sao-btn primary" data-ws="${i}">Teleport</button>
                </div>`
              )
              .join('')}
          </div>
        </div>
        <div class="panel-col">
          <h3>Biome Guide</h3>
          <div style="font-size:13px;line-height:1.65;color:#cbd5e1;">
            <p><b>Center (0,0):</b> Sword Haven Safe Zone — Player House, Tavern, Blacksmith, Shops.</p>
            <p><b>East Bridge → Meadows:</b> Lv 1–4 Boars, Wolves, Stags, Goblins.</p>
            <p><b>West Gate → Whispering Forest:</b> Lv 5–9 Lynx, Treants, Kobolds, Nepenthes Queen.</p>
            <p><b>South River → Crystal Lake &amp; Ruins:</b> Lv 8–16 Turtles, Slimes, Serpents, Golems, Nicholas Mini-Boss.</p>
            <p><b>North Highlands → Boss Citadel:</b> Lv 14–22 Gargoyles, Minotaurs, Drakes, Dread Knights, &amp; Floor Boss <b>Illfang the Kobold Lord</b>.</p>
          </div>
        </div>
      </div>
    `;
    body.querySelectorAll('[data-ws]').forEach((b) =>
      b.addEventListener('click', () => {
        const w = waystones[Number((b as HTMLButtonElement).dataset.ws)];
        this.cb.onFastTravel(w.x, w.z, w.label);
        this.close();
      })
    );
  }

  private renderBestiary(body: HTMLDivElement): void {
    body.innerHTML = `
      <div style="margin-bottom:10px;font-size:13px;">
        <b>World Bestiary (${MONSTERS.length} Monster Species)</b> &amp; <b>Relic Catalog (${ARTIFACTS.length} Artifacts)</b>
      </div>
      <div class="panel-grid-2">
        <div class="panel-col item-list" style="max-height:420px;">
          ${MONSTERS.map(
            (m) => `<div class="item-row">
              <div>
                <b>Lv.${m.level} ${m.name}</b> <small style="color:#7dd3fc">[${m.biome}]</small>
                <br><small>HP ${m.maxHp} · ATK ${m.atk} · Drops: ${m.drops.map((d) => WEAPONS_BY_ID[d.itemId]?.name || ARTIFACTS_BY_ID[d.itemId]?.name || d.itemId).join(', ')}</small>
              </div>
            </div>`
          ).join('')}
        </div>
        <div class="panel-col item-list" style="max-height:420px;">
          ${ARTIFACTS.map(
            (a) => `<div class="item-row">
              <div><b style="color:${RARITY_COLORS[a.rarity]}">${a.name}</b><br><small>${a.description}</small></div>
            </div>`
          ).join('')}
          ${WEAPONS.slice(0, 6)
            .map(
              (w) => `<div class="item-row">
                <div><b style="color:${RARITY_COLORS[w.rarity]}">${w.name}</b><br><small>${w.description}</small></div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  private renderHouseChest(body: HTMLDivElement): void {
    const unequippedBagArts = this.inventory.bagArtifacts.filter(
      (aid) => this.inventory.equippedArtifacts[0] !== aid && this.inventory.equippedArtifacts[1] !== aid
    );
    body.innerHTML = `
      <div class="panel-grid-2">
        <div class="panel-col">
          <h3>Bag Gear &amp; Artifacts (Store in House)</h3>
          <div class="item-list">
            ${this.inventory.bagWeapons
              .filter((w) => w.uid !== this.inventory.equippedMainUid && w.uid !== this.inventory.equippedOffhandUid)
              .map((ow) => {
                const w = WEAPONS_BY_ID[ow.weaponId];
                return `<div class="item-row">
                  <span>${w?.name} +${ow.upgradeLevel}</span>
                  <button class="sao-btn" data-stash="${ow.uid}">Stash</button>
                </div>`;
              })
              .join('')}
            ${unequippedBagArts
              .map((aid, idx) => {
                const a = ARTIFACTS_BY_ID[aid];
                return `<div class="item-row">
                  <span style="color:${a ? RARITY_COLORS[a.rarity] : '#fff'}">[Artifact] ${a?.name || aid}</span>
                  <button class="sao-btn" data-stash-art="${idx}">Stash</button>
                </div>`;
              })
              .join('')}
          </div>
        </div>
        <div class="panel-col">
          <h3>Player House Chest (${this.inventory.houseWeapons.length} Wep · ${this.inventory.houseArtifacts.length} Relic)</h3>
          <div class="item-list">
            ${this.inventory.houseWeapons
              .map((ow) => {
                const w = WEAPONS_BY_ID[ow.weaponId];
                return `<div class="item-row">
                  <span>${w?.name} +${ow.upgradeLevel}</span>
                  <button class="sao-btn primary" data-take="${ow.uid}">Take</button>
                </div>`;
              })
              .join('')}
            ${this.inventory.houseArtifacts
              .map((aid, idx) => {
                const a = ARTIFACTS_BY_ID[aid];
                return `<div class="item-row">
                  <span style="color:${a ? RARITY_COLORS[a.rarity] : '#fff'}">[Artifact] ${a?.name || aid}</span>
                  <button class="sao-btn primary" data-take-art="${idx}">Take</button>
                </div>`;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;
    body.querySelectorAll('[data-stash]').forEach((b) =>
      b.addEventListener('click', () => {
        const uid = (b as HTMLButtonElement).dataset.stash!;
        const idx = this.inventory.bagWeapons.findIndex((w) => w.uid === uid);
        if (idx >= 0) {
          this.inventory.houseWeapons.push(this.inventory.bagWeapons.splice(idx, 1)[0]);
          this.cb.onEquipChanged();
          this.render();
        }
      })
    );
    body.querySelectorAll('[data-take]').forEach((b) =>
      b.addEventListener('click', () => {
        const uid = (b as HTMLButtonElement).dataset.take!;
        const idx = this.inventory.houseWeapons.findIndex((w) => w.uid === uid);
        if (idx >= 0) {
          this.inventory.bagWeapons.push(this.inventory.houseWeapons.splice(idx, 1)[0]);
          this.cb.onEquipChanged();
          this.render();
        }
      })
    );
    body.querySelectorAll('[data-stash-art]').forEach((b) =>
      b.addEventListener('click', () => {
        const aid = unequippedBagArts[Number((b as HTMLButtonElement).dataset.stashArt)];
        const realIdx = this.inventory.bagArtifacts.indexOf(aid);
        if (realIdx >= 0) {
          this.inventory.houseArtifacts.push(this.inventory.bagArtifacts.splice(realIdx, 1)[0]);
          this.cb.onEquipChanged();
          this.render();
        }
      })
    );
    body.querySelectorAll('[data-take-art]').forEach((b) =>
      b.addEventListener('click', () => {
        const idx = Number((b as HTMLButtonElement).dataset.takeArt);
        if (idx >= 0 && idx < this.inventory.houseArtifacts.length) {
          this.inventory.bagArtifacts.push(this.inventory.houseArtifacts.splice(idx, 1)[0]);
          this.cb.onEquipChanged();
          this.render();
        }
      })
    );
  }

  private renderQuests(body: HTMLDivElement): void {
    if (this.cb.getQuestHtml) {
      body.innerHTML = this.cb.getQuestHtml();
      body.querySelectorAll('[data-claim-quest]').forEach((b) =>
        b.addEventListener('click', () => {
          this.cb.onClaimQuestReward?.((b as HTMLButtonElement).dataset.claimQuest!);
          this.render();
        })
      );
    } else {
      body.innerHTML = `<p style="color:var(--text-dim)">Quest Board initializes in Schedule 4.</p>`;
    }
  }
}
