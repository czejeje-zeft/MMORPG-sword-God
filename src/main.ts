import './styles/main.css';
import * as THREE from 'three';
import { Engine, QualityPreset } from './core/Engine';
import { CollisionWorld } from './core/SpatialGrid';
import { createMaterialBank } from './world/ProceduralTextures';
import { buildWorldEnvironment } from './world/WorldBuilder';
import { buildWorldArchitecture } from './world/Buildings';
import { buildFoliageInstancer } from './world/FoliageInstancer';
import {
  CITADEL_CENTER,
  LAKE_CENTER,
  WATERFALL_POS,
  getBiomeAt,
  getBiomeDisplayName,
  getTerrainHeight,
  getWalkableHeight,
} from './world/terrainMath';

const viewport = document.getElementById('viewport')!;
const uiLayer = document.getElementById('ui-layer')!;

const engine = new Engine(viewport);
const collisions = new CollisionWorld();
const materials = createMaterialBank();
const worldEnv = buildWorldEnvironment(engine, materials);
const architecture = buildWorldArchitecture(engine.scene, collisions, materials);
const foliage = buildFoliageInstancer(engine.scene, collisions, materials);

// Schedule 1 Explorer Camera Rig (replaced by full Playable Avatar Controller in Schedule 2)
const camTarget = new THREE.Vector3(0, 6, 0);
let camYaw = 0.25;
let camPitch = 0.32;
let camDist = 26;
let autoOrbit = true;
const keys = new Set<string>();

window.addEventListener('keydown', (e) => keys.add(e.code));
window.addEventListener('keyup', (e) => keys.delete(e.code));

let dragging = false;
let lastMx = 0;
let lastMy = 0;
engine.renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  autoOrbit = false;
  lastMx = e.clientX;
  lastMy = e.clientY;
});
window.addEventListener('pointerup', () => (dragging = false));
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastMx;
  const dy = e.clientY - lastMy;
  lastMx = e.clientX;
  lastMy = e.clientY;
  camYaw -= dx * 0.0055;
  camPitch = Math.max(0.08, Math.min(1.25, camPitch + dy * 0.005));
});
engine.renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    camDist = Math.max(4, Math.min(95, camDist + e.deltaY * 0.03));
  },
  { passive: true }
);

// Schedule 1 HUD (Zone + Perf + Waystone Preview Jump Bar)
const perfEl = document.createElement('div');
perfEl.className = 'sao-panel perf-badge';
uiLayer.appendChild(perfEl);

const topBar = document.createElement('div');
topBar.className = 'sao-panel world-hud-bar interactive';
topBar.innerHTML = `
  <span class="zone-title" id="hud-zone">Safe Zone — Sword Haven</span>
  <span style="color: var(--text-dim)">|</span>
  <button class="sao-btn" id="btn-time">Day / Dusk</button>
  <button class="sao-btn" id="btn-quality">Quality: Medium</button>
`;
uiLayer.appendChild(topBar);

const zoneLabel = topBar.querySelector('#hud-zone') as HTMLElement;
const btnTime = topBar.querySelector('#btn-time') as HTMLButtonElement;
const btnQuality = topBar.querySelector('#btn-quality') as HTMLButtonElement;

btnTime.addEventListener('click', () => {
  worldEnv.setTimeOfDay(worldEnv.timeOfDay > 0.55 ? 0.42 : 0.72);
});

const presets: QualityPreset[] = ['low', 'medium', 'high'];
btnQuality.addEventListener('click', () => {
  const next = presets[(presets.indexOf(engine.getQuality()) + 1) % presets.length];
  engine.setQuality(next);
  foliage.setQuality(next);
  btnQuality.textContent = `Quality: ${next.charAt(0).toUpperCase() + next.slice(1)}`;
});

const landmarkBar = document.createElement('div');
landmarkBar.className = 'sao-panel landmark-strip interactive';
const jumpTargets = [
  { label: 'Town Fountain', x: 0, z: 0, dist: 24 },
  { label: 'Player House (Interior)', x: -28, z: 22, dist: 12 },
  { label: 'Guild Tavern', x: 24, z: -18, dist: 16 },
  { label: 'East Bridge & River', x: 59, z: 0, dist: 22 },
  { label: 'Whispering Forest', x: -145, z: -15, dist: 28 },
  { label: 'Crystal Lake & Watermill', x: LAKE_CENTER.x + 28, z: LAKE_CENTER.z - 12, dist: 38 },
  { label: 'Waterfall Cliff', x: WATERFALL_POS.x, z: WATERFALL_POS.z + 16, dist: 30 },
  { label: 'Boss Citadel', x: CITADEL_CENTER.x, z: CITADEL_CENTER.z, dist: 42 },
];
jumpTargets.forEach((t) => {
  const btn = document.createElement('button');
  btn.className = 'sao-btn';
  btn.textContent = t.label;
  btn.addEventListener('click', () => {
    autoOrbit = false;
    camTarget.set(t.x, getWalkableHeight(t.x, t.z) + 2.0, t.z);
    camDist = t.dist;
  });
  landmarkBar.appendChild(btn);
});
uiLayer.appendChild(landmarkBar);

let lastTime = performance.now();
let elapsed = 0;

function tick(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  // WASD camera target exploration
  const moveSpeed = 28 * dt;
  const fwdX = -Math.sin(camYaw);
  const fwdZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw);
  const rightZ = -Math.sin(camYaw);

  let moved = false;
  if (keys.has('KeyW') || keys.has('ArrowUp')) {
    camTarget.x += fwdX * moveSpeed;
    camTarget.z += fwdZ * moveSpeed;
    moved = true;
  }
  if (keys.has('KeyS') || keys.has('ArrowDown')) {
    camTarget.x -= fwdX * moveSpeed;
    camTarget.z -= fwdZ * moveSpeed;
    moved = true;
  }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) {
    camTarget.x -= rightX * moveSpeed;
    camTarget.z -= rightZ * moveSpeed;
    moved = true;
  }
  if (keys.has('KeyD') || keys.has('ArrowRight')) {
    camTarget.x += rightX * moveSpeed;
    camTarget.z += rightZ * moveSpeed;
    moved = true;
  }
  if (moved) {
    autoOrbit = false;
    camTarget.x = Math.max(-244, Math.min(244, camTarget.x));
    camTarget.z = Math.max(-244, Math.min(244, camTarget.z));
    camTarget.y = getWalkableHeight(camTarget.x, camTarget.z) + 2.0;
  } else if (autoOrbit) {
    camYaw += dt * 0.14;
  }

  const camX = camTarget.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  const camY = Math.max(
    getTerrainHeight(
      camTarget.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      camTarget.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    ) + 1.2,
    camTarget.y + Math.sin(camPitch) * camDist
  );
  const camZ = camTarget.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;

  engine.camera.position.set(camX, camY, camZ);
  engine.camera.lookAt(camTarget);

  worldEnv.update(dt, camTarget.x, camTarget.y, camTarget.z);
  architecture.update(dt, elapsed);
  foliage.update(elapsed);

  engine.tickFps(dt);
  engine.render();

  const stats = engine.getStats();
  perfEl.textContent = `${stats.fps} FPS | ${stats.drawCalls} Draws | ${Math.round(stats.triangles / 1000)}k Tris`;
  zoneLabel.textContent = getBiomeDisplayName(getBiomeAt(camTarget.x, camTarget.z));

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
