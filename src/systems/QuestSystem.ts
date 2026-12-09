import { QUESTS, QuestDef } from '../data/quests';
import { WEAPONS_BY_ID } from '../data/weapons';
import { ARTIFACTS_BY_ID } from '../data/artifacts';
import { CONSUMABLES, InventorySystem } from './InventorySystem';

export interface QuestProgress {
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export class QuestSystem {
  readonly state: Record<string, QuestProgress> = {};

  constructor() {
    for (const q of QUESTS) {
      this.state[q.id] = { progress: 0, completed: false, claimed: false };
    }
  }

  recordKill(monsterId: string): QuestDef[] {
    const newlyCompleted: QuestDef[] = [];
    for (const q of QUESTS) {
      const st = this.state[q.id];
      if (st.claimed || st.completed) continue;
      if (q.targetMonsterIds.length === 0 || q.targetMonsterIds.includes(monsterId)) {
        st.progress = Math.min(q.requiredCount, st.progress + 1);
        if (st.progress >= q.requiredCount) {
          st.completed = true;
          newlyCompleted.push(q);
        }
      }
    }
    return newlyCompleted;
  }

  claimReward(questId: string, inventory: InventorySystem): { ok: boolean; message: string } {
    const q = QUESTS.find((item) => item.id === questId);
    const st = this.state[questId];
    if (!q || !st) return { ok: false, message: 'Quest not found.' };
    if (!st.completed || st.claimed) return { ok: false, message: 'Quest objectives not yet complete.' };

    inventory.col += q.rewardCol;
    inventory.grantXp(q.rewardXp);
    const bonuses: string[] = [`+${q.rewardCol} Col`, `+${q.rewardXp} XP`];

    if (q.rewardWeaponId && WEAPONS_BY_ID[q.rewardWeaponId]) {
      inventory.addWeapon(q.rewardWeaponId, 0);
      bonuses.push(WEAPONS_BY_ID[q.rewardWeaponId].name);
    }
    if (q.rewardArtifactId && ARTIFACTS_BY_ID[q.rewardArtifactId]) {
      inventory.addArtifact(q.rewardArtifactId);
      bonuses.push(`[Artifact] ${ARTIFACTS_BY_ID[q.rewardArtifactId].name}`);
    }
    if (q.rewardConsumableId && CONSUMABLES[q.rewardConsumableId]) {
      inventory.addConsumable(q.rewardConsumableId, q.rewardQty || 1);
      bonuses.push(`${CONSUMABLES[q.rewardConsumableId].name} ×${q.rewardQty || 1}`);
    }

    if (q.repeatable) {
      st.progress = 0;
      st.completed = false;
      st.claimed = false;
    } else {
      st.claimed = true;
    }

    return { ok: true, message: `Quest Completed (${q.title}): ${bonuses.join(', ')}` };
  }

  renderHtml(): string {
    return `
      <div style="margin-bottom:10px;font-size:13px;">
        <b>Aincrad Floor 1 Quests &amp; Guild Bounties</b> — Complete objectives across the open world and claim rewards here or at the Guild Tavern!
      </div>
      <div class="item-list">
        ${QUESTS.map((q) => {
          const st = this.state[q.id];
          const rewardList = [
            `${q.rewardCol} Col`,
            `${q.rewardXp} XP`,
            q.rewardWeaponId ? WEAPONS_BY_ID[q.rewardWeaponId]?.name : null,
            q.rewardArtifactId ? ARTIFACTS_BY_ID[q.rewardArtifactId]?.name : null,
            q.rewardConsumableId ? `${CONSUMABLES[q.rewardConsumableId]?.name} ×${q.rewardQty || 1}` : null,
          ]
            .filter(Boolean)
            .join(' · ');

          return `<div class="item-row">
            <div>
              <b style="color:${st.claimed ? '#94a3b8' : st.completed ? '#34d399' : '#e2e8f0'}">${q.title}</b>
              <small style="color:#7dd3fc"> (${q.giver})</small>
              <br><small>${q.description}</small>
              <br><small style="color:#fbbf24">Rewards: ${rewardList}</small>
            </div>
            <div style="min-width:125px;text-align:right;">
              ${
                st.claimed
                  ? `<span style="color:#34d399;font-weight:700;">CLAIMED</span>`
                  : st.completed
                  ? `<button class="sao-btn primary" data-claim-quest="${q.id}">Claim Reward</button>`
                  : `<span style="font-family:var(--font-mono);color:#7dd3fc;">${st.progress} / ${q.requiredCount}</span>`
              }
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
  }

  serialize(): Record<string, QuestProgress> {
    return this.state;
  }

  hydrate(data: Record<string, QuestProgress> | undefined): void {
    if (!data) return;
    for (const q of QUESTS) {
      if (data[q.id]) {
        this.state[q.id] = {
          progress: data[q.id].progress || 0,
          completed: Boolean(data[q.id].completed),
          claimed: Boolean(data[q.id].claimed),
        };
      }
    }
  }
}
