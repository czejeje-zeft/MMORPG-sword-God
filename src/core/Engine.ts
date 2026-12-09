import * as THREE from 'three';

export type QualityPreset = 'low' | 'medium' | 'high';

export interface EngineStats {
  fps: number;
  drawCalls: number;
  triangles: number;
}

export class Engine {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly fog: THREE.FogExp2;

  private quality: QualityPreset = 'medium';
  private frameCount = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private readonly targetVec = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7ec4e8');
    this.fog = new THREE.FogExp2('#8fd0ea', 0.0032);
    this.scene.fog = this.fog;

    const width = Math.max(container.clientWidth, window.innerWidth, 1);
    const height = Math.max(container.clientHeight, window.innerHeight, 1);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 680);
    this.camera.position.set(0, 14, 34);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    // Lighting rig: Hemisphere sky/ground bounce + Shadowed directional sun
    this.hemiLight = new THREE.HemisphereLight('#c8ebff', '#4b6140', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5de', 2.05);
    this.sunLight.position.set(70, 110, 55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const frustum = 72;
    this.sunLight.shadow.camera.left = -frustum;
    this.sunLight.shadow.camera.right = frustum;
    this.sunLight.shadow.camera.top = frustum;
    this.sunLight.shadow.camera.bottom = -frustum;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.setQuality('medium');

    window.addEventListener('resize', this.handleResize);
  }

  setQuality(preset: QualityPreset): void {
    this.quality = preset;
    const dpr = window.devicePixelRatio || 1;
    if (preset === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.fog.density = 0.0046;
      this.camera.far = 420;
    } else if (preset === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.fog.density = 0.0031;
      this.camera.far = 560;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.fog.density = 0.0023;
      this.camera.far = 680;
    }
    this.camera.updateProjectionMatrix();
  }

  getQuality(): QualityPreset {
    return this.quality;
  }

  /**
   * Keeps crisp shadows centered near the player without huge shadow-map blur.
   */
  updateShadowFocus(focusX: number, focusY: number, focusZ: number, sunDirX: number, sunDirY: number, sunDirZ: number): void {
    this.targetVec.set(focusX, focusY, focusZ);
    this.sunLight.target.position.copy(this.targetVec);
    this.sunLight.position.set(
      focusX + sunDirX * 110,
      focusY + Math.max(25, sunDirY * 110),
      focusZ + sunDirZ * 110
    );
  }

  tickFps(dt: number): void {
    this.frameCount++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.frameCount / this.fpsAccum);
      this.frameCount = 0;
      this.fpsAccum = 0;
    }
  }

  getStats(): EngineStats {
    return {
      fps: this.currentFps,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    const parent = this.renderer.domElement.parentElement;
    const width = Math.max(parent ? parent.clientWidth : window.innerWidth, 1);
    const height = Math.max(parent ? parent.clientHeight : window.innerHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
