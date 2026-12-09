import * as THREE from 'three';
import { Engine } from '../core/Engine';
import {
  CITADEL_CENTER,
  LAKE_CENTER,
  WATERFALL_POS,
  WATER_LEVEL,
  WORLD_SIZE,
  clamp,
  getBiomeAt,
  getRoadFactor,
  getTerrainHeight,
  lerp,
  smoothstep,
  valueNoise2D,
} from './terrainMath';
import { MaterialBank } from './ProceduralTextures';

export interface WorldEnvironment {
  timeOfDay: number; // 0..1 (0.25 = dawn, 0.5 = noon, 0.75 = sunset, 0.0/1.0 = night)
  autoCycle: boolean;
  sunDir: THREE.Vector3;
  update: (dt: number, focusX: number, focusY: number, focusZ: number) => void;
  setTimeOfDay: (t: number) => void;
  dispose: () => void;
}

export function buildWorldEnvironment(engine: Engine, materials: MaterialBank): WorldEnvironment {
  const { scene } = engine;
  const disposables: { dispose: () => void }[] = [];

  // 1. 512x512 Terrain Mesh (220x220 segments)
  const segs = 220;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const c = new THREE.Color();

  const cTown = new THREE.Color('#9fa4ab');
  const cRoad = new THREE.Color('#b69d78');
  const cMeadow = new THREE.Color('#4f9d53');
  const cMeadowAlt = new THREE.Color('#6ab44e');
  const cForest = new THREE.Color('#2f6a3c');
  const cRuins = new THREE.Color('#4c765a');
  const cHighland = new THREE.Color('#4c4a57');
  const cCitadel = new THREE.Color('#5a5f6f');
  const cSand = new THREE.Color('#cbb68c');
  const cDeepBed = new THREE.Color('#3c6273');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const biome = getBiomeAt(x, z);
    const road = getRoadFactor(x, z);
    const patch = valueNoise2D(x * 0.05 + 3.1, z * 0.05 - 2.4);

    if (biome === 'TOWN') {
      c.copy(cTown).offsetHSL(0, 0, (patch - 0.5) * 0.05);
    } else if (biome === 'CITADEL') {
      c.copy(cCitadel).offsetHSL(0, 0, (patch - 0.5) * 0.06);
    } else if (biome === 'HIGHLANDS') {
      c.copy(cHighland).lerp(cMeadow, 0.14 * patch);
    } else if (biome === 'FOREST') {
      c.copy(cForest).lerp(cMeadow, 0.25 * patch);
    } else if (biome === 'RUINS') {
      c.copy(cRuins).lerp(cHighland, 0.22 * patch);
    } else {
      c.copy(cMeadow).lerp(cMeadowAlt, patch);
    }

    // Road overlay
    if (road > 0.02 && biome !== 'TOWN') {
      c.lerp(cRoad, road * 0.82);
    }

    // Shore sand & underwater riverbed tint
    if (y < WATER_LEVEL + 0.75) {
      const shoreT = 1 - smoothstep(WATER_LEVEL - 0.5, WATER_LEVEL + 0.75, y);
      c.lerp(cSand, shoreT * 0.85);
    }
    if (y < WATER_LEVEL - 0.4) {
      const deepT = smoothstep(WATER_LEVEL - 0.4, WATER_LEVEL - 2.4, y);
      c.lerp(cDeepBed, deepT * 0.85);
    }

    // Steep rock slope tinting
    const hx = getTerrainHeight(x + 1.5, z);
    const hz = getTerrainHeight(x, z + 1.5);
    const slope = Math.hypot(hx - y, hz - y) / 1.5;
    if (slope > 0.55) {
      c.lerp(cHighland, smoothstep(0.55, 1.1, slope) * 0.85);
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 2. Animated Crystal Water Plane (River + Lake — 100% GPU Vertex Wave Shader!)
  const waterGeo = new THREE.PlaneGeometry(340, 340, 72, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterTimeUniform = { value: 0 };

  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2596be',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.78,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterTimeUniform;
    shader.vertexShader = `uniform float uWaterTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave = sin(position.x * 0.14 + uWaterTime * 1.9) * 0.055 + cos(position.z * 0.16 + uWaterTime * 1.5) * 0.045;
       transformed.y += wave;
      `
    );
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(-10, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 3. Waterfall Sheet & Mist Ring at (88, -148)
  const wfGroup = new THREE.Group();
  wfGroup.position.set(WATERFALL_POS.x, 0, WATERFALL_POS.z - 4);
  const wfGeo = new THREE.PlaneGeometry(11, 18.5, 6, 12);
  const wfMat = new THREE.MeshStandardMaterial({
    color: '#b8f2ff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    roughness: 0.2,
  });
  const wfMesh = new THREE.Mesh(wfGeo, wfMat);
  wfMesh.position.set(0, 8.8, 0);
  wfMesh.rotation.x = 0.22;
  wfGroup.add(wfMesh);

  const mistGeo = new THREE.SphereGeometry(2.2, 8, 8);
  const mistMat = new THREE.MeshBasicMaterial({
    color: '#e0f7ff',
    transparent: true,
    opacity: 0.38,
  });
  const mists: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set((i - 2.5) * 1.8, 0.8, 2.5 + (i % 2) * 1.4);
    wfGroup.add(m);
    mists.push(m);
  }
  scene.add(wfGroup);
  disposables.push(wfGeo, wfMat, mistGeo, mistMat);

  // 4. Floating Aincrad Floor 2 Sky Island & Distant Sky Pillars
  const skyGroup = new THREE.Group();
  const discGeo = new THREE.ConeGeometry(135, 78, 24);
  discGeo.rotateX(Math.PI); // Pointed downward like floating castle base
  const discMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    emissive: '#1e293b',
    emissiveIntensity: 0.28,
    roughness: 0.82,
    metalness: 0.12,
  });
  const upperDisc = new THREE.Mesh(discGeo, discMat);
  upperDisc.position.set(0, 215, -60);
  skyGroup.add(upperDisc);

  const ringGeo = new THREE.TorusGeometry(136, 2.8, 8, 48);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.62 });
  const upperRing = new THREE.Mesh(ringGeo, ringMat);
  upperRing.position.set(0, 253, -60);
  const cloudRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.24 }));
  cloudRing.scale.set(1.25, 1.25, 1.25);
  cloudRing.position.set(0, 232, -60);
  skyGroup.add(upperRing, cloudRing);
  disposables.push(cloudRing.material as THREE.Material);

  // Distant floating crystal sky rocks around horizon
  const rockSkyGeo = new THREE.OctahedronGeometry(12, 0);
  const skyRocks: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const r = 270 + (i % 2) * 45;
    const sr = new THREE.Mesh(rockSkyGeo, discMat);
    sr.position.set(Math.cos(ang) * r, 55 + (i % 3) * 28, Math.sin(ang) * r);
    sr.scale.set(1.2, 2.2, 1.2);
    skyGroup.add(sr);
    skyRocks.push(sr);
  }

  // Stars dome (visible at night)
  const starCount = 450;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.45;
    const rad = 420;
    starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = rad * Math.cos(phi) + 20;
    starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#e0f2fe', size: 2.0, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  skyGroup.add(stars);

  scene.add(skyGroup);
  disposables.push(discGeo, discMat, ringGeo, ringMat, rockSkyGeo, starGeo, starMat);

  // 5. Lake Central Shrine Glow Pillar
  const shrineY = getTerrainHeight(LAKE_CENTER.x, LAKE_CENTER.z);
  const shrineGeo = new THREE.OctahedronGeometry(1.5, 0);
  const shrineCrystal = new THREE.Mesh(shrineGeo, materials.cyanCrystal);
  shrineCrystal.position.set(LAKE_CENTER.x, shrineY + 3.2, LAKE_CENTER.z);
  scene.add(shrineCrystal);
  disposables.push(shrineGeo);

  // Citadel Beacon Glow
  const citadelBeaconGeo = new THREE.CylinderGeometry(0.45, 0.45, 34, 8);
  const citadelBeaconMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.25,
  });
  const citadelBeacon = new THREE.Mesh(citadelBeaconGeo, citadelBeaconMat);
  citadelBeacon.position.set(CITADEL_CENTER.x, 37, CITADEL_CENTER.z - 8);
  scene.add(citadelBeacon);
  disposables.push(citadelBeaconGeo, citadelBeaconMat);

  // Lighting colors for day/night progression
  const cDaySky = new THREE.Color('#7bc5ea');
  const cDawnSky = new THREE.Color('#f4a27e');
  const cNightSky = new THREE.Color('#0f1a33');
  const cWorkSky = new THREE.Color();

  const cDaySun = new THREE.Color('#fff5dc');
  const cDawnSun = new THREE.Color('#ff9d5c');
  const cNightMoon = new THREE.Color('#7da8e6');
  const cWorkSun = new THREE.Color();

  let elapsed = 0;
  const env: WorldEnvironment = {
    timeOfDay: 0.42, // Bright cheerful morning-noon default!
    autoCycle: true,
    sunDir: new THREE.Vector3(0.5, 0.8, 0.35).normalize(),

    setTimeOfDay(t: number): void {
      env.timeOfDay = ((t % 1) + 1) % 1;
    },

    update(dt: number, focusX: number, focusY: number, focusZ: number): void {
      elapsed += dt;
      if (env.autoCycle) {
        // 1 full day = 360 seconds (6 minutes)
        env.timeOfDay = (env.timeOfDay + dt / 360) % 1;
      }

      // Compute Sun elevation & color
      const angle = (env.timeOfDay - 0.25) * Math.PI * 2;
      const sunY = Math.sin(angle);
      const sunX = Math.cos(angle);
      const sunZ = 0.36;

      const dayFactor = clamp(sunY * 1.8 + 0.3, 0, 1);
      const twilightFactor = clamp(1 - Math.abs(sunY) * 4.2, 0, 1);

      cWorkSky.copy(cNightSky).lerp(cDaySky, dayFactor).lerp(cDawnSky, twilightFactor * 0.7);
      (scene.background as THREE.Color).copy(cWorkSky);
      engine.fog.color.copy(cWorkSky);

      if (sunY >= -0.05) {
        cWorkSun.copy(cDawnSun).lerp(cDaySun, clamp(sunY * 2.5, 0, 1));
        engine.sunLight.intensity = lerp(0.55, 2.1, clamp(sunY * 1.6, 0, 1));
        env.sunDir.set(sunX, Math.max(0.25, sunY), sunZ).normalize();
      } else {
        cWorkSun.copy(cNightMoon);
        engine.sunLight.intensity = 0.55;
        env.sunDir.set(-sunX, Math.max(0.35, -sunY), -sunZ).normalize();
      }
      engine.sunLight.color.copy(cWorkSun);
      engine.hemiLight.intensity = lerp(0.38, 0.92, dayFactor);

      // Night window/lantern emissive intensity
      const nightGlow = 1 - dayFactor;
      materials.windowGlow.emissiveIntensity = lerp(0.25, 1.45, nightGlow);
      starMat.opacity = clamp(nightGlow * 0.9, 0, 0.9);

      engine.updateShadowFocus(focusX, focusY, focusZ, env.sunDir.x, env.sunDir.y, env.sunDir.z);

      // GPU vertex shader water wave uniform (0ms CPU cost!)
      waterTimeUniform.value = elapsed;

      // Waterfall mist & crystals bobbing
      for (let i = 0; i < mists.length; i++) {
        const m = mists[i];
        m.position.y = 0.7 + Math.sin(elapsed * 2.4 + i) * 0.45;
        const sc = 0.9 + Math.sin(elapsed * 1.8 + i * 1.3) * 0.25;
        m.scale.setScalar(sc);
      }
      shrineCrystal.rotation.y += dt * 1.1;
      shrineCrystal.position.y = shrineY + 3.2 + Math.sin(elapsed * 2.2) * 0.25;

      for (let i = 0; i < skyRocks.length; i++) {
        skyRocks[i].position.y += Math.sin(elapsed * 0.6 + i) * 0.008;
      }
    },

    dispose(): void {
      disposables.forEach((d) => d.dispose());
    },
  };

  // Run initial update so lighting matches timeOfDay immediately
  env.update(0, 0, 4, 0);

  return env;
}
