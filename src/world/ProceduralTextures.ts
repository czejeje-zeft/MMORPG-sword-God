import * as THREE from 'three';

function makeCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MaterialBank {
  cobble: THREE.MeshStandardMaterial;
  stoneWall: THREE.MeshStandardMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  woodFloor: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  roofBlue: THREE.MeshStandardMaterial;
  roofGreen: THREE.MeshStandardMaterial;
  ironMetal: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  cyanCrystal: THREE.MeshStandardMaterial;
  emberGlow: THREE.MeshStandardMaterial;
  citadelStone: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialBank(): MaterialBank {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const cobbleTex = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#75797f';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      const offset = (y / 16) % 2 === 0 ? 0 : 8;
      for (let x = -8; x < s + 8; x += 16) {
        const shade = 122 + ((x * 7 + y * 13) % 24);
        ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
        ctx.fillRect(x + offset + 1, y + 1, 14, 14);
      }
    }
  });
  cobbleTex.repeat.set(14, 14);
  textures.push(cobbleTex);

  const stoneTex = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#6c727a';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 20) {
      const offset = (y / 20) % 2 === 0 ? 0 : 16;
      for (let x = -16; x < s + 16; x += 32) {
        const v = 112 + ((x * 3 + y * 11) % 28);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(x + offset + 1, y + 1, 30, 18);
      }
    }
  });
  stoneTex.repeat.set(3, 3);
  textures.push(stoneTex);

  const woodTex = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#6b492f';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      const v = (y * 5) % 18;
      ctx.fillStyle = `rgb(${112 + v},${77 + v},${49 + Math.floor(v / 2)})`;
      ctx.fillRect(0, y + 1, s, 14);
    }
  });
  woodTex.repeat.set(3, 3);
  textures.push(woodTex);

  const plasterTex = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#ede4d2';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      const x = (i * 37) % s;
      const y = (i * 53) % s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(180,165,140,0.22)' : 'rgba(255,252,245,0.22)';
      ctx.fillRect(x, y, 4, 4);
    }
  });
  textures.push(plasterTex);

  const roofTex = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y, s, 3);
      for (let x = 0; x < s; x += 16) {
        ctx.fillRect(x + ((y / 16) % 2) * 8, y, 2, 16);
      }
    }
  });
  roofTex.repeat.set(4, 3);
  textures.push(roofTex);

  const reg = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const cobble = reg(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 }));
  const stoneWall = reg(new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.85 }));
  const plasterWall = reg(new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.88 }));
  const darkTimber = reg(new THREE.MeshStandardMaterial({ color: '#4d3320', roughness: 0.82 }));
  const woodFloor = reg(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 }));
  const roofRed = reg(new THREE.MeshStandardMaterial({ map: roofTex, color: '#9f3b34', roughness: 0.72 }));
  const roofBlue = reg(new THREE.MeshStandardMaterial({ map: roofTex, color: '#395b82', roughness: 0.72 }));
  const roofGreen = reg(new THREE.MeshStandardMaterial({ map: roofTex, color: '#3c6e4f', roughness: 0.72 }));
  const ironMetal = reg(new THREE.MeshStandardMaterial({ color: '#58616e', metalness: 0.65, roughness: 0.35 }));
  const goldTrim = reg(new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.72, roughness: 0.28 }));
  const windowGlow = reg(
    new THREE.MeshStandardMaterial({
      color: '#ffd98a',
      emissive: '#ffaa33',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    })
  );
  const cyanCrystal = reg(
    new THREE.MeshStandardMaterial({
      color: '#5ce1e6',
      emissive: '#14b8a6',
      emissiveIntensity: 0.75,
      metalness: 0.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9,
    })
  );
  const emberGlow = reg(
    new THREE.MeshStandardMaterial({
      color: '#ff6b2b',
      emissive: '#ff4500',
      emissiveIntensity: 1.4,
      roughness: 0.5,
    })
  );
  const citadelStone = reg(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#535869',
      roughness: 0.78,
    })
  );

  return {
    cobble,
    stoneWall,
    plasterWall,
    darkTimber,
    woodFloor,
    roofRed,
    roofBlue,
    roofGreen,
    ironMetal,
    goldTrim,
    windowGlow,
    cyanCrystal,
    emberGlow,
    citadelStone,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
