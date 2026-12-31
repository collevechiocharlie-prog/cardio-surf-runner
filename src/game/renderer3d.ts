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
  createRealisticDuckSign,
  createRealisticJumpBarrier,
  createRealisticRamp,
  createRealisticTrain,
  createRunnerRig,
  createSharedAssetResources,
  createSubwayTunnel,
  setTrainLivery,
  type RunnerRig,
  type SharedAssetResources,
} from './models3d';
import {
  create2DSceneryBackdropTexture,
  createRealisticTrackTexture,
} from './textures';
import type { FrameSnapshot } from './types';

interface BurstParticleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
}

const MAX_COINS = 56;
const MAX_PARTICLES = 32;

export class Renderer3D {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assets: SharedAssetResources;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;

  private readonly nightSunPlane: THREE.Mesh;
  private readonly daySunPlane: THREE.Mesh;
  private readonly cloudsGroup = new THREE.Group();

  // Realistic grey ground + dark-grey/brown wooden-tie track bed (1 draw call!)
  private readonly nightTrackTex: THREE.CanvasTexture;
  private readonly dayTrackTex: THREE.CanvasTexture;
  private readonly roadMat: THREE.MeshLambertMaterial;
  private readonly curbMat: THREE.MeshLambertMaterial;

  // 2D scrolling painted side-scenery backdrops (2 draw calls total instead of 252!)
  private nightSceneryLeftTex: THREE.CanvasTexture;
  private nightSceneryRightTex: THREE.CanvasTexture;
  private daySceneryLeftTex: THREE.CanvasTexture;
  private daySceneryRightTex: THREE.CanvasTexture;
  private readonly leftSceneryMat: THREE.MeshBasicMaterial;
  private readonly rightSceneryMat: THREE.MeshBasicMaterial;
  private currentSceneryKey = '';

  // Decorative Subway Tunnel (pooled single segment)
  private readonly tunnelGroup: THREE.Group;

  private readonly runner: RunnerRig;
  private readonly playerShadow: THREE.Mesh;

  // Object pools for zero-GC 60 FPS gameplay
  private readonly trainPool: THREE.Group[] = [];
  private readonly rampPool: THREE.Group[] = [];
  private readonly barrierPool: THREE.Group[] = [];
  private readonly signPool: THREE.Group[] = [];

  // Single-draw-call InstancedMesh for ALL coins and ALL hit/death particles!
  private readonly coinInstanced: THREE.InstancedMesh;
  private readonly particleInstanced: THREE.InstancedMesh;
  private readonly particles: BurstParticleState[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();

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
    this.scene.fog = new THREE.FogExp2(0x0b1124, 0.0095);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.1, 185);
    this.camera.position.set(0, 4.9, 7.8);
    this.camera.lookAt(0, 1.8, -14);

    // Performance-first WebGL setup for locked 60 FPS on Galaxy Tab S10+ & Smart View TV
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    const maxDpr = tvOptimized ? 1 : 1.15;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(w, h);
    this.container.appendChild(this.renderer.domElement);

    this.assets = createSharedAssetResources();

    // Realistic grey ground + brown-tie/dark-grey railway tracks
    this.nightTrackTex = createRealisticTrackTexture(false);
    this.dayTrackTex = createRealisticTrackTexture(true);
    this.roadMat = new THREE.MeshLambertMaterial({ map: this.nightTrackTex });
    this.curbMat = new THREE.MeshLambertMaterial({ color: 0x374151 });

    // 2D painted cityscape side backdrops (separate left/right clones share one canvas each
    // so both sides scroll toward the player with unmirrored building signage!)
    this.nightSceneryLeftTex = create2DSceneryBackdropTexture(false);
    this.nightSceneryRightTex = this.nightSceneryLeftTex.clone();
    this.nightSceneryRightTex.needsUpdate = true;
    this.daySceneryLeftTex = create2DSceneryBackdropTexture(true);
    this.daySceneryRightTex = this.daySceneryLeftTex.clone();
    this.daySceneryRightTex.needsUpdate = true;

    this.leftSceneryMat = new THREE.MeshBasicMaterial({
      map: this.nightSceneryLeftTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });
    this.rightSceneryMat = new THREE.MeshBasicMaterial({
      map: this.nightSceneryRightTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });

    // Lean 2-light rig (fast vertex lighting with MeshLambertMaterial)
    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x262938, 1.3);
    this.keyLight = new THREE.DirectionalLight(0xfff6e5, 1.45);
    this.keyLight.position.set(12, 24, 16);
    this.scene.add(this.hemiLight, this.keyLight);

    const horizons = this.setupHorizonsAndClouds();
    this.nightSunPlane = horizons.nightSun;
    this.daySunPlane = horizons.daySun;

    this.setupTrackAnd2DScenery();

    this.tunnelGroup = createSubwayTunnel(this.assets);
    this.tunnelGroup.visible = false;
    this.scene.add(this.tunnelGroup);

    this.runner = createRunnerRig();
    this.scene.add(this.runner.root);
    this.playerShadow = this.createPlayerShadow();
    this.initPools();

    // Single-draw-call InstancedMesh for all 56 coins (simple, gleaming 10-sided gold discs!)
    const coinGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.12, 10);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshLambertMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
    });
    this.coinInstanced = new THREE.InstancedMesh(coinGeo, coinMat, MAX_COINS);
    this.coinInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coinInstanced.count = 0;
    this.coinInstanced.frustumCulled = false;
    this.scene.add(this.coinInstanced);

    // Single-draw-call InstancedMesh for all 32 hit/death particles
    const partGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInstanced.count = 0;
    this.particleInstanced.frustumCulled = false;
    this.scene.add(this.particleInstanced);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 0.6,
      });
    }

    window.addEventListener('resize', this.handleResize);
  }

  private setupHorizonsAndClouds(): { nightSun: THREE.Mesh; daySun: THREE.Mesh } {
    const makeSunPlane = (isDay: boolean): THREE.Mesh => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;

      const halo = ctx.createRadialGradient(128, 128, 40, 128, 128, 126);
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
      ctx.fillRect(0, 0, 256, 256);

      const discGrad = ctx.createLinearGradient(0, 74, 0, 182);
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
      ctx.arc(128, 128, isDay ? 36 : 52, 0, Math.PI * 2);
      ctx.fill();

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(86, 86),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false })
      );
      plane.position.set(isDay ? 22 : 0, isDay ? 34 : 22, -142);
      this.scene.add(plane);
      return plane;
    };

    const nightSun = makeSunPlane(false);
    const daySun = makeSunPlane(true);
    daySun.visible = false;

    // 4 lightweight flat 2D daytime clouds (zero heavy spheres)
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 256;
    cloudCanvas.height = 128;
    const cctx = cloudCanvas.getContext('2d')!;
    cctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    cctx.beginPath();
    cctx.arc(82, 74, 34, 0, Math.PI * 2);
    cctx.arc(126, 56, 44, 0, Math.PI * 2);
    cctx.arc(174, 74, 34, 0, Math.PI * 2);
    cctx.fill();
    const cloudTex = new THREE.CanvasTexture(cloudCanvas);
    cloudTex.colorSpace = THREE.SRGBColorSpace;
    const cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      fog: false,
      depthWrite: false,
    });
    const cloudGeo = new THREE.PlaneGeometry(24, 12);
    for (const [cx, cy, cz] of [
      [-28, 28, -95],
      [24, 32, -110],
      [-10, 36, -128],
      [34, 24, -82],
    ]) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(cx, cy, cz);
      this.cloudsGroup.add(m);
    }
    this.cloudsGroup.visible = false;
    this.scene.add(this.cloudsGroup);

    return { nightSun, daySun };
  }

  private setupTrackAnd2DScenery(): void {
    // Realistic grey ground + dark-grey ballast + weathered brown wooden ties (1 draw call!)
    const roadWidth = GAME_CONSTANTS.LANE_WIDTH * 3 + 3.2;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, 175), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -65);
    this.scene.add(road);

    // Simple concrete side curbs along left & right edges (2 draw calls)
    const curbGeo = new THREE.BoxGeometry(1.6, 0.5, 175);
    for (const dir of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, this.curbMat);
      curb.position.set(dir * (roadWidth * 0.5 + 0.75), 0.22, -65);
      this.scene.add(curb);
    }

    // 2D Painted Cityscape Side Scenery Panels (replaces all 36 3D buildings with just 2 draw calls!)
    const backdropGeo = new THREE.PlaneGeometry(180, 22);
    const leftWall = new THREE.Mesh(backdropGeo, this.leftSceneryMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-(roadWidth * 0.5 + 1.55), 11, -65);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(backdropGeo, this.rightSceneryMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(roadWidth * 0.5 + 1.55, 11, -65);
    this.scene.add(rightWall);
  }

  private createPlayerShadow(): THREE.Mesh {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.64, 12),
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.45 })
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

    for (let i = 0; i < 14; i++) {
      const barrier = createRealisticJumpBarrier(this.assets);
      barrier.visible = false;
      this.scene.add(barrier);
      this.barrierPool.push(barrier);
    }

    for (let i = 0; i < 14; i++) {
      const sign = createRealisticDuckSign(this.assets);
      sign.visible = false;
      this.scene.add(sign);
      this.signPool.push(sign);
    }
  }

  private triggerHitBurst(x: number, y: number, effectId: DeathEffectId): void {
    const effect = getEffectById(effectId);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      const angle = (i / MAX_PARTICLES) * Math.PI * 2 + (i % 5) * 0.22;
      const speed = 3.2 + (i % 7) * 1.05;
      p.x = x;
      p.y = y + 1.15;
      p.z = GAME_CONSTANTS.PLAYER_Z;
      p.vx = Math.cos(angle) * speed;
      p.vy = 3.4 + (i % 6) * 1.4;
      p.vz = Math.sin(angle) * speed * 0.9;
      p.rx = 5 + (i % 5) * 2;
      p.ry = 4 + (i % 4) * 2.5;
      p.maxLife = 0.6 + (i % 4) * 0.14;
      p.life = p.maxLife;
      this.tmpColor.setHex(effect.colors[i % effect.colors.length]);
      this.particleInstanced.setColorAt(i, this.tmpColor);
    }
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }
  }

  private updateParticles(dt: number): void {
    let active = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;

      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const frac = Math.max(0.05, p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx * p.life, p.ry * p.life, 0);
      this.dummy.scale.setScalar(frac * 1.1);
      this.dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(active++, this.dummy.matrix);
    }
    this.particleInstanced.count = active;
    if (active > 0) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private applyTheme(theme: ThemeMode): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const isDay = theme === 'day';

    const skyHex = isDay ? 0x5eb8ff : 0x0b1124;
    const fogHex = isDay ? 0xbbe6ff : 0x0b1124;
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(fogHex, isDay ? 0.0062 : 0.0095);

    this.nightSunPlane.visible = !isDay;
    this.daySunPlane.visible = isDay;
    this.cloudsGroup.visible = isDay;

    if (isDay) {
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x9ca3af);
      this.hemiLight.intensity = 1.45;
      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 1.75;
    } else {
      this.hemiLight.color.setHex(0xcbe8ff);
      this.hemiLight.groundColor.setHex(0x262938);
      this.hemiLight.intensity = 1.3;
      this.keyLight.color.setHex(0xfff6e5);
      this.keyLight.intensity = 1.45;
    }

    this.roadMat.map = isDay ? this.dayTrackTex : this.nightTrackTex;
    this.roadMat.needsUpdate = true;
    this.curbMat.color.setHex(isDay ? 0x9ca3af : 0x374151);

    this.leftSceneryMat.map = isDay ? this.daySceneryLeftTex : this.nightSceneryLeftTex;
    this.leftSceneryMat.needsUpdate = true;
    this.rightSceneryMat.map = isDay ? this.daySceneryRightTex : this.nightSceneryRightTex;
    this.rightSceneryMat.needsUpdate = true;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  applySnapshot(snap: FrameSnapshot): void {
    if (this.paused) return;

    const dt =
      this.lastAnimTimeSec > 0 ? Math.min(0.05, Math.max(0.001, snap.timeSec - this.lastAnimTimeSec)) : 0.016;
    this.lastAnimTimeSec = snap.timeSec;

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

    // Rebuild 2D skyline textures once per run/purchase when custom building skins change
    const buildings = snap.ownedBuildings ?? [];
    const sceneryKey = `${snap.runSeed ?? 1}:${buildings.join(',')}`;
    if (sceneryKey !== this.currentSceneryKey) {
      this.currentSceneryKey = sceneryKey;
      this.nightSceneryLeftTex.dispose();
      this.nightSceneryRightTex.dispose();
      this.daySceneryLeftTex.dispose();
      this.daySceneryRightTex.dispose();
      this.nightSceneryLeftTex = create2DSceneryBackdropTexture(false, buildings, snap.runSeed ?? 1);
      this.nightSceneryRightTex = this.nightSceneryLeftTex.clone();
      this.nightSceneryRightTex.needsUpdate = true;
      this.daySceneryLeftTex = create2DSceneryBackdropTexture(true, buildings, snap.runSeed ?? 1);
      this.daySceneryRightTex = this.daySceneryLeftTex.clone();
      this.daySceneryRightTex.needsUpdate = true;
      const isDay = this.currentTheme === 'day';
      this.leftSceneryMat.map = isDay ? this.daySceneryLeftTex : this.nightSceneryLeftTex;
      this.leftSceneryMat.needsUpdate = true;
      this.rightSceneryMat.map = isDay ? this.daySceneryRightTex : this.nightSceneryRightTex;
      this.rightSceneryMat.needsUpdate = true;
    }

    // Scroll realistic railway track texture & BOTH 2D side panels toward the player at 1:1 speed!
    const activeTrackTex = this.currentTheme === 'day' ? this.dayTrackTex : this.nightTrackTex;
    activeTrackTex.offset.y = -(snap.distance * 0.0914) % 1;

    const leftTex = this.currentTheme === 'day' ? this.daySceneryLeftTex : this.nightSceneryLeftTex;
    const rightTex = this.currentTheme === 'day' ? this.daySceneryRightTex : this.nightSceneryRightTex;
    const scrollPhase = (snap.distance / 60) % 1;
    leftTex.offset.x = scrollPhase;
    rightTex.offset.x = -scrollPhase;

    // Position occasional flat-topped Subway Tunnel
    if (snap.tunnelZ !== null && snap.tunnelZ !== undefined) {
      this.tunnelGroup.visible = true;
      this.tunnelGroup.position.set(0, 0, snap.tunnelZ);
    } else {
      this.tunnelGroup.visible = false;
    }

    // Animate runner
    this.animateRunner(snap);

    const shadowBaseY = snap.player.onTunnel
      ? GAME_CONSTANTS.TUNNEL_ROOF_Y + 0.04
      : snap.player.onTrain
        ? GAME_CONSTANTS.TRAIN_ROOF_Y + 0.04
        : 0.04;
    const heightAboveShadow = Math.max(0, snap.player.y - (shadowBaseY - 0.04));
    const shadowScale = Math.max(0.35, 1 - heightAboveShadow * 0.18);
    this.playerShadow.position.set(snap.player.x, shadowBaseY, GAME_CONSTANTS.PLAYER_Z);
    this.playerShadow.scale.set(shadowScale, shadowScale, 1);

    // Dynamic elevated camera follows smoothly when riding train roofs
    const shakeX = snap.camShake > 0 ? Math.sin(snap.timeSec * 72) * snap.camShake * 0.35 : 0;
    const shakeY = snap.camShake > 0 ? Math.cos(snap.timeSec * 64) * snap.camShake * 0.25 : 0;
    const targetCamY = 4.85 + snap.player.y * 0.72;
    this.camera.position.x = snap.player.x * 0.36 + shakeX;
    this.camera.position.y += (targetCamY - this.camera.position.y) * 0.18;
    this.camera.position.y += shakeY * 0.3;
    this.camera.lookAt(snap.player.x * 0.2, 1.75 + snap.player.y * 0.52, -16);

    // Sync obstacle pools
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

    // Update ALL coins in a single InstancedMesh draw call!
    const coinCount = Math.min(snap.coins.length, MAX_COINS);
    for (let i = 0; i < coinCount; i++) {
      const c = snap.coins[i];
      this.dummy.position.set(c.l * GAME_CONSTANTS.LANE_WIDTH, c.y, c.z);
      this.dummy.rotation.set(0, snap.timeSec * 3.6 + c.id * 0.45, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.coinInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.coinInstanced.count = coinCount;
    if (coinCount > 0) {
      this.coinInstanced.instanceMatrix.needsUpdate = true;
    }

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
