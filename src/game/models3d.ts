import * as THREE from 'three';
import { GAME_CONSTANTS, type SkinDefinition } from '../config/defaults';
import {
  createDuckSignTexture,
  createJumpBarrierTexture,
  createRampDeckTexture,
  createTrainFrontTexture,
  createTrainSideTexture,
  createTunnelInteriorTexture,
  createTunnelRoofTexture,
  TRAIN_LIVERIES,
} from './textures';

export interface SharedAssetResources {
  duckSignTex: THREE.CanvasTexture;
  jumpBarrierTex: THREE.CanvasTexture;
  rampDeckTex: THREE.CanvasTexture;
  tunnelTex: THREE.CanvasTexture;
  tunnelRoofTex: THREE.CanvasTexture;
  trainFrontTextures: THREE.CanvasTexture[];
  trainSideTextures: THREE.CanvasTexture[];
  steelMat: THREE.MeshLambertMaterial;
  darkSteelMat: THREE.MeshLambertMaterial;
  rubberMat: THREE.MeshLambertMaterial;
  amberGlowMat: THREE.MeshBasicMaterial;
  cyanGlowMat: THREE.MeshBasicMaterial;
  pinkGlowMat: THREE.MeshBasicMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
}

function createRadialGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.4, midRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSharedAssetResources(): SharedAssetResources {
  const flareTex = createRadialGlowTexture('rgba(255, 252, 225, 0.9)', 'rgba(254, 240, 138, 0.3)');
  return {
    duckSignTex: createDuckSignTexture(),
    jumpBarrierTex: createJumpBarrierTexture(),
    rampDeckTex: createRampDeckTexture(),
    tunnelTex: createTunnelInteriorTexture(),
    tunnelRoofTex: createTunnelRoofTexture(),
    trainFrontTextures: TRAIN_LIVERIES.map((l) => createTrainFrontTexture(l)),
    trainSideTextures: TRAIN_LIVERIES.map((l) => createTrainSideTexture(l)),
    steelMat: new THREE.MeshLambertMaterial({ color: 0x64748b }),
    darkSteelMat: new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    rubberMat: new THREE.MeshLambertMaterial({ color: 0x111827 }),
    amberGlowMat: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    cyanGlowMat: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    pinkGlowMat: new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
    headlightBeamMat: new THREE.MeshBasicMaterial({
      map: flareTex,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}

export interface RunnerSkinMaterials {
  jacket: THREE.MeshLambertMaterial;
  jacketTrim: THREE.MeshLambertMaterial;
  stripe: THREE.MeshLambertMaterial;
  joggers: THREE.MeshLambertMaterial;
  cap: THREE.MeshLambertMaterial;
  shoeUpper: THREE.MeshLambertMaterial;
  pack: THREE.MeshLambertMaterial;
  packAccent: THREE.MeshLambertMaterial;
}

export interface RunnerRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  materials: RunnerSkinMaterials;
}

/**
 * Lightweight, high-FPS sculpted athletic 3D runner using fast MeshLambertMaterial
 * with two-segment articulated knees & elbows, collar + neck, backpack, brimmed cap, and sneakers.
 */
export function createRunnerRig(): RunnerRig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const jacketMat = new THREE.MeshLambertMaterial({ color: 0x0891b2 });
  const jacketTrimMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const stripeMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 });
  const joggerMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6a97c });
  const hairMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });
  const capMat = new THREE.MeshLambertMaterial({ color: 0xe11d48 });
  const shoeUpperMat = new THREE.MeshLambertMaterial({ color: 0xf43f5e });
  const shoeSoleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const packMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const packAccentMat = new THREE.MeshLambertMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.3 });

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.2, 10), joggerMat);
  hips.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.21, 0.56, 10), jacketMat);
  chest.position.y = 0.29;
  chest.scale.set(1.08, 1, 0.72);
  torso.add(chest);

  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.285, 0.16, 10), jacketTrimMat);
  yoke.position.y = 0.48;
  yoke.scale.set(1.08, 1, 0.74);
  torso.add(yoke);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.18, 0.11, 10), jacketTrimMat);
  collar.position.y = 0.59;
  torso.add(collar);

  const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.24, 4, 8), packMat);
  backpack.scale.set(1.18, 1.0, 0.62);
  backpack.position.set(0, 0.34, 0.2);
  torso.add(backpack);

  const packStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), packAccentMat);
  packStrip.position.set(0, 0.38, 0.3);
  torso.add(packStrip);

  const packGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), stripeMat);
  packGlow.position.set(0, 0.24, 0.29);
  torso.add(packGlow);

  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  // Solid sculpted neck bridging smoothly from inside collar up into the skull (no floating head gap!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.2, 10), skinMat);
  neck.position.y = 0.05;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), skinMat);
  skull.scale.set(0.94, 1.05, 0.98);
  skull.position.y = 0.21;
  head.add(skull);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.196, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairBack.position.set(0, 0.23, 0.03);
  hairBack.rotation.x = 0.35;
  head.add(hairBack);

  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.205, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  capDome.position.y = 0.24;
  head.add(capDome);

  const brim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.21, 0.026, 10, 1, false, Math.PI * 0.72, Math.PI * 0.56),
    capMat
  );
  brim.position.set(0, 0.255, -0.14);
  brim.rotation.x = -0.08;
  head.add(brim);

  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.48, 0);
    torso.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.2, 4, 8), jacketMat);
    upperArm.position.y = -0.15;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 8), jacketMat);
    forearm.position.y = -0.13;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), skinMat);
    hand.position.y = -0.27;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, -0.06, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 4, 8), joggerMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 4, 8), joggerMat);
    shin.position.y = -0.19;
    knee.add(shin);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.34), shoeSoleMat);
    sole.position.set(0, -0.43, -0.05);
    knee.add(sole);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.28), shoeUpperMat);
    upper.position.set(0, -0.37, -0.03);
    knee.add(upper);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    materials: {
      jacket: jacketMat,
      jacketTrim: jacketTrimMat,
      stripe: stripeMat,
      joggers: joggerMat,
      cap: capMat,
      shoeUpper: shoeUpperMat,
      pack: packMat,
      packAccent: packAccentMat,
    },
  };
}

export function applyRunnerSkin(rig: RunnerRig, skin: SkinDefinition): void {
  rig.materials.jacket.color.setHex(skin.jacket);
  rig.materials.jacketTrim.color.setHex(skin.jacketTrim);
  rig.materials.stripe.color.setHex(skin.stripe);
  rig.materials.stripe.emissive.setHex(skin.stripe);
  rig.materials.joggers.color.setHex(skin.joggers);
  rig.materials.cap.color.setHex(skin.cap);
  rig.materials.shoeUpper.color.setHex(skin.shoeUpper);
  rig.materials.pack.color.setHex(skin.pack);
  rig.materials.packAccent.color.setHex(skin.packAccent);
  rig.materials.packAccent.emissive.setHex(skin.packAccent);
}

// Shared geometries for pooled trains so GPU vertex buffers are allocated ONCE
const TRAIN_BODY_GEO = new THREE.BoxGeometry(2.26, 2.55, 11.2);
const TRAIN_BUMPER_GEO = new THREE.BoxGeometry(2.32, 0.38, 0.26);
const TRAIN_UNDER_GEO = new THREE.BoxGeometry(1.9, 0.52, 10.6);
const TRAIN_HVAC_GEO = new THREE.BoxGeometry(1.26, 0.22, 2.1);
const TRAIN_LIGHT_POOL_GEO = new THREE.PlaneGeometry(2.5, 4.6);

const TRAIN_ROOF_GEO = (() => {
  const s = new THREE.Shape();
  s.moveTo(-1.13, 0);
  s.quadraticCurveTo(-1.1, 0.24, -0.78, 0.28);
  s.lineTo(0.78, 0.28);
  s.quadraticCurveTo(1.1, 0.24, 1.13, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 11.2, bevelEnabled: false, curveSegments: 5 });
  geo.translate(0, 3.09, -5.6);
  return geo;
})();

/**
 * High-FPS realistic modern metro train (only 6 lean meshes vs. 25 previously!).
 */
export function createRealisticTrain(liveryIdx: number, res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const idx = liveryIdx % TRAIN_LIVERIES.length;

  const frontMat = new THREE.MeshLambertMaterial({ map: res.trainFrontTextures[idx] });
  const sideMat = new THREE.MeshLambertMaterial({ map: res.trainSideTextures[idx] });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

  const carBody = new THREE.Mesh(TRAIN_BODY_GEO, [
    sideMat,
    sideMat,
    roofMat,
    res.darkSteelMat,
    frontMat,
    frontMat,
  ]);
  carBody.position.y = 1.82;
  g.add(carBody);

  const roofCrown = new THREE.Mesh(TRAIN_ROOF_GEO, roofMat);
  g.add(roofCrown);

  const bumper = new THREE.Mesh(TRAIN_BUMPER_GEO, res.darkSteelMat);
  bumper.position.set(0, 0.65, 5.64);
  g.add(bumper);

  const underFrame = new THREE.Mesh(TRAIN_UNDER_GEO, res.rubberMat);
  underFrame.position.y = 0.34;
  g.add(underFrame);

  for (const az of [-2.8, 2.8]) {
    const hvac = new THREE.Mesh(TRAIN_HVAC_GEO, res.darkSteelMat);
    hvac.position.set(0, 3.44, az);
    g.add(hvac);
  }

  const railLightPool = new THREE.Mesh(TRAIN_LIGHT_POOL_GEO, res.headlightBeamMat);
  railLightPool.rotation.x = -Math.PI / 2;
  railLightPool.position.set(0, 0.05, 7.9);
  g.add(railLightPool);

  return g;
}

export function setTrainLivery(train: THREE.Group, liveryIdx: number, res: SharedAssetResources): void {
  const carBody = train.children[0] as THREE.Mesh | undefined;
  if (!carBody || !Array.isArray(carBody.material)) return;
  const idx = liveryIdx % TRAIN_LIVERIES.length;
  const mats = carBody.material as THREE.MeshLambertMaterial[];
  if (mats[0].map !== res.trainSideTextures[idx]) {
    mats[0].map = res.trainSideTextures[idx];
    mats[1].map = res.trainSideTextures[idx];
    mats[4].map = res.trainFrontTextures[idx];
    mats[5].map = res.trainFrontTextures[idx];
    mats[0].needsUpdate = true;
    mats[4].needsUpdate = true;
  }
}

const SIGN_PILLAR_GEO = new THREE.CylinderGeometry(0.095, 0.11, 3.25, 8);
const SIGN_BOARD_GEO = new THREE.BoxGeometry(2.44, 1.44, 0.26);
const SIGN_CLEARANCE_GEO = new THREE.BoxGeometry(2.38, 0.08, 0.3);

export function createRealisticDuckSign(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();

  for (const sx of [-1.18, 1.18]) {
    const pillar = new THREE.Mesh(SIGN_PILLAR_GEO, res.steelMat);
    pillar.position.set(sx, 1.63, 0);
    g.add(pillar);
  }

  const signFaceMat = new THREE.MeshLambertMaterial({
    map: res.duckSignTex,
    emissive: 0x0e7490,
    emissiveMap: res.duckSignTex,
    emissiveIntensity: 0.4,
  });
  const board = new THREE.Mesh(SIGN_BOARD_GEO, [
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    signFaceMat,
    signFaceMat,
  ]);
  board.position.set(0, 2.26, 0);
  g.add(board);

  const clearanceBar = new THREE.Mesh(SIGN_CLEARANCE_GEO, res.cyanGlowMat);
  clearanceBar.position.set(0, 1.46, 0);
  g.add(clearanceBar);

  return g;
}

const BARRIER_LEG_GEO = new THREE.BoxGeometry(0.16, 1.12, 0.5);
const BARRIER_PLANK_GEO = new THREE.BoxGeometry(2.38, 0.68, 0.18);
const BARRIER_TOP_GEO = new THREE.BoxGeometry(2.36, 0.07, 0.22);

export function createRealisticJumpBarrier(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();

  for (const sx of [-1.02, 1.02]) {
    const leg = new THREE.Mesh(BARRIER_LEG_GEO, res.darkSteelMat);
    leg.position.set(sx, 0.56, 0);
    g.add(leg);
  }

  const plankFaceMat = new THREE.MeshLambertMaterial({
    map: res.jumpBarrierTex,
    emissive: 0x92400e,
    emissiveMap: res.jumpBarrierTex,
    emissiveIntensity: 0.3,
  });
  const plank = new THREE.Mesh(BARRIER_PLANK_GEO, [
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    plankFaceMat,
    plankFaceMat,
  ]);
  plank.position.set(0, 0.78, 0);
  g.add(plank);

  const topLip = new THREE.Mesh(BARRIER_TOP_GEO, res.amberGlowMat);
  topLip.position.set(0, 1.15, 0);
  g.add(topLip);

  return g;
}

export function createRealisticRamp(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const len = GAME_CONSTANTS.RAMP_LENGTH;
  const h = GAME_CONSTANTS.TRAIN_ROOF_Y;
  const w = 2.22;
  const slopeLen = Math.hypot(len, h);
  const angle = Math.atan2(h, len);

  const deckMat = new THREE.MeshLambertMaterial({ map: res.rampDeckTex });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, slopeLen), [
    res.darkSteelMat,
    res.darkSteelMat,
    deckMat,
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
  ]);
  deck.position.set(0, h * 0.5 - 0.04, 0);
  deck.rotation.x = angle;
  g.add(deck);

  const backPostGeo = new THREE.BoxGeometry(0.18, h, 0.22);
  for (const sx of [-w * 0.45, w * 0.45]) {
    const post = new THREE.Mesh(backPostGeo, res.darkSteelMat);
    post.position.set(sx, h * 0.5, -len * 0.45);
    g.add(post);
  }

  return g;
}

/**
 * Flat-topped concrete Subway Overpass / Tunnel (5 lean meshes total!).
 * Top deck sits cleanly at TUNNEL_ROOF_Y (5.05m) so players on top of trains
 * can jump onto the flat tunnel roof and run across it!
 */
export function createSubwayTunnel(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const tunnelLen = GAME_CONSTANTS.TUNNEL_LENGTH;
  const roofY = GAME_CONSTANTS.TUNNEL_ROOF_Y;
  const halfW = 5.9;
  const slabThick = 0.42;

  const wallMat = new THREE.MeshLambertMaterial({ map: res.tunnelTex });
  const roofTopMat = new THREE.MeshLambertMaterial({ map: res.tunnelRoofTex });
  const concreteMat = new THREE.MeshLambertMaterial({ color: 0x4b5563 });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

  // Left & right thick concrete tunnel sidewalls
  const wallGeo = new THREE.BoxGeometry(0.75, roofY, tunnelLen);
  for (const sx of [-halfW, halfW]) {
    const wall = new THREE.Mesh(wallGeo, [
      wallMat,
      wallMat,
      concreteMat,
      concreteMat,
      concreteMat,
      concreteMat,
    ]);
    wall.position.set(sx, roofY * 0.5, 0);
    g.add(wall);
  }

  // Flat concrete roof deck slab (top flush with roofY = 5.05m!)
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 0.8, slabThick, tunnelLen), [
    concreteMat,
    concreteMat,
    roofTopMat, // +Y top surface the player runs on!
    wallMat, // -Y underside ceiling visible when running inside the tunnel!
    trimMat,
    trimMat,
  ]);
  roofSlab.position.set(0, roofY - slabThick * 0.5, 0);
  g.add(roofSlab);

  // Low rooftop concrete parapet curbs along left & right edges of the flat tunnel top
  const parapetGeo = new THREE.BoxGeometry(0.38, 0.42, tunnelLen);
  for (const sx of [-(halfW + 0.15), halfW + 0.15]) {
    const parapet = new THREE.Mesh(parapetGeo, trimMat);
    parapet.position.set(sx, roofY + 0.21, 0);
    g.add(parapet);
  }

  // Glowing cyan/amber entrance clearance beam across the front lip
  const frontLip = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 2 - 0.6, 0.14, 0.14),
    res.amberGlowMat
  );
  frontLip.position.set(0, roofY - slabThick - 0.05, tunnelLen * 0.5);
  g.add(frontLip);

  return g;
}
