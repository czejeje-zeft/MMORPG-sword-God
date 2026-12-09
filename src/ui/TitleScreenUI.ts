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
        <div class="title-eyebrow">AINCRAD FLOOR 1 — 3D OPEN WORLD MMORPG</div>
        <h1 class="title-heading">SWORD GOD ONLINE</h1>
        <p class="title-sub">
          Chronicles of Aethelgard. Break the 3 Floor Seals across meadows, forests, lakes, and ancient ruins,
          customize 12+ hero archetypes in TPP or FPP, and conquer the Grand Labyrinth Citadel.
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
