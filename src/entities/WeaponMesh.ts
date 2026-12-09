import * as THREE from 'three';
import { WeaponDef } from '../data/weapons';

export function buildWeaponMesh(weapon: WeaponDef, upgradeLevel = 0): THREE.Group {
  const g = new THREE.Group();

  const upgradeGlowBoost = Math.min(0.85, upgradeLevel * 0.085);
  const baseEmissive = weapon.rarity === 'legendary' ? 0.35 : weapon.rarity === 'epic' ? 0.22 : 0.08;
  const upgradeColor = upgradeLevel >= 10 ? '#fde047' : upgradeLevel >= 5 ? '#38bdf8' : weapon.glowColor;

  const bladeMat = new THREE.MeshStandardMaterial({
    color: weapon.bladeColor,
    metalness: 0.72,
    roughness: Math.max(0.1, 0.22 - upgradeLevel * 0.01),
    emissive: upgradeLevel >= 5 ? upgradeColor : weapon.glowColor,
    emissiveIntensity: baseEmissive + upgradeGlowBoost,
  });
  const hiltMat = new THREE.MeshStandardMaterial({
    color: weapon.hiltColor,
    metalness: 0.45,
    roughness: 0.45,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: upgradeLevel >= 5 ? upgradeColor : weapon.glowColor,
    transparent: true,
    opacity: Math.min(0.98, 0.76 + upgradeLevel * 0.02),
  });

  if (weapon.category === 'shield') {
    const shieldW = weapon.id === 'aegis_paladin_tower' ? 0.68 : 0.56;
    const shieldH = weapon.id === 'aegis_paladin_tower' ? 1.05 : 0.82;
    const body = new THREE.Mesh(new THREE.BoxGeometry(shieldW, shieldH, 0.09), bladeMat);
    body.castShadow = true;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(shieldW + 0.06, shieldH + 0.06, 0.06), hiltMat);
    const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
    boss.position.z = 0.06;
    g.add(rim, body, boss);
    return g;
  }

  // Handle / grip pointing forward along +Y in hand-local space (hand rotated forward in animations)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.26, 8), hiltMat);
  grip.position.y = 0.04;
  g.add(grip);

  if (weapon.category === 'rapier') {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), hiltMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.y = 0.16;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.03, 1.15, 6), bladeMat);
    blade.position.y = 0.75;
    blade.castShadow = true;
    g.add(guard, blade);
  } else if (weapon.category === 'katana') {
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 10), hiltMat);
    tsuba.position.y = 0.17;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.12, 0.085), bladeMat);
    blade.position.y = 0.74;
    blade.rotation.z = 0.03;
    blade.castShadow = true;
    g.add(tsuba, blade);
  } else if (weapon.category === 'dagger' || weapon.category === 'twin_daggers') {
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.06), hiltMat);
    guard.position.y = 0.15;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.56, 4), bladeMat);
    blade.position.y = 0.44;
    blade.castShadow = true;
    g.add(guard, blade);
  } else if (weapon.category === 'spear') {
    grip.scale.set(1, 6.4, 1);
    grip.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 4), bladeMat);
    head.position.y = 1.48;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), glowMat);
    wing.position.y = 1.26;
    head.castShadow = true;
    g.add(head, wing);
  } else if (weapon.category === 'mace') {
    grip.scale.set(1, 2.5, 1);
    grip.position.y = 0.28;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), bladeMat);
    head.position.y = 0.72;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 12), glowMat);
    halo.position.y = 0.72;
    head.castShadow = true;
    g.add(head, halo);
  } else if (weapon.category === 'greataxe') {
    grip.scale.set(1.15, 4.2, 1.15);
    grip.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.08), bladeMat);
    head.position.y = 0.96;
    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.03), glowMat);
    edgeGlow.position.y = 0.96;
    head.castShadow = true;
    g.add(head, edgeGlow);
  } else {
    // Standard 1H Sword / Spellblade
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.08), hiltMat);
    guard.position.y = 0.17;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.96, 0.035), bladeMat);
    blade.position.y = 0.67;
    blade.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.2, 4), bladeMat);
    tip.position.y = 1.24;
    tip.rotation.y = Math.PI / 4;
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.78, 0.042), glowMat);
    fuller.position.y = 0.64;
    g.add(guard, blade, tip, fuller);
  }

  // Reinforced +5 / +10 Forge Edge Sheen Aura
  if (upgradeLevel >= 5 && weapon.category !== 'dagger' && weapon.category !== 'twin_daggers') {
    const auraMat = new THREE.MeshBasicMaterial({
      color: upgradeLevel >= 10 ? '#fde047' : '#38bdf8',
      transparent: true,
      opacity: upgradeLevel >= 10 ? 0.36 : 0.22,
      depthWrite: false,
    });
    const aura = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.065), auraMat);
    aura.position.y = 0.72;
    g.add(aura);
  }

  return g;
}

export function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}
