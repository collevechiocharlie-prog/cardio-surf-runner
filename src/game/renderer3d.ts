import * as THREE from 'three';
import { GAME_CONSTANTS } from '../config/defaults';
import {
  createRealisticCoin,
  createRealisticDuckSign,
  createRealisticJumpBarrier,
  createRealisticTrain,
  createRunnerRig,
  createSharedAssetResources,
  setTrainLivery,
  type RunnerRig,
  type SharedAssetResources,
} from './models3d';
import { createBuildingFacadeTexture, createTrackBedTexture } from './textures';
import type { FrameSnapshot } from './types';

export class Renderer3D {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assets: SharedAssetResources;

  private readonly trackGroup = new THREE.Group();
  private readonly trackBedTex: THREE.CanvasTexture;
  private readonly sleeperRows: THREE.Mesh[] = [];
  private readonly buildings: THREE.Group[] = [];
  private readonly arches: THREE.Group[] = [];

  private readonly runner: RunnerRig;
  private readonly playerShadow: THREE.Mesh;

  // Object pools to keep frame times rock-solid at 60 FPS
  private readonly trainPool: THREE.Group[] = [];
  private readonly barrierPool: THREE.Group[] = [];
  private readonly signPool: THREE.Group[] = [];
  private readonly coinPool: THREE.Mesh[] = [];

  private paused = false;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1124);
    this.scene.fog = new THREE.FogExp2(0x0b1124, 0.0105);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.1, 185);
    this.camera.position.set(0, 4.9, 7.8);
    this.camera.lookAt(0, 1.8, -14);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    this.assets = createSharedAssetResources();
    this.trackBedTex = createTrackBedTexture();

    this.setupLights();
    this.setupHorizon();
    this.setupTrack();
    this.setupCityScenery();

    this.runner = createRunnerRig();
    this.scene.add(this.runner.root);
    this.playerShadow = this.createPlayerShadow();
    this.initPools();

    window.addEventListener('resize', this.handleResize);
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e1b4b, 1.25);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4dc, 1.85);
    keyLight.position.set(14, 26, 18);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    fillLight.position.set(-16, 12, -18);
    this.scene.add(fillLight);

    const backRim = new THREE.DirectionalLight(0xf472b6, 0.55);
    backRim.position.set(0, 10, -45);
    this.scene.add(backRim);
  }

  private setupHorizon(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Soft atmospheric magenta-to-violet sunset halo fading seamlessly into the night sky
    const halo = ctx.createRadialGradient(256, 256, 82, 256, 256, 252);
    halo.addColorStop(0, 'rgba(255, 110, 165, 0.55)');
    halo.addColorStop(0.45, 'rgba(192, 68, 178, 0.24)');
    halo.addColorStop(0.75, 'rgba(79, 70, 229, 0.1)');
    halo.addColorStop(1, 'rgba(11, 17, 36, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 512);

    // Crisp sunset gradient sun disc inside the halo
    const discGrad = ctx.createLinearGradient(0, 150, 0, 362);
    discGrad.addColorStop(0, '#fde047');
    discGrad.addColorStop(0.48, '#fb7185');
    discGrad.addColorStop(1, '#c026d3');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(256, 256, 106, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sunPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 88),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        fog: false,
        depthWrite: false,
      })
    );
    sunPlane.position.set(0, 22, -142);
    this.scene.add(sunPlane);
  }

  private setupTrack(): void {
    const roadWidth = GAME_CONSTANTS.LANE_WIDTH * 3 + 2.6;
    const roadGeo = new THREE.PlaneGeometry(roadWidth, 175);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.trackBedTex,
      roughness: 0.92,
      metalness: 0.08,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -65);
    this.trackGroup.add(road);

    // Concrete metro platforms along both edges with safety yellow tactile edge strip
    const sideGeo = new THREE.BoxGeometry(10, 0.85, 175);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.88 });
    const safetyStripGeo = new THREE.BoxGeometry(0.28, 0.04, 175);
    const safetyStripMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });

    for (const dir of [-1, 1]) {
      const edgeX = dir * (roadWidth * 0.5);
      const side = new THREE.Mesh(sideGeo, sideMat);
      side.position.set(edgeX + dir * 5, 0.32, -65);
      this.trackGroup.add(side);

      const strip = new THREE.Mesh(safetyStripGeo, safetyStripMat);
      strip.position.set(edgeX + dir * 0.22, 0.76, -65);
      this.trackGroup.add(strip);

      // Subtle glowing rail-edge neon guide
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.14, 175),
        dir === -1 ? this.assets.cyanGlowMat : this.assets.pinkGlowMat
      );
      trim.position.set(edgeX + dir * 0.02, 0.72, -65);
      this.trackGroup.add(trim);
    }

    // Brushed metallic steel I-profile rails for each of the 3 lanes
    const railGeo = new THREE.BoxGeometry(0.11, 0.1, 175);
    for (const lane of [-1, 0, 1]) {
      const cx = lane * GAME_CONSTANTS.LANE_WIDTH;
      for (const offset of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(railGeo, this.assets.chromeMat);
        rail.position.set(cx + offset, 0.06, -65);
        this.trackGroup.add(rail);
      }
    }

    // Subtle lane divider lines
    const divGeo = new THREE.PlaneGeometry(0.08, 175);
    const divMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26 });
    for (const x of [-GAME_CONSTANTS.LANE_WIDTH * 0.5, GAME_CONSTANTS.LANE_WIDTH * 0.5]) {
      const div = new THREE.Mesh(divGeo, divMat);
      div.rotation.x = -Math.PI / 2;
      div.position.set(x, 0.02, -65);
      this.trackGroup.add(div);
    }

    // Concrete railway ties/sleepers spanning each track
    const sleeperGeo = new THREE.BoxGeometry(roadWidth - 1.4, 0.06, 0.34);
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b475c, roughness: 0.92 });
    for (let i = 0; i < 44; i++) {
      const mesh = new THREE.Mesh(sleeperGeo, sleeperMat);
      mesh.position.set(0, 0.025, 12 - i * 3.4);
      this.trackGroup.add(mesh);
      this.sleeperRows.push(mesh);
    }

    this.scene.add(this.trackGroup);
  }

  private setupCityScenery(): void {
    const facadeMats = [0, 1, 2, 3].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createBuildingFacadeTexture(v),
          roughness: 0.72,
          metalness: 0.18,
        })
    );
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const trimMats = [this.assets.cyanGlowMat, this.assets.amberGlowMat, this.assets.pinkGlowMat];

    for (let i = 0; i < 18; i++) {
      for (const side of [-1, 1]) {
        const g = new THREE.Group();
        const bw = 4.6 + ((i * 7) % 3);
        const bh = 9 + ((i * 11 + (side > 0 ? 5 : 0)) % 15);
        const bd = 6.6;

        const facade = facadeMats[(i + (side > 0 ? 1 : 0)) % facadeMats.length];
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          [facade, facade, roofMat, roofMat, facade, facade]
        );
        body.position.y = bh * 0.5;
        g.add(body);

        // Rooftop parapet & neon skyline accent
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.12, 0.22, bd + 0.12),
          trimMats[(i + (side > 0 ? 2 : 0)) % trimMats.length]
        );
        stripe.position.y = bh - 0.2;
        g.add(stripe);

        g.position.set(side * (9.5 + bw * 0.5), 0, 12 - i * 8.6);
        this.scene.add(g);
        this.buildings.push(g);
      }
    }

    // Overhead steel railway catenary portal arches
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
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    this.scene.add(shadow);
    return shadow;
  }

  private initPools(): void {
    for (let i = 0; i < 14; i++) {
      const train = createRealisticTrain(i, this.assets);
      train.visible = false;
      this.scene.add(train);
      this.trainPool.push(train);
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

    for (let i = 0; i < 48; i++) {
      const coin = createRealisticCoin(this.assets);
      coin.visible = false;
      this.scene.add(coin);
      this.coinPool.push(coin);
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  applySnapshot(snap: FrameSnapshot): void {
    if (this.paused) return;

    // Scroll ballast gravel texture + sleepers + city + catenary arches
    this.trackBedTex.offset.y = -(snap.distance * 0.105) % 1;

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
      this.buildings[i].position.z = z;
    }

    const archSpan = 6 * 26;
    const archOffset = snap.distance % archSpan;
    for (let i = 0; i < this.arches.length; i++) {
      let z = -10 - i * 26 + archOffset;
      if (z > 16) z -= archSpan;
      this.arches[i].position.z = z;
    }

    // Subtle pulsing strobe effect on barrier amber lamps & gantry pink beacons
    const strobe = 0.72 + 0.28 * Math.sin(snap.timeSec * 9.0);
    this.assets.amberGlowMat.color.setRGB(1.0 * strobe, 0.88 * strobe, 0.28 * strobe);
    this.assets.pinkGlowMat.color.setRGB(0.96 * strobe, 0.44 * strobe, 0.72 * strobe);

    // Animate articulated runner character
    this.animateRunner(snap);

    // Ground shadow tracks X and shrinks smoothly with jump height
    const shadowScale = Math.max(0.35, 1 - snap.player.y * 0.18);
    this.playerShadow.position.x = snap.player.x;
    this.playerShadow.scale.set(shadowScale, shadowScale, 1);

    // Subtle camera follow + hit shake
    const shakeX = snap.camShake > 0 ? Math.sin(snap.timeSec * 72) * snap.camShake * 0.35 : 0;
    const shakeY = snap.camShake > 0 ? Math.cos(snap.timeSec * 64) * snap.camShake * 0.25 : 0;
    this.camera.position.x = snap.player.x * 0.36 + shakeX;
    this.camera.position.y = 4.85 + snap.player.y * 0.18 + shakeY;
    this.camera.lookAt(snap.player.x * 0.2, 1.75, -16);

    // Sync obstacle pools
    let tIdx = 0;
    let bIdx = 0;
    let sIdx = 0;
    for (const o of snap.obstacles) {
      const x = o.l * GAME_CONSTANTS.LANE_WIDTH;
      if (o.k === 2 && tIdx < this.trainPool.length) {
        const mesh = this.trainPool[tIdx++];
        mesh.visible = true;
        mesh.position.set(x, 0, o.z);
        setTrainLivery(mesh, o.c, this.assets);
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
    for (let i = bIdx; i < this.barrierPool.length; i++) this.barrierPool[i].visible = false;
    for (let i = sIdx; i < this.signPool.length; i++) this.signPool[i].visible = false;

    // Sync embossed coin pool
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
      // Realistic low athletic crouch/squat (knees bent back, torso pitched forward, head looking ahead)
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
      // Dynamic athletic hurdle/jump tuck pose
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

    // Realistic sprinting gait with natural hip bob, torso counter-twist, and knee/elbow articulation
    const c = p.runCycle;
    const s = Math.sin(c);
    const bob = Math.abs(s) * 0.085;

    r.hips.position.y = 0.88 + bob;
    r.torso.rotation.x = -0.18;
    r.torso.rotation.y = s * 0.16;
    r.head.rotation.x = 0.12;

    // Legs: +X swings thigh forward (-Z), -X swings thigh back (+Z)
    r.leftHip.rotation.x = s * 0.86;
    r.rightHip.rotation.x = -s * 0.86;

    // Knees always bend backward (-X) naturally during lift & recovery
    r.leftKnee.rotation.x = -Math.max(0.12, 0.55 - Math.cos(c) * 0.65);
    r.rightKnee.rotation.x = -Math.max(0.12, 0.55 + Math.cos(c) * 0.65);

    // Arms pump in opposition to legs with bent elbows (+X bends forearm forward)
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
