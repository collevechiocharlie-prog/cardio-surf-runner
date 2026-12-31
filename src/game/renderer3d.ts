import * as THREE from 'three';
import { GAME_CONSTANTS } from '../config/defaults';
import type { FrameSnapshot } from './types';

const TRAIN_COLORS = [0xff3b5c, 0x2563eb, 0x10b981];

export class Renderer3D {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly trackGroup = new THREE.Group();
  private readonly sleeperRows: THREE.Mesh[] = [];
  private readonly buildings: THREE.Group[] = [];
  private readonly arches: THREE.Group[] = [];

  private readonly playerRoot = new THREE.Group();
  private readonly playerBody = new THREE.Group();
  private readonly leftArm = new THREE.Mesh();
  private readonly rightArm = new THREE.Mesh();
  private readonly leftLeg = new THREE.Mesh();
  private readonly rightLeg = new THREE.Mesh();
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
    this.scene.background = new THREE.Color(0x0b1026);
    this.scene.fog = new THREE.FogExp2(0x0b1026, 0.0115);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / Math.max(1, h), 0.1, 180);
    this.camera.position.set(0, 5.2, 8.2);
    this.camera.lookAt(0, 1.8, -14);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    this.setupLights();
    this.setupHorizon();
    this.setupTrack();
    this.setupCityScenery();
    this.playerShadow = this.setupPlayer();
    this.initPools();

    window.addEventListener('resize', this.handleResize);
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 1.15);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfff1d0, 1.6);
    dir.position.set(12, 24, 14);
    this.scene.add(dir);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rim.position.set(-14, 10, -20);
    this.scene.add(rim);
  }

  private setupHorizon(): void {
    // Sunset / neon sun disc on the distant horizon
    const sunGeo = new THREE.CircleGeometry(22, 32);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xff5f9e,
      fog: false,
      transparent: true,
      opacity: 0.78,
    });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(0, 22, -135);
    this.scene.add(sun);

    const glowGeo = new THREE.RingGeometry(22, 32, 32);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      fog: false,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.set(0, 22, -136);
    this.scene.add(glow);
  }

  private setupTrack(): void {
    const roadWidth = GAME_CONSTANTS.LANE_WIDTH * 3 + 2.4;
    const roadGeo = new THREE.PlaneGeometry(roadWidth, 170);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x182038,
      roughness: 0.85,
      metalness: 0.1,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -65);
    this.trackGroup.add(road);

    // Sidewalks / platforms
    const sideGeo = new THREE.BoxGeometry(10, 0.7, 170);
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    for (const dir of [-1, 1]) {
      const side = new THREE.Mesh(sideGeo, sideMat);
      side.position.set(dir * (roadWidth * 0.5 + 5), 0.25, -65);
      this.trackGroup.add(side);

      // Glowing neon curb trim
      const trimGeo = new THREE.BoxGeometry(0.18, 0.22, 170);
      const trimMat = new THREE.MeshBasicMaterial({
        color: dir === -1 ? 0x22d3ee : 0xf472b6,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(dir * (roadWidth * 0.5 + 0.08), 0.62, -65);
      this.trackGroup.add(trim);
    }

    // Metallic rails for each of the 3 lanes
    const railGeo = new THREE.BoxGeometry(0.12, 0.08, 170);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.25,
    });
    for (const lane of [-1, 0, 1]) {
      const cx = lane * GAME_CONSTANTS.LANE_WIDTH;
      for (const offset of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(cx + offset, 0.05, -65);
        this.trackGroup.add(rail);
      }
    }

    // Lane divider glow strips
    const divGeo = new THREE.PlaneGeometry(0.1, 170);
    const divMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
    for (const x of [-GAME_CONSTANTS.LANE_WIDTH * 0.5, GAME_CONSTANTS.LANE_WIDTH * 0.5]) {
      const div = new THREE.Mesh(divGeo, divMat);
      div.rotation.x = -Math.PI / 2;
      div.position.set(x, 0.02, -65);
      this.trackGroup.add(div);
    }

    // Scrolling wooden sleepers across all 3 tracks
    const sleeperGeo = new THREE.BoxGeometry(roadWidth - 1.2, 0.05, 0.32);
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    for (let i = 0; i < 42; i++) {
      const mesh = new THREE.Mesh(sleeperGeo, sleeperMat);
      mesh.position.set(0, 0.02, 12 - i * 3.5);
      this.trackGroup.add(mesh);
      this.sleeperRows.push(mesh);
    }

    this.scene.add(this.trackGroup);
  }

  private setupCityScenery(): void {
    const palette = [0x1e293b, 0x172554, 0x312e81, 0x1e1b4b];
    const windowMatA = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const windowMatB = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const windowMatC = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    const winMats = [windowMatA, windowMatB, windowMatC];

    for (let i = 0; i < 18; i++) {
      for (const side of [-1, 1]) {
        const g = new THREE.Group();
        const bw = 4.2 + ((i * 7) % 3);
        const bh = 8 + ((i * 11 + (side > 0 ? 5 : 0)) % 14);
        const bd = 6;

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          new THREE.MeshStandardMaterial({
            color: palette[(i + (side > 0 ? 1 : 0)) % palette.length],
            roughness: 0.8,
          })
        );
        body.position.y = bh * 0.5;
        g.add(body);

        // Glowing neon roofline stripe
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.1, 0.25, bd + 0.1),
          winMats[(i + (side > 0 ? 2 : 0)) % winMats.length]
        );
        stripe.position.y = bh - 0.35;
        g.add(stripe);

        // Simple glowing window strip facing the track
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, bh * 0.65, bd * 0.55),
          winMats[i % winMats.length]
        );
        win.position.set(-side * (bw * 0.5 + 0.02), bh * 0.5, 0);
        g.add(win);

        g.position.set(side * (9.2 + bw * 0.5), 0, 12 - i * 8.5);
        this.scene.add(g);
        this.buildings.push(g);
      }
    }

    // Overhead neon portal arches spaced along the track for depth & speed feel
    const archMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const span = GAME_CONSTANTS.LANE_WIDTH * 3 + 2.6;

    for (let i = 0; i < 6; i++) {
      const arch = new THREE.Group();
      const postGeo = new THREE.BoxGeometry(0.35, 7.2, 0.35);
      const leftPost = new THREE.Mesh(postGeo, archMat);
      leftPost.position.set(-span * 0.5, 3.6, 0);
      const rightPost = new THREE.Mesh(postGeo, archMat);
      rightPost.position.set(span * 0.5, 3.6, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(span + 0.35, 0.35, 0.35), archMat);
      topBar.position.set(0, 7.2, 0);
      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(span - 0.6, 0.14, 0.4), neonMat);
      glowStrip.position.set(0, 6.95, 0);

      arch.add(leftPost, rightPost, topBar, glowStrip);
      arch.position.set(0, 0, -10 - i * 26);
      this.scene.add(arch);
      this.arches.push(arch);
    }
  }

  private setupPlayer(): THREE.Mesh {
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35, metalness: 0.15 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.5 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const packMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.88, 0.42), jacketMat);
    torso.position.y = 1.18;
    this.playerBody.add(torso);

    // Sporty backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.24), packMat);
    pack.position.set(0, 1.2, 0.28);
    this.playerBody.add(pack);

    // Head + cap/visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), skinMat);
    head.position.y = 1.92;
    this.playerBody.add(head);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.6), shoeMat);
    cap.position.set(0, 2.18, -0.02);
    this.playerBody.add(cap);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), visorMat);
    band.position.set(0, 2.04, 0);
    this.playerBody.add(band);

    // Articulated limbs
    const armGeo = new THREE.BoxGeometry(0.22, 0.72, 0.22);
    armGeo.translate(0, -0.28, 0);
    this.leftArm.geometry = armGeo;
    this.leftArm.material = jacketMat;
    this.leftArm.position.set(-0.5, 1.5, 0);

    this.rightArm.geometry = armGeo;
    this.rightArm.material = jacketMat;
    this.rightArm.position.set(0.5, 1.5, 0);

    const legGeo = new THREE.BoxGeometry(0.26, 0.76, 0.28);
    legGeo.translate(0, -0.34, 0);
    this.leftLeg.geometry = legGeo;
    this.leftLeg.material = pantsMat;
    this.leftLeg.position.set(-0.2, 0.76, 0);

    const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.42), shoeMat);
    leftShoe.position.set(0, -0.7, -0.06);
    this.leftLeg.add(leftShoe);

    this.rightLeg.geometry = legGeo;
    this.rightLeg.material = pantsMat;
    this.rightLeg.position.set(0.2, 0.76, 0);

    const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.42), shoeMat);
    rightShoe.position.set(0, -0.7, -0.06);
    this.rightLeg.add(rightShoe);

    this.playerBody.add(this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);
    this.playerRoot.add(this.playerBody);
    this.scene.add(this.playerRoot);

    // Ground shadow disc
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 20),
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    this.scene.add(shadow);
    return shadow;
  }

  private initPools(): void {
    for (let i = 0; i < 16; i++) {
      const train = this.createTrainMesh(i % TRAIN_COLORS.length);
      train.visible = false;
      this.scene.add(train);
      this.trainPool.push(train);
    }

    for (let i = 0; i < 16; i++) {
      const barrier = this.createLowBarrierMesh();
      barrier.visible = false;
      this.scene.add(barrier);
      this.barrierPool.push(barrier);
    }

    for (let i = 0; i < 16; i++) {
      const sign = this.createOverheadSignMesh();
      sign.visible = false;
      this.scene.add(sign);
      this.signPool.push(sign);
    }

    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.2,
    });
    for (let i = 0; i < 48; i++) {
      const coin = new THREE.Mesh(coinGeo, coinMat);
      coin.visible = false;
      this.scene.add(coin);
      this.coinPool.push(coin);
    }
  }

  private createTrainMesh(colorIdx: number): THREE.Group {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: TRAIN_COLORS[colorIdx],
      roughness: 0.35,
      metalness: 0.2,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.1, 11.2), bodyMat);
    chassis.position.y = 1.65;
    g.add(chassis);

    // Front windshield (facing player at +Z)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.95, 0.12), darkMat);
    windshield.position.set(0, 2.35, 5.62);
    g.add(windshield);

    // White accent stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 11.24), stripeMat);
    stripe.position.set(0, 1.45, 0);
    g.add(stripe);

    // Bright twin headlights
    for (const hx of [-0.68, 0.68]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.14), lightMat);
      lamp.position.set(hx, 0.85, 5.62);
      g.add(lamp);
    }

    // Roof AC boxes
    const acGeo = new THREE.BoxGeometry(1.3, 0.28, 2.2);
    const ac1 = new THREE.Mesh(acGeo, darkMat);
    ac1.position.set(0, 3.3, -2.5);
    const ac2 = new THREE.Mesh(acGeo, darkMat);
    ac2.position.set(0, 3.3, 2.5);
    g.add(ac1, ac2);

    return g;
  }

  private createLowBarrierMesh(): THREE.Group {
    const g = new THREE.Group();
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.3,
      roughness: 0.4,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // Two legs
    const legGeo = new THREE.BoxGeometry(0.22, 1.05, 0.32);
    const leftLeg = new THREE.Mesh(legGeo, darkMat);
    leftLeg.position.set(-1.02, 0.52, 0);
    const rightLeg = new THREE.Mesh(legGeo, darkMat);
    rightLeg.position.set(1.02, 0.52, 0);

    // Bright hazard crossbar (clearly low -> JUMP!)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.55, 0.38), yellowMat);
    bar.position.set(0, 0.85, 0);

    // Glowing top strip
    const topGlow = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.12, 0.42), glowMat);
    topGlow.position.set(0, 1.14, 0);

    g.add(leftLeg, rightLeg, bar, topGlow);
    return g;
  }

  private createOverheadSignMesh(): THREE.Group {
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.5 });
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      emissive: 0x9d174d,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

    // Tall outer posts leaving clear open space underneath
    const postGeo = new THREE.BoxGeometry(0.2, 3.1, 0.24);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-1.14, 1.55, 0);
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(1.14, 1.55, 0);

    // High beam from y=1.35 to y=2.95 (clearly overhead -> DUCK!)
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.45, 0.42), boardMat);
    board.position.set(0, 2.25, 0);

    // Cyan bottom clearance edge light
    const underGlow = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.14, 0.46), neonMat);
    underGlow.position.set(0, 1.5, 0);

    g.add(leftPost, rightPost, board, underGlow);
    return g;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  applySnapshot(snap: FrameSnapshot): void {
    if (this.paused) return;

    // Scroll sleepers, buildings, and arches deterministically from snap.distance
    const sleeperOffset = snap.distance % 3.5;
    for (let i = 0; i < this.sleeperRows.length; i++) {
      this.sleeperRows[i].position.z = 12 - i * 3.5 + sleeperOffset;
    }

    const bldSpan = 18 * 8.5;
    const bldOffset = snap.distance % bldSpan;
    for (let i = 0; i < this.buildings.length; i++) {
      const row = Math.floor(i / 2);
      let z = 12 - row * 8.5 + bldOffset;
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

    // Update runner avatar
    this.playerRoot.position.set(snap.player.x, snap.player.y, GAME_CONSTANTS.PLAYER_Z);
    this.playerBody.rotation.z = snap.player.laneTilt;

    // Blink during invulnerability frames
    this.playerRoot.visible = !snap.player.invuln || Math.floor(snap.timeSec * 18) % 2 === 0;

    if (snap.player.isDucking) {
      this.playerBody.scale.set(1.12, 0.52, 1.12);
      this.playerBody.rotation.x = 0.28;
    } else if (snap.player.isJumping) {
      this.playerBody.scale.set(0.95, 1.06, 0.95);
      this.playerBody.rotation.x = -0.18;
    } else {
      this.playerBody.scale.set(1, 1, 1);
      this.playerBody.rotation.x = 0.08;
    }

    // Swing limbs
    const swing = snap.player.isJumping ? 0.85 : Math.sin(snap.player.runCycle) * 0.78;
    this.leftArm.rotation.x = swing;
    this.rightArm.rotation.x = -swing;
    this.leftLeg.rotation.x = -swing;
    this.rightLeg.rotation.x = swing;

    // Ground shadow tracks X and shrinks with height
    const shadowScale = Math.max(0.35, 1 - snap.player.y * 0.18);
    this.playerShadow.position.x = snap.player.x;
    this.playerShadow.scale.set(shadowScale, shadowScale, 1);

    // Subtle camera follow + hit shake
    const shakeX = snap.camShake > 0 ? Math.sin(snap.timeSec * 72) * snap.camShake * 0.35 : 0;
    const shakeY = snap.camShake > 0 ? Math.cos(snap.timeSec * 64) * snap.camShake * 0.25 : 0;
    this.camera.position.x = snap.player.x * 0.38 + shakeX;
    this.camera.position.y = 5.15 + snap.player.y * 0.18 + shakeY;
    this.camera.lookAt(snap.player.x * 0.22, 1.65, -16);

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
        const chassis = mesh.children[0] as THREE.Mesh;
        (chassis.material as THREE.MeshStandardMaterial).color.setHex(
          TRAIN_COLORS[o.c % TRAIN_COLORS.length]
        );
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

    // Sync coin pool
    let cIdx = 0;
    for (const c of snap.coins) {
      if (cIdx >= this.coinPool.length) break;
      const mesh = this.coinPool[cIdx++];
      mesh.visible = true;
      mesh.position.set(c.l * GAME_CONSTANTS.LANE_WIDTH, c.y, c.z);
      mesh.rotation.y = snap.timeSec * 3.8 + c.id * 0.5;
    }
    for (let i = cIdx; i < this.coinPool.length; i++) this.coinPool[i].visible = false;

    this.renderer.render(this.scene, this.camera);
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
