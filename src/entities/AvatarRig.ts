import * as THREE from 'three';
import { AvatarConfig, BodyBuild } from '../data/characters';
import { WeaponDef, WEAPONS_BY_ID } from '../data/weapons';
import { ArtifactDef } from '../data/artifacts';
import { buildWeaponMesh, disposeObjectTree } from './WeaponMesh';

export interface AvatarJoints {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cape: THREE.Group | null;
  mainHandSlot: THREE.Group;
  offHandSlot: THREE.Group;
  artifactOrbit: THREE.Group;
  slashArc: THREE.Mesh;
  rebuild: (
    config: AvatarConfig,
    mainWeapon?: WeaponDef,
    offhandWeapon?: WeaponDef | null,
    artifacts?: ArtifactDef[],
    mainUpgrade?: number,
    offUpgrade?: number
  ) => void;
  dispose: () => void;
}

const BUILD_SCALES: Record<BodyBuild, { xz: number; y: number }> = {
  slim: { xz: 0.9, y: 0.98 },
  balanced: { xz: 1.0, y: 1.0 },
  petite: { xz: 0.85, y: 0.9 },
  vanguard: { xz: 1.18, y: 1.08 },
};

export function createAvatarRig(
  config: AvatarConfig,
  mainWeapon: WeaponDef = WEAPONS_BY_ID['iron_starter_blade'],
  offhandWeapon: WeaponDef | null = null,
  artifacts: ArtifactDef[] = [],
  mainUpgrade = 0,
  offUpgrade = 0
): AvatarJoints {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const torso = new THREE.Group();
  const head = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const mainHandSlot = new THREE.Group();
  const offHandSlot = new THREE.Group();
  const artifactOrbit = new THREE.Group();

  // Dynamic slash arc visual attached to root
  const slashGeo = new THREE.RingGeometry(0.9, 2.3, 18, 1, -Math.PI * 0.45, Math.PI * 0.9);
  slashGeo.rotateX(Math.PI / 2);
  const slashMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.position.set(0, 1.08, 0.35);
  root.add(slashArc);

  const joints: AvatarJoints = {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape: null,
    mainHandSlot,
    offHandSlot,
    artifactOrbit,
    slashArc,
    rebuild: (cfg, mw, ow, arts, mu = 0, ou = 0) => buildRigContent(cfg, mw, ow, arts, mu, ou),
    dispose: () => {
      disposeObjectTree(bodyPivot);
      disposeObjectTree(artifactOrbit);
      slashGeo.dispose();
      slashMat.dispose();
    },
  };

  function clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      const c = grp.children[0];
      grp.remove(c);
      disposeObjectTree(c);
    }
  }

  function buildRigContent(
    cfg: AvatarConfig,
    mw: WeaponDef = WEAPONS_BY_ID['iron_starter_blade'],
    ow: WeaponDef | null = null,
    arts: ArtifactDef[] = [],
    mUp = 0,
    oUp = 0
  ): void {
    clearGroup(bodyPivot);
    clearGroup(torso);
    clearGroup(head);
    clearGroup(leftArm);
    clearGroup(rightArm);
    clearGroup(leftLeg);
    clearGroup(rightLeg);
    clearGroup(mainHandSlot);
    clearGroup(offHandSlot);
    clearGroup(artifactOrbit);
    joints.cape = null;

    const scale = BUILD_SCALES[cfg.bodyBuild] || BUILD_SCALES.balanced;
    bodyPivot.scale.set(scale.xz, scale.y, scale.xz);

    const mPrimary = new THREE.MeshStandardMaterial({ color: cfg.primaryColor, roughness: 0.65 });
    const mSecondary = new THREE.MeshStandardMaterial({ color: cfg.secondaryColor, roughness: 0.72 });
    const mAccent = new THREE.MeshStandardMaterial({
      color: cfg.accentColor,
      metalness: 0.55,
      roughness: 0.35,
    });
    const mSkin = new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.78 });
    const mHair = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.62 });
    const mEye = new THREE.MeshBasicMaterial({ color: cfg.eyeColor });
    const mBoot = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });

    // Torso positioned at hip height Y = 0.82
    torso.position.set(0, 0.82, 0);
    bodyPivot.add(torso);

    const chestW = cfg.armorStyle === 'sovereign_plate' ? 0.54 : 0.46;
    const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(chestW, 0.58, 0.28), mPrimary);
    chestMesh.position.y = 0.29;
    chestMesh.castShadow = true;
    torso.add(chestMesh);

    // Belt & Armor Trim
    const belt = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.03, 0.09, 0.31), mAccent);
    belt.position.y = 0.04;
    torso.add(belt);

    if (cfg.armorStyle === 'trenchcoat' || cfg.armorStyle === 'astral_coat' || cfg.armorStyle === 'ronin_haori') {
      const coatTail = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.04, 0.44, 0.26), mPrimary);
      coatTail.position.set(0, -0.2, -0.04);
      coatTail.castShadow = true;
      torso.add(coatTail);
    }
    if (cfg.armorStyle === 'knights_dawn' || cfg.armorStyle === 'sovereign_plate' || cfg.armorStyle === 'valkyrie_mail') {
      const plateChest = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.04, 0.28, 0.31), mAccent);
      plateChest.position.y = 0.38;
      torso.add(plateChest);
    }

    // Head
    head.position.set(0, 0.63, 0);
    torso.add(head);

    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.34), mSkin);
    headMesh.position.y = 0.2;
    headMesh.castShadow = true;
    head.add(headMesh);

    // Eyes & Expressive Brows (facing +Z forward in character local frame!)
    const eyeWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const sx of [-0.085, 0.085]) {
      const ew = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.02), eyeWhite);
      ew.position.set(sx, 0.19, 0.172);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.025), mEye);
      pupil.position.set(sx, 0.19, 0.174);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.02), mHair);
      brow.position.set(sx, 0.24, 0.175);
      brow.rotation.z = sx > 0 ? 0.08 : -0.08;
      head.add(ew, pupil, brow);
    }

    // Hairstyles (10 distinct styles!)
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.38), mHair);
    hairTop.position.set(0, 0.38, -0.01);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.12), mHair);
    hairBack.position.set(0, 0.23, -0.15);
    head.add(hairTop, hairBack);

    if (cfg.hairStyle === 'spiky' || cfg.hairStyle === 'mane') {
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 4), mHair);
        const ang = (i / 6) * Math.PI * 2;
        spike.position.set(Math.cos(ang) * 0.12, 0.45, Math.sin(ang) * 0.11);
        spike.rotation.z = -Math.cos(ang) * 0.45;
        spike.rotation.x = Math.sin(ang) * 0.45;
        head.add(spike);
      }
      if (cfg.hairStyle === 'mane') {
        hairBack.scale.set(1.2, 1.5, 1.4);
      }
    } else if (cfg.hairStyle === 'long_flow' || cfg.hairStyle === 'side_braids') {
      const longTail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.1), mHair);
      longTail.position.set(0, 0.02, -0.18);
      head.add(longTail);
      if (cfg.hairStyle === 'side_braids') {
        for (const sx of [-0.21, 0.21]) {
          const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.45, 6), mHair);
          braid.position.set(sx, 0.08, 0.04);
          head.add(braid);
        }
      }
    } else if (cfg.hairStyle === 'ponytail') {
      const pony = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48, 6), mHair);
      pony.position.set(0, 0.25, -0.26);
      pony.rotation.x = -2.4;
      head.add(pony);
    } else if (cfg.hairStyle === 'twintails') {
      for (const sx of [-0.24, 0.24]) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.52, 6), mHair);
        tail.position.set(sx, 0.14, -0.08);
        tail.rotation.z = sx > 0 ? -0.25 : 0.25;
        head.add(tail);
      }
    } else if (cfg.hairStyle === 'topknot') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mHair);
      bun.position.set(0, 0.48, -0.05);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 5), mHair);
      tail.position.set(0, 0.44, -0.16);
      tail.rotation.x = -1.9;
      head.add(bun, tail);
    } else if (cfg.hairStyle === 'bob') {
      for (const sx of [-0.2, 0.2]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.26), mHair);
        side.position.set(sx, 0.22, 0.02);
        head.add(side);
      }
    } else {
      // messy / swept bangs
      const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.08), mHair);
      bangs.position.set(0.03, 0.33, 0.16);
      bangs.rotation.z = 0.12;
      head.add(bangs);
    }

    // Headgear (open-front hood preserves face & eyes!)
    if (cfg.headgear === 'hood') {
      const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.44), mPrimary);
      hoodTop.position.set(0, 0.42, -0.02);
      const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.1), mPrimary);
      hoodBack.position.set(0, 0.22, -0.2);
      const hoodLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.36), mPrimary);
      hoodLeft.position.set(-0.21, 0.22, -0.02);
      const hoodRight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.36), mPrimary);
      hoodRight.position.set(0.21, 0.22, -0.02);
      head.add(hoodTop, hoodBack, hoodLeft, hoodRight);
    } else if (cfg.headgear === 'circlet') {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 6, 16), mAccent);
      crown.rotation.x = Math.PI / 2;
      crown.position.set(0, 0.37, 0);
      head.add(crown);
    } else if (cfg.headgear === 'mask') {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.14, 0.24), mSecondary);
      mask.position.set(0, 0.1, 0.08);
      head.add(mask);
    } else if (cfg.headgear === 'visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.1), mAccent);
      visor.position.set(0, 0.27, 0.15);
      head.add(visor);
    } else if (cfg.headgear === 'bandana') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.075, 0.37), mAccent);
      band.position.set(0, 0.34, 0);
      head.add(band);
    }

    // Back Accessory
    if (cfg.backAccessory !== 'none') {
      const capeGroup = new THREE.Group();
      capeGroup.position.set(0, 0.52, -0.16);
      if (cfg.backAccessory === 'cape') {
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.95, 0.04), mSecondary);
        cape.position.y = -0.48;
        cape.castShadow = true;
        capeGroup.add(cape);
      } else if (cfg.backAccessory === 'scarf') {
        const neck = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 12), mAccent);
        neck.rotation.x = Math.PI / 2;
        neck.position.set(0, 0.08, 0.15);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.04), mAccent);
        tail.position.set(0.1, -0.32, -0.02);
        capeGroup.add(neck, tail);
      } else if (cfg.backAccessory === 'scabbards') {
        for (let i = 0; i < 2; i++) {
          const scabWrap = new THREE.Group();
          scabWrap.position.set(i === 0 ? -0.04 : 0.04, -0.32, -0.03);
          scabWrap.rotation.z = i === 0 ? 0.45 : -0.45;
          const scab = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.92, 0.045), mSecondary);
          const hiltCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.065), mAccent);
          hiltCap.position.y = 0.47;
          scabWrap.add(scab, hiltCap);
          capeGroup.add(scabWrap);
        }
      } else if (cfg.backAccessory === 'wings') {
        for (const sx of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.75, 4), mAccent);
          wing.position.set(sx * 0.28, -0.12, -0.06);
          wing.rotation.z = sx * -1.1;
          capeGroup.add(wing);
        }
      }
      torso.add(capeGroup);
      joints.cape = capeGroup;
    }

    // Arms + Pauldrons + Weapon Sockets
    leftArm.position.set(-(chestW * 0.5 + 0.11), 0.52, 0);
    rightArm.position.set(chestW * 0.5 + 0.11, 0.52, 0);
    torso.add(leftArm, rightArm);

    const buildArm = (armGroup: THREE.Group, isRight: boolean): void => {
      if (cfg.armorStyle !== 'ranger_tunic' && cfg.armorStyle !== 'shadow_shroud') {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), mAccent);
        pauldron.position.set(0, 0.02, 0);
        armGroup.add(pauldron);
      }
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), mSecondary);
      sleeve.position.y = -0.22;
      sleeve.castShadow = true;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), mSkin);
      hand.position.y = -0.5;
      armGroup.add(sleeve, hand);

      if (isRight) {
        mainHandSlot.position.set(0, -0.52, 0.04);
        mainHandSlot.rotation.x = Math.PI * 0.42;
        armGroup.add(mainHandSlot);
      } else {
        offHandSlot.position.set(0, -0.52, 0.04);
        offHandSlot.rotation.x = Math.PI * 0.42;
        armGroup.add(offHandSlot);
      }
    };
    buildArm(rightArm, true);
    buildArm(leftArm, false);

    // Attach Mainhand & Offhand Weapons
    const mainMesh = buildWeaponMesh(mw, mUp);
    mainHandSlot.add(mainMesh);
    slashMat.color.set(mw.glowColor);

    if (ow) {
      const offMesh = buildWeaponMesh(ow, oUp);
      if (ow.category === 'shield') {
        offHandSlot.position.set(-0.11, -0.35, 0.05);
        offHandSlot.rotation.set(0, -Math.PI / 2, 0);
      }
      offHandSlot.add(offMesh);
    } else if (mw.category === 'twin_daggers') {
      const offDagger = buildWeaponMesh(mw, mUp);
      offHandSlot.add(offDagger);
    }

    // Legs
    leftLeg.position.set(-0.13, 0.82, 0);
    rightLeg.position.set(0.13, 0.82, 0);
    bodyPivot.add(leftLeg, rightLeg);

    for (const leg of [leftLeg, rightLeg]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.18), mSecondary);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.38, 0.22), mBoot);
      boot.position.set(0, -0.62, 0.02);
      boot.castShadow = true;
      leg.add(thigh, boot);
    }

    // Equipped Artifact Orbiting Aura Crystals
    if (arts.length > 0) {
      artifactOrbit.position.set(0, 1.35, 0);
      bodyPivot.add(artifactOrbit);
      arts.forEach((art, idx) => {
        const orbMat = new THREE.MeshBasicMaterial({ color: art.auraColor });
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), orbMat);
        const angle = (idx / Math.max(1, arts.length)) * Math.PI * 2;
        orb.position.set(Math.cos(angle) * 0.65, idx * 0.12, Math.sin(angle) * 0.65);
        artifactOrbit.add(orb);
      });
    }
  }

  buildRigContent(config, mainWeapon, offhandWeapon, artifacts, mainUpgrade, offUpgrade);
  return joints;
}
