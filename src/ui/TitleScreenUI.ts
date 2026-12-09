export interface TitleScreenCallbacks {
  hasSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
}

export class TitleScreenUI {
  private readonly el: HTMLDivElement;

  constructor(parent: HTMLElement, callbacks: TitleScreenCallbacks) {
    this.el = document.createElement('div');
    this.el.className = 'title-overlay interactive';
    this.el.innerHTML = `
      <div class="title-card sao-panel">
        <div class="title-eyebrow">AINCRAD FLOOR 1 — OPEN WORLD ACTION MMORPG</div>
        <h1 class="title-heading">SWORD GOD ONLINE</h1>
        <p class="title-sub">
          Chronicles of Aethelgard. Customize 12+ hero archetypes, battle 24 monster species,
          collect ancient artifacts &amp; weapons, explore towns, houses, forests, lakes, and conquer the Citadel.
        </p>
        <div class="title-actions">
          ${
            callbacks.hasSave
              ? `<button class="sao-btn primary title-btn" id="btn-continue">Continue Adventure</button>`
              : ''
          }
          <button class="sao-btn ${callbacks.hasSave ? '' : 'primary'} title-btn" id="btn-new-game">
            Link Start (New Character)
          </button>
        </div>
        <div class="title-controls-note">
          <span><b>Move:</b> WASD</span>
          <span><b>Attack:</b> Click / J</span>
          <span><b>Skills:</b> 1–4</span>
          <span><b>Parry:</b> R-Click / K</span>
          <span><b>Dodge:</b> Shift</span>
          <span><b>Switch Ally:</b> R</span>
          <span><b>Interact:</b> F</span>
        </div>
      </div>
    `;

    parent.appendChild(this.el);

    this.el.querySelector('#btn-new-game')?.addEventListener('click', () => {
      callbacks.onNewGame();
    });
    this.el.querySelector('#btn-continue')?.addEventListener('click', () => {
      callbacks.onContinue();
    });
  }

  destroy(): void {
    this.el.remove();
  }
}
