import * as THREE from 'three';
import {
  GAME_CONSTANTS,
  getEffectById,
  getSkinById,
  type DeathEffectId,
  type SkinId,
  type ThemeMode,
} from '../config/defaults';
import {
  applyRunnerSkin,
  createRealisticCoin,
  createRealisticDuckSign,
  createRealisticJumpBarrier,
  createRealisticRamp,
  createRealisticTrain,
  createRunnerRig,
  createSharedAssetResources,
  setTrainLivery,
  type RunnerRig,
  type SharedAssetResources,
} from './models3d';
import {
  createBuildingFacadeTexture,
  createDayBuildingFacadeTexture,
  createDayTrackBedTexture,
  createTrackBedTexture,
} from './textures';
import type { FrameSnapshot } from './types';

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
}

export class Renderer3D {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assets: SharedAssetResources;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly backRim: THREE.DirectionalLight;

  private readonly nightSunPlane: THREE.Mesh;
  private readonly daySunPlane: THREE.Mesh;
  private readonly cloudsGroup = new THREE.Group();

  private readonly trackGroup = new THREE.Group();
  private readonly nightTrackTex: THREE.CanvasTexture;
  private readonly dayTrackTex: THREE.CanvasTexture;
  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly platformMat: THREE.MeshStandardMaterial;
  private readonly sleeperMat: THREE.MeshStandardMaterial;

  private readonly sleeperRows: THREE.Mesh[] = [];
  private readonly buildings: Array<{ group: THREE.Group; variant: number; body: THREE.Mesh }> = [];
  private readonly nightFacadeMats: THREE.MeshStandardMaterial[];
  private readonly dayFacadeMats: THREE.MeshStandardMaterial[];
  private readonly nightRoofMat: THREE.MeshStandardMaterial;
  private readonly dayRoofMat: THREE.MeshStandardMaterial;
  private readonly arches: THREE.Group[] = [];

  private readonly runner: RunnerRig;
  private readonly playerShadow: THREE.Mesh;

  // Object pools for zero-GC 60 FPS gameplay
  private readonly trainPool: THREE.Group[] = [];
  private readonly rampPool: THREE.Group[] = [];
  private readonly barrierPool: THREE.Group[] = [];
  private readonly signPool: THREE.Group[] = [];
  private readonly coinPool: THREE.Mesh[] = [];

  // 3D Hit / Death particle burst pool
  private readonly particles: BurstParticle[] = [];
  private lastHitEventSeq = 0;
  private lastAnimTimeSec = 0;

  private currentTheme: ThemeMode = 'night';
  private currentSkinId: SkinId = 'cyber_cyan';
  private paused = false;

  constructor(container: HTMLElement, options: { tvOptimized?: boolean } = {}) {
    this.container = container;
    const tvOptimized = Boolean(options.tvOptimized);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1124);
    this.scene.fog = new THREE.FogExp2(0x0b1124, 0.0105);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.1, 185);
    this.camera.position.set(0, 4.9, 7.8);
    this.camera.lookAt(0, 1.8, -14);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !tvOptimized,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(tvOptimized ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    this.assets = createSharedAssetResources();
    this.nightTrackTex = createTrackBedTexture();
    this.dayTrackTex = createDayTrackBedTexture();

    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.nightTrackTex,
      roughness: 0.92,
      metalness: 0.08,
    });
    this.platformMat = new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.88 });
    this.sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b475c, roughness: 0.92 });

    this.nightFacadeMats = [0, 1, 2, 3].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createBuildingFacadeTexture(v),
          roughness: 0.72,
          metalness: 0.18,
        })
    );
    this.dayFacadeMats = [0, 1, 2, 3].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createDayBuildingFacadeTexture(v),
          roughness: 0.65,
          metalness: 0.12,
        })
    );
    this.nightRoofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    this.dayRoofMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.75 });

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e1b4b, 1.25);
    this.keyLight = new THREE.DirectionalLight(0xfff4dc, 1.85);
    this.keyLight.position.set(14, 26, 18);
    this.fillLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    this.fillLight.position.set(-16, 12, -18);
    this.backRim = new THREE.DirectionalLight(0xf472b6, 0.55);
    this.backRim.position.set(0, 10, -45);
    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.backRim);

    const horizons = this.setupHorizonsAndClouds();
    this.nightSunPlane = horizons.nightSun;
    this.daySunPlane = horizons.daySun;

    this.setupTrack();
    this.setupCityScenery();

    this.runner = createRunnerRig();
    this.scene.add(this.runner.root);
    this.playerShadow = this.createPlayerShadow();
    this.initPools();
    this.initParticlePool();

    window.addEventListener('resize', this.handleResize);
  }

  private setupHorizonsAndClouds(): { nightSun: THREE.Mesh; daySun: THREE.Mesh } {
    // Night sunset disc
    const makeSunPlane = (isDay: boolean): THREE.Mesh => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d')!;

      const halo = ctx.createRadialGradient(256, 256, 82, 256, 256, 252);
      if (isDay) {
        halo.addColorStop(0, 'rgba(255, 253, 224, 0.85)');
        halo.addColorStop(0.42, 'rgba(253, 224, 71, 0.35)');
        halo.addColorStop(1, 'rgba(110, 197, 255, 0)');
      } else {
        halo.addColorStop(0, 'rgba(255, 110, 165, 0.55)');
        halo.addColorStop(0.45, 'rgba(192, 68, 178, 0.24)');
        halo.addColorStop(0.75, 'rgba(79, 70, 229, 0.1)');
        halo.addColorStop(1, 'rgba(11, 17, 36, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 512, 512);

      const discGrad = ctx.createLinearGradient(0, 150, 0, 362);
      if (isDay) {
        discGrad.addColorStop(0, '#ffffff');
        discGrad.addColorStop(0.55, '#fef08a');
        discGrad.addColorStop(1, '#facc15');
      } else {
        discGrad.addColorStop(0, '#fde047');
        discGrad.addColorStop(0.48, '#fb7185');
        discGrad.addColorStop(1, '#c026d3');
      }
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(256, 256, isDay ? 72 : 106, 0, Math.PI * 2);
      ctx.fill();

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(88, 88),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          fog: false,
          depthWrite: false,
        })
      );
      plane.position.set(isDay ? 22 : 0, isDay ? 34 : 22, -142);
      this.scene.add(plane);
      return plane;
    };

    const nightSun = makeSunPlane(false);
    const daySun = makeSunPlane(true);
    daySun.visible = false;

    // Fluffy stylized daytime white clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      fog: false,
    });
    const cloudPositions: Array<[number, number, number, number]> = [
      [-28, 28, -95, 1.3],
      [24, 30, -110, 1.5],
      [-14, 34, -125, 1.1],
      [38, 25, -80, 1.2],
      [-36, 26, -65, 1.0],
      [4, 36, -135, 1.4],
    ];
    for (const [cx, cy, cz, scale] of cloudPositions) {
      const cGroup = new THREE.Group();
      const puffs: Array<[number, number, number, number]> = [
        [0, 0, 0, 3.0],
        [-2.8, -0.4, 0.3, 2.2],
        [2.9, -0.3, -0.2, 2.4],
        [0.8, 0.9, 0.1, 2.1],
      ];
      for (const [px, py, pz, r] of puffs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
        puff.scale.set(1.25, 0.72, 0.85);
        puff.position.set(px, py, pz);
        cGroup.add(puff);
      }
      cGroup.position.set(cx, cy, cz);
      cGroup.scale.setScalar(scale);
      this.cloudsGroup.add(cGroup);
    }
    this.cloudsGroup.visible = false;
    this.scene.add(this.cloudsGroup);

    return { nightSun, daySun };
  }

  private setupTrack(): void {
    const roadWidth = GAME_CONSTANTS.LANE_WIDTH * 3 + 2.6;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, 175), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -65);
    this.trackGroup.add(road);

    const sideGeo = new THREE.BoxGeometry(10, 0.85, 175);
    const safetyStripGeo = new THREE.BoxGeometry(0.28, 0.04, 175);
    const safetyStripMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });

    for (const dir of [-1, 1]) {
      const edgeX = dir * (roadWidth * 0.5);
      const side = new THREE.Mesh(sideGeo, this.platformMat);
      side.position.set(edgeX + dir * 5, 0.32, -65);
      this.trackGroup.add(side);

      const strip = new THREE.Mesh(safetyStripGeo, safetyStripMat);
      strip.position.set(edgeX + dir * 0.22, 0.76, -65);
      this.trackGroup.add(strip);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.14, 175),
        dir === -1 ? this.assets.cyanGlowMat : this.assets.pinkGlowMat
      );
      trim.position.set(edgeX + dir * 0.02, 0.72, -65);
      this.trackGroup.add(trim);
    }

    const railGeo = new THREE.BoxGeometry(0.11, 0.1, 175);
    for (const lane of [-1, 0, 1]) {
      const cx = lane * GAME_CONSTANTS.LANE_WIDTH;
      for (const offset of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(railGeo, this.assets.chromeMat);
        rail.position.set(cx + offset, 0.06, -65);
        this.trackGroup.add(rail);
      }
    }

    const divGeo = new THREE.PlaneGeometry(0.08, 175);
    const divMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26 });
    for (const x of [-GAME_CONSTANTS.LANE_WIDTH * 0.5, GAME_CONSTANTS.LANE_WIDTH * 0.5]) {
      const div = new THREE.Mesh(divGeo, divMat);
      div.rotation.x = -Math.PI / 2;
      div.position.set(x, 0.02, -65);
      this.trackGroup.add(div);
    }

    const sleeperGeo = new THREE.BoxGeometry(roadWidth - 1.4, 0.06, 0.34);
    for (let i = 0; i < 44; i++) {
      const mesh = new THREE.Mesh(sleeperGeo, this.sleeperMat);
      mesh.position.set(0, 0.025, 12 - i * 3.4);
      this.trackGroup.add(mesh);
      this.sleeperRows.push(mesh);
    }

    this.scene.add(this.trackGroup);
  }

  private setupCityScenery(): void {
    const trimMats = [this.assets.cyanGlowMat, this.assets.amberGlowMat, this.assets.pinkGlowMat];

    for (let i = 0; i < 18; i++) {
      for (const side of [-1, 1]) {
        const g = new THREE.Group();
        const bw = 4.6 + ((i * 7) % 3);
        const bh = 9 + ((i * 11 + (side > 0 ? 5 : 0)) % 15);
        const bd = 6.6;
        const variant = (i + (side > 0 ? 1 : 0)) % 4;

        const facade = this.nightFacadeMats[variant];
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          [facade, facade, this.nightRoofMat, this.nightRoofMat, facade, facade]
        );
        body.position.y = bh * 0.5;
        g.add(body);

        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.12, 0.22, bd + 0.12),
          trimMats[(i + (side > 0 ? 2 : 0)) % trimMats.length]
        );
        stripe.position.y = bh - 0.2;
        g.add(stripe);

        g.position.set(side * (9.5 + bw * 0.5), 0, 12 - i * 8.6);
        this.scene.add(g);
        this.buildings.push({ group: g, variant, body });
      }
    }

    const span = GAME_CONSTANTS.LANE_WIDTH * 3 + 3.0;
    for (let i = 0; i < 6; i++) {
      const arch = new THREE.Group();
      const postGeo = new THREE.BoxGeometry(0.32, 7.6, 0.32);
      const leftPost = new THREE.Mesh(postGeo, this.assets.steelMat);
      leftPost.position.set(-span * 0.5, 3.8, 0);
      const rightPost = new THREE.Mesh(postGeo, this.assets.steelMat);
      rightPost.position.set(span * 0.5, 3.8, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(span + 0.35, 0.34, 0.34), this.assets.darkSteelMat);
      topBar.position.set(0, 7.55, 0);
      const lampLeft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.36), this.assets.cyanGlowMat);
      lampLeft.position.set(-GAME_CONSTANTS.LANE_WIDTH, 7.34, 0);
      const lampCenter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.36), this.assets.cyanGlowMat);
      lampCenter.position.set(0, 7.34, 0);
      const lampRight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.36), this.assets.cyanGlowMat);
      lampRight.position.set(GAME_CONSTANTS.LANE_WIDTH, 7.34, 0);

      arch.add(leftPost, rightPost, topBar, lampLeft, lampCenter, lampRight);
      arch.position.set(0, 0, -10 - i * 26);
      this.scene.add(arch);
      this.arches.push(arch);
    }
  }

  private createPlayerShadow(): THREE.Mesh {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 20),
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.5 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    this.scene.add(shadow);
    return shadow;
  }

  private initPools(): void {
    for (let i = 0; i < 16; i++) {
      const train = createRealisticTrain(i, this.assets);
      train.visible = false;
      this.scene.add(train);
      this.trainPool.push(train);
    }

    for (let i = 0; i < 8; i++) {
      const ramp = createRealisticRamp(this.assets);
      ramp.visible = false;
      this.scene.add(ramp);
      this.rampPool.push(ramp);
    }

    for (let i = 0; i < 16; i++) {
      const barrier = createRealisticJumpBarrier(this.assets);
      barrier.visible = false;
      this.scene.add(barrier);
      this.barrierPool.push(barrier);
    }

    for (let i = 0; i < 16; i++) {
      const sign = createRealisticDuckSign(this.assets);
      sign.visible = false;
      this.scene.add(sign);
      this.signPool.push(sign);
    }

    for (let i = 0; i < 56; i++) {
      const coin = createRealisticCoin(this.assets);
      coin.visible = false;
      this.scene.add(coin);
      this.coinPool.push(coin);
    }
  }

  private initParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 0.7,
      });
    }
  }

  private triggerHitBurst(x: number, y: number, effectId: DeathEffectId): void {
    const effect = getEffectById(effectId);
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const angle = (i / this.particles.length) * Math.PI * 2 + (i % 5) * 0.22;
      const speed = 3.2 + (i % 7) * 1.1;
      p.mesh.visible = true;
      p.mesh.position.set(x, y + 1.15, GAME_CONSTANTS.PLAYER_Z);
      p.mesh.scale.setScalar(0.8 + (i % 4) * 0.25);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(effect.colors[i % effect.colors.length]);
      mat.opacity = 1;
      p.vx = Math.cos(angle) * speed;
      p.vy = 3.5 + (i % 6) * 1.45;
      p.vz = Math.sin(angle) * speed * 0.9;
      p.rx = 5 + (i % 5) * 2;
      p.ry = 4 + (i % 4) * 2.5;
      p.maxLife = 0.65 + (i % 4) * 0.14;
      p.life = p.maxLife;
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      const frac = Math.max(0, p.life / p.maxLife);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac;
      p.mesh.scale.setScalar(frac * 1.1);
    }
  }

  private applyTheme(theme: ThemeMode): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const isDay = theme === 'day';

    // Sky & fog
    const skyHex = isDay ? 0x5eb8ff : 0x0b1124;
    const fogHex = isDay ? 0xbbe6ff : 0x0b1124;
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(fogHex, isDay ? 0.0068 : 0.0105);

    // Sun & Clouds
    this.nightSunPlane.visible = !isDay;
    this.daySunPlane.visible = isDay;
    this.cloudsGroup.visible = isDay;

    // Lighting
    if (isDay) {
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x94a3b8);
      this.hemiLight.intensity = 1.45;
      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 2.1;
      this.fillLight.color.setHex(0x7dd3fc);
      this.fillLight.intensity = 0.7;
      this.backRim.intensity = 0.25;
      this.renderer.toneMappingExposure = 1.08;
    } else {
      this.hemiLight.color.setHex(0xbae6fd);
      this.hemiLight.groundColor.setHex(0x1e1b4b);
      this.hemiLight.intensity = 1.25;
      this.keyLight.color.setHex(0xfff4dc);
      this.keyLight.intensity = 1.85;
      this.fillLight.color.setHex(0x38bdf8);
      this.fillLight.intensity = 0.95;
      this.backRim.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.15;
    }

    // Track bed, concrete platforms, sleepers
    this.roadMat.map = isDay ? this.dayTrackTex : this.nightTrackTex;
    this.roadMat.needsUpdate = true;
    this.platformMat.color.setHex(isDay ? 0xe2e8f0 : 0x263147);
    this.sleeperMat.color.setHex(isDay ? 0x94a3b8 : 0x3b475c);

    // Swap light vs dark city building facades
    const facadeSet = isDay ? this.dayFacadeMats : this.nightFacadeMats;
    const roof = isDay ? this.dayRoofMat : this.nightRoofMat;
    for (const b of this.buildings) {
      const f = facadeSet[b.variant];
      b.body.material = [f, f, roof, roof, f, f];
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  applySnapshot(snap: FrameSnapshot): void {
    if (this.paused) return;

    const dt = this.lastAnimTimeSec > 0 ? Math.min(0.05, Math.max(0.001, snap.timeSec - this.lastAnimTimeSec)) : 0.016;
    this.lastAnimTimeSec = snap.timeSec;

    // Live Day/Night theme & Skin sync (works identically on Tablet & Smart View TV)
    if (snap.theme && snap.theme !== this.currentTheme) {
      this.applyTheme(snap.theme);
    }
    if (snap.skinId && snap.skinId !== this.currentSkinId) {
      this.currentSkinId = snap.skinId;
      applyRunnerSkin(this.runner, getSkinById(snap.skinId));
    }
    if (snap.hitEventSeq > this.lastHitEventSeq) {
      this.lastHitEventSeq = snap.hitEventSeq;
      this.triggerHitBurst(snap.player.x, snap.player.y, snap.deathEffectId);
    }
    this.updateParticles(dt);

    // Scroll active ballast texture + sleepers + city + catenary arches
    const activeTrackTex = this.currentTheme === 'day' ? this.dayTrackTex : this.nightTrackTex;
    activeTrackTex.offset.y = -(snap.distance * 0.105) % 1;

    const sleeperOffset = snap.distance % 3.4;
    for (let i = 0; i < this.sleeperRows.length; i++) {
      this.sleeperRows[i].position.z = 12 - i * 3.4 + sleeperOffset;
    }

    const bldSpan = 18 * 8.6;
    const bldOffset = snap.distance % bldSpan;
    for (let i = 0; i < this.buildings.length; i++) {
      const row = Math.floor(i / 2);
      let z = 12 - row * 8.6 + bldOffset;
      if (z > 18) z -= bldSpan;
      this.buildings[i].group.position.z = z;
    }

    const archSpan = 6 * 26;
    const archOffset = snap.distance % archSpan;
    for (let i = 0; i < this.arches.length; i++) {
      let z = -10 - i * 26 + archOffset;
      if (z > 16) z -= archSpan;
      this.arches[i].position.z = z;
    }

    // Subtle pulsing strobe on hazard lamps
    const strobe = 0.72 + 0.28 * Math.sin(snap.timeSec * 9.0);
    this.assets.amberGlowMat.color.setRGB(1.0 * strobe, 0.88 * strobe, 0.28 * strobe);
    this.assets.pinkGlowMat.color.setRGB(0.96 * strobe, 0.44 * strobe, 0.72 * strobe);

    // Animate articulated runner character
    this.animateRunner(snap);

    // Shadow sits on train roof when on top of a train, or track ground otherwise
    const shadowBaseY = snap.player.onTrain ? GAME_CONSTANTS.TRAIN_ROOF_Y + 0.04 : 0.04;
    const heightAboveShadow = Math.max(0, snap.player.y - (shadowBaseY - 0.04));
    const shadowScale = Math.max(0.35, 1 - heightAboveShadow * 0.18);
    this.playerShadow.position.set(snap.player.x, shadowBaseY, GAME_CONSTANTS.PLAYER_Z);
    this.playerShadow.scale.set(shadowScale, shadowScale, 1);

    // Dynamic elevated camera follows smoothly when climbing ramps / running on train roofs!
    const shakeX = snap.camShake > 0 ? Math.sin(snap.timeSec * 72) * snap.camShake * 0.35 : 0;
    const shakeY = snap.camShake > 0 ? Math.cos(snap.timeSec * 64) * snap.camShake * 0.25 : 0;
    const targetCamY = 4.85 + snap.player.y * 0.72;
    this.camera.position.x = snap.player.x * 0.36 + shakeX;
    this.camera.position.y += (targetCamY - this.camera.position.y) * 0.16;
    this.camera.position.y += shakeY * 0.3;
    this.camera.lookAt(snap.player.x * 0.2, 1.75 + snap.player.y * 0.52, -16);

    // Sync obstacle pools (trains, ramps, barriers, duck signs)
    let tIdx = 0;
    let rIdx = 0;
    let bIdx = 0;
    let sIdx = 0;
    for (const o of snap.obstacles) {
      const x = o.l * GAME_CONSTANTS.LANE_WIDTH;
      if (o.k === 2 && tIdx < this.trainPool.length) {
        const mesh = this.trainPool[tIdx++];
        mesh.visible = true;
        mesh.position.set(x, 0, o.z);
        setTrainLivery(mesh, o.c, this.assets);
      } else if (o.k === 3 && rIdx < this.rampPool.length) {
        const mesh = this.rampPool[rIdx++];
        mesh.visible = true;
        mesh.position.set(x, 0, o.z);
      } else if (o.k === 0 && bIdx < this.barrierPool.length) {
        const mesh = this.barrierPool[bIdx++];
        mesh.visible = true;
        mesh.position.set(x, 0, o.z);
      } else if (o.k === 1 && sIdx < this.signPool.length) {
        const mesh = this.signPool[sIdx++];
        mesh.visible = true;
        mesh.position.set(x, 0, o.z);
      }
    }
    for (let i = tIdx; i < this.trainPool.length; i++) this.trainPool[i].visible = false;
    for (let i = rIdx; i < this.rampPool.length; i++) this.rampPool[i].visible = false;
    for (let i = bIdx; i < this.barrierPool.length; i++) this.barrierPool[i].visible = false;
    for (let i = sIdx; i < this.signPool.length; i++) this.signPool[i].visible = false;

    // Sync coin pool
    let cIdx = 0;
    for (const c of snap.coins) {
      if (cIdx >= this.coinPool.length) break;
      const mesh = this.coinPool[cIdx++];
      mesh.visible = true;
      mesh.position.set(c.l * GAME_CONSTANTS.LANE_WIDTH, c.y, c.z);
      mesh.rotation.y = snap.timeSec * 3.6 + c.id * 0.45;
    }
    for (let i = cIdx; i < this.coinPool.length; i++) this.coinPool[i].visible = false;

    this.renderer.render(this.scene, this.camera);
  }

  private animateRunner(snap: FrameSnapshot): void {
    const r = this.runner;
    const p = snap.player;

    r.root.position.set(p.x, p.y, GAME_CONSTANTS.PLAYER_Z);
    r.root.visible = !p.invuln || Math.floor(snap.timeSec * 18) % 2 === 0;
    r.hips.rotation.z = p.laneTilt;

    if (p.isDucking) {
      r.hips.position.y = 0.52;
      r.torso.rotation.x = -0.58;
      r.torso.rotation.y = 0;
      r.head.rotation.x = 0.44;

      const crouchStride = Math.sin(p.runCycle * 0.9) * 0.24;
      r.leftHip.rotation.x = 1.12 + crouchStride;
      r.leftKnee.rotation.x = -1.72;
      r.rightHip.rotation.x = 1.12 - crouchStride;
      r.rightKnee.rotation.x = -1.72;

      r.leftShoulder.rotation.x = -0.45;
      r.leftShoulder.rotation.z = -0.25;
      r.leftElbow.rotation.x = 1.15;
      r.rightShoulder.rotation.x = -0.45;
      r.rightShoulder.rotation.z = 0.25;
      r.rightElbow.rotation.x = 1.15;
      return;
    }

    if (p.isJumping) {
      r.hips.position.y = 0.96;
      r.torso.rotation.x = -0.22;
      r.torso.rotation.y = 0;
      r.head.rotation.x = 0.14;

      r.leftHip.rotation.x = 0.95;
      r.leftKnee.rotation.x = -1.45;
      r.rightHip.rotation.x = 0.35;
      r.rightKnee.rotation.x = -1.08;

      r.leftShoulder.rotation.x = 1.05;
      r.leftShoulder.rotation.z = -0.32;
      r.leftElbow.rotation.x = 0.85;
      r.rightShoulder.rotation.x = -0.6;
      r.rightShoulder.rotation.z = 0.32;
      r.rightElbow.rotation.x = 1.1;
      return;
    }

    const c = p.runCycle;
    const s = Math.sin(c);
    const bob = Math.abs(s) * 0.085;

    r.hips.position.y = 0.88 + bob;
    r.torso.rotation.x = -0.18;
    r.torso.rotation.y = s * 0.16;
    r.head.rotation.x = 0.12;

    r.leftHip.rotation.x = s * 0.86;
    r.rightHip.rotation.x = -s * 0.86;

    r.leftKnee.rotation.x = -Math.max(0.12, 0.55 - Math.cos(c) * 0.65);
    r.rightKnee.rotation.x = -Math.max(0.12, 0.55 + Math.cos(c) * 0.65);

    r.leftShoulder.rotation.x = -s * 0.76;
    r.leftShoulder.rotation.z = -0.08;
    r.leftElbow.rotation.x = 1.2 + Math.max(0, -s) * 0.35;

    r.rightShoulder.rotation.x = s * 0.76;
    r.rightShoulder.rotation.z = 0.08;
    r.rightElbow.rotation.x = 1.2 + Math.max(0, s) * 0.35;
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
