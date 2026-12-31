import * as THREE from 'three';
import { GAME_CONSTANTS, type SkinDefinition } from '../config/defaults';
import {
  createCoinFaceTexture,
  createDuckSignTexture,
  createJumpBarrierTexture,
  createRampDeckTexture,
  createTrainFrontTexture,
  createTrainSideTexture,
  TRAIN_LIVERIES,
} from './textures';

export interface SharedAssetResources {
  duckSignTex: THREE.CanvasTexture;
  jumpBarrierTex: THREE.CanvasTexture;
  rampDeckTex: THREE.CanvasTexture;
  coinFaceTex: THREE.CanvasTexture;
  trainFrontTextures: THREE.CanvasTexture[];
  trainSideTextures: THREE.CanvasTexture[];
  steelMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  amberGlowMat: THREE.MeshBasicMaterial;
  cyanGlowMat: THREE.MeshBasicMaterial;
  pinkGlowMat: THREE.MeshBasicMaterial;
  headlightGlowMat: THREE.MeshBasicMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
}

function createRadialGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.35, midRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSharedAssetResources(): SharedAssetResources {
  const flareTex = createRadialGlowTexture('rgba(255, 252, 225, 0.95)', 'rgba(254, 240, 138, 0.35)');
  return {
    duckSignTex: createDuckSignTexture(),
    jumpBarrierTex: createJumpBarrierTexture(),
    rampDeckTex: createRampDeckTexture(),
    coinFaceTex: createCoinFaceTexture(),
    trainFrontTextures: TRAIN_LIVERIES.map((l) => createTrainFrontTexture(l)),
    trainSideTextures: TRAIN_LIVERIES.map((l) => createTrainSideTexture(l)),
    steelMat: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.65,
      roughness: 0.32,
    }),
    darkSteelMat: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.55,
      roughness: 0.45,
    }),
    rubberMat: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.9,
      metalness: 0.05,
    }),
    chromeMat: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.9,
      roughness: 0.18,
    }),
    amberGlowMat: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    cyanGlowMat: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    pinkGlowMat: new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
    headlightGlowMat: new THREE.MeshBasicMaterial({ color: 0xfffbeb }),
    headlightBeamMat: new THREE.MeshBasicMaterial({
      map: flareTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}

export interface RunnerSkinMaterials {
  jacket: THREE.MeshStandardMaterial;
  jacketTrim: THREE.MeshStandardMaterial;
  stripe: THREE.MeshStandardMaterial;
  joggers: THREE.MeshStandardMaterial;
  cap: THREE.MeshStandardMaterial;
  shoeUpper: THREE.MeshStandardMaterial;
  pack: THREE.MeshStandardMaterial;
  packAccent: THREE.MeshStandardMaterial;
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
 * Builds a realistic, athletic two-segment articulated 3D runner character
 * with sculpted windbreaker, backpack, brimmed cap, sport shades, and sneakers.
 */
export function createRunnerRig(): RunnerRig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x0891b2, roughness: 0.42, metalness: 0.12 });
  const jacketTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const joggerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6a97c, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.85, roughness: 0.12 });
  const shoeUpperMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
  const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const packAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.3,
    roughness: 0.35,
  });

  // Pelvis / Waistband
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.2, 14), joggerMat);
  hips.add(pelvis);

  // Torso group (hinges from hips so runner leans forward naturally)
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);

  // Sculpted athletic upper torso (tapered chest)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.21, 0.56, 16), jacketMat);
  chest.position.y = 0.29;
  chest.scale.set(1.08, 1, 0.72);
  torso.add(chest);

  // Dark shoulder yoke + reflective chest/back chevron
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.285, 0.16, 16), jacketTrimMat);
  yoke.position.y = 0.48;
  yoke.scale.set(1.08, 1, 0.74);
  torso.add(yoke);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 14), jacketTrimMat);
  collar.position.y = 0.6;
  torso.add(collar);

  // Sleek running hydration backpack (visible from behind — player's main camera angle!)
  const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.24, 6, 12), packMat);
  backpack.scale.set(1.18, 1.0, 0.62);
  backpack.position.set(0, 0.34, 0.2);
  torso.add(backpack);

  const packStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), packAccentMat);
  packStrip.position.set(0, 0.38, 0.3);
  torso.add(packStrip);

  const packGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), stripeMat);
  packGlow.position.set(0, 0.24, 0.29);
  torso.add(packGlow);

  // Backpack shoulder straps
  for (const sx of [-0.17, 0.17]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.28), jacketTrimMat);
    strap.position.set(sx, 0.34, 0.06);
    torso.add(strap);
  }

  // Neck + Sculpted Head
  const head = new THREE.Group();
  head.position.y = 0.64;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.12, 12), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 16), skinMat);
  skull.scale.set(0.94, 1.05, 0.98);
  skull.position.y = 0.22;
  head.add(skull);

  // Back/side hair contour
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairBack.position.set(0, 0.23, 0.03);
  hairBack.rotation.x = 0.35;
  head.add(hairBack);

  // Athletic Baseball Cap (dome + forward-facing curved visor + rear strap)
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  capDome.position.y = 0.24;
  head.add(capDome);

  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), shoeSoleMat);
  capButton.position.y = 0.45;
  head.add(capButton);

  // Forward brim pointing in -Z (direction of travel)
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.026, 16, 1, false, Math.PI * 0.72, Math.PI * 0.56), capMat);
  brim.position.set(0, 0.255, -0.14);
  brim.rotation.x = 0.12;
  head.add(brim);

  // Sport sunglasses wrap
  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.12), shadesMat);
  shades.position.set(0, 0.22, -0.13);
  head.add(shades);

  // Two-Segment Articulated Arms
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.48, 0);
    torso.add(shoulder);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), jacketMat);
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.2, 6, 10), jacketMat);
    upperArm.position.y = -0.15;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 6, 10), jacketMat);
    forearm.position.y = -0.13;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.045, 10), stripeMat);
    cuff.position.y = -0.23;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), skinMat);
    hand.position.y = -0.28;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Two-Segment Articulated Legs + Detailed Running Sneakers
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, -0.06, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.28, 6, 12), joggerMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), joggerMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.26, 6, 12), joggerMat);
    shin.position.y = -0.19;
    knee.add(shin);

    // Neon ankle jogger cuff
    const ankleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.05, 10), stripeMat);
    ankleBand.position.y = -0.35;
    knee.add(ankleBand);

    // Detailed running sneaker (white midsole + sculpted crimson upper + toe cap)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.42, -0.05);
    knee.add(shoeGroup);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.34), shoeSoleMat);
    sole.position.y = -0.01;
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.1, 0.28), shoeUpperMat);
    upper.position.set(0, 0.05, 0.02);
    shoeGroup.add(upper);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), shoeUpperMat);
    toe.scale.set(1, 0.72, 1.15);
    toe.position.set(0, 0.04, -0.12);
    shoeGroup.add(toe);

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

/**
 * Builds a realistic modern metro/subway car with contoured roof, LED destination board,
 * glossy cab windshield, wipers, sliding side doors, windows, undercarriage wheel bogies,
 * front coupler bumper, roof HVAC units, and glowing headlight beams.
 */
export function createRealisticTrain(liveryIdx: number, res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const idx = liveryIdx % TRAIN_LIVERIES.length;

  const frontMat = new THREE.MeshStandardMaterial({
    map: res.trainFrontTextures[idx],
    roughness: 0.32,
    metalness: 0.25,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    map: res.trainSideTextures[idx],
    roughness: 0.35,
    metalness: 0.35,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.48,
    metalness: 0.45,
  });

  // Main carbody with multi-face materials: [+x, -x, +y, -y, +z(front), -z(back)]
  const bodyMaterials = [sideMat, sideMat, roofMat, res.darkSteelMat, frontMat, frontMat];
  const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.55, 11.2), bodyMaterials);
  carBody.position.y = 1.82;
  g.add(carBody);

  // Sleek extruded aerodynamic metro roof arch flush with carbody width
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.13, 0);
  roofShape.quadraticCurveTo(-1.1, 0.24, -0.78, 0.28);
  roofShape.lineTo(0.78, 0.28);
  roofShape.quadraticCurveTo(1.1, 0.24, 1.13, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 11.2,
    bevelEnabled: false,
    curveSegments: 8,
  });
  roofGeo.translate(0, 3.09, -5.6);
  const roofCrown = new THREE.Mesh(roofGeo, roofMat);
  g.add(roofCrown);

  // Front aerodynamic bumper skirt + coupler assembly facing player (+Z)
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.34, 0.28), res.darkSteelMat);
  bumper.position.set(0, 0.66, 5.64);
  g.add(bumper);

  const couplerShaft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.42), res.steelMat);
  couplerShaft.position.set(0, 0.62, 5.84);
  g.add(couplerShaft);

  const couplerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10), res.chromeMat);
  couplerHead.rotation.x = Math.PI / 2;
  couplerHead.position.set(0, 0.62, 6.06);
  g.add(couplerHead);

  // Side cab rearview mirrors
  for (const mx of [-1.22, 1.22]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), res.darkSteelMat);
    arm.position.set(mx, 2.25, 5.45);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.12), res.darkSteelMat);
    mirror.position.set(mx + (mx > 0 ? 0.08 : -0.08), 2.18, 5.48);
    g.add(arm, mirror);
  }

  // Soft additive headlight flares + warm light pool cast onto the tracks ahead
  for (const hx of [-0.68, 0.68]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), res.headlightGlowMat);
    lens.position.set(hx, 1.18, 5.63);
    g.add(lens);

    const flare = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), res.headlightBeamMat);
    flare.position.set(hx, 1.18, 5.68);
    g.add(flare);
  }

  const railLightPool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), res.headlightBeamMat);
  railLightPool.rotation.x = -Math.PI / 2;
  railLightPool.position.set(0, 0.05, 8.1);
  g.add(railLightPool);

  // Low-profile roof HVAC cooling pods flush on the curved roof crown
  for (const az of [-3.1, 0, 3.1]) {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.2, 1.95), res.darkSteelMat);
    hvac.position.set(0, 3.44, az);
    g.add(hvac);

    const grill = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 1.7), res.steelMat);
    grill.position.set(0, 3.55, az);
    g.add(grill);
  }

  // Undercarriage chassis frame + 2 detailed steel wheel bogies resting on the rails
  const underFrame = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.42, 10.6), res.rubberMat);
  underFrame.position.y = 0.42;
  g.add(underFrame);

  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const bz of [-3.4, 3.4]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 2.1), res.darkSteelMat);
    bogie.position.set(0, 0.36, bz);
    g.add(bogie);

    for (const wz of [-0.62, 0.62]) {
      for (const wx of [-0.62, 0.62]) {
        const wheel = new THREE.Mesh(wheelGeo, res.chromeMat);
        wheel.position.set(wx, 0.28, bz + wz);
        g.add(wheel);
      }
    }
  }

  return g;
}

/**
 * Helper to swap a pooled train's livery texture cleanly without reallocating geometry.
 */
export function setTrainLivery(train: THREE.Group, liveryIdx: number, res: SharedAssetResources): void {
  const carBody = train.children[0] as THREE.Mesh | undefined;
  if (!carBody || !Array.isArray(carBody.material)) return;
  const idx = liveryIdx % TRAIN_LIVERIES.length;
  const mats = carBody.material as THREE.MeshStandardMaterial[];
  if (mats[0].map !== res.trainSideTextures[idx]) {
    mats[0].map = res.trainSideTextures[idx];
    mats[1].map = res.trainSideTextures[idx];
    mats[4].map = res.trainFrontTextures[idx];
    mats[5].map = res.trainFrontTextures[idx];
    mats[0].needsUpdate = true;
    mats[4].needsUpdate = true;
  }
}

/**
 * Builds a realistic overhead railway gantry sign with unmistakable glowing
 * downward arrows ("DUCK"), steel support pillars, corner braces, and warning beacons.
 */
export function createRealisticDuckSign(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();

  // Steel base plates bolted to the ground
  const baseGeo = new THREE.BoxGeometry(0.42, 0.12, 0.42);
  for (const sx of [-1.18, 1.18]) {
    const base = new THREE.Mesh(baseGeo, res.darkSteelMat);
    base.position.set(sx, 0.06, 0);
    g.add(base);

    // Cylindrical steel gantry stanchion pillar
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 3.25, 12), res.steelMat);
    pillar.position.set(sx, 1.66, 0);
    g.add(pillar);

    // Diagonal steel gusset support brace near top
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.07), res.darkSteelMat);
    brace.position.set(sx + (sx > 0 ? -0.18 : 0.18), 1.32, 0);
    brace.rotation.z = sx > 0 ? 0.65 : -0.65;
    g.add(brace);

    // Top warning beacon dome
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.1, 10), res.darkSteelMat);
    beaconBase.position.set(sx, 3.3, 0);
    const beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), res.pinkGlowMat);
    beaconLight.position.set(sx, 3.39, 0);
    g.add(beaconBase, beaconLight);
  }

  // Heavy outer steel gantry frame surrounding the sign board (leaves clear tunnel y < 1.44m!)
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.14, 0.36), res.darkSteelMat);
  frameTop.position.set(0, 3.04, 0);
  const frameBottom = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.14, 0.36), res.darkSteelMat);
  frameBottom.position.set(0, 1.48, 0);
  g.add(frameTop, frameBottom);

  // Main overhead sign board with crisp downward arrows + "DUCK" CanvasTexture on front & back
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: res.duckSignTex,
    emissive: 0x0e7490,
    emissiveMap: res.duckSignTex,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.2,
  });
  const signMats = [
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    signFaceMat,
    signFaceMat,
  ];
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.42, 0.26), signMats);
  board.position.set(0, 2.26, 0);
  g.add(board);

  // Glowing cyan clearance LED tube along the bottom beam so player sees exact duck clearance height
  const clearanceBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.38, 10), res.cyanGlowMat);
  clearanceBar.rotation.z = Math.PI / 2;
  clearanceBar.position.set(0, 1.4, 0.15);
  g.add(clearanceBar);

  return g;
}

/**
 * Builds a realistic A-frame railway/construction jump barrier with diagonal hazard stripes,
 * bold upward JUMP arrows, weighted feet, and dual glowing amber hazard strobe lamps.
 */
export function createRealisticJumpBarrier(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();

  for (const sx of [-1.02, 1.02]) {
    // Weighted rubber base foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.72), res.rubberMat);
    foot.position.set(sx, 0.06, 0);
    g.add(foot);

    // Angled A-frame steel legs (front & back struts)
    const legGeo = new THREE.CylinderGeometry(0.045, 0.05, 1.06, 10);
    const frontLeg = new THREE.Mesh(legGeo, res.steelMat);
    frontLeg.position.set(sx, 0.56, 0.16);
    frontLeg.rotation.x = -0.26;
    const backLeg = new THREE.Mesh(legGeo, res.steelMat);
    backLeg.position.set(sx, 0.56, -0.16);
    backLeg.rotation.x = 0.26;
    g.add(frontLeg, backLeg);

    // Top hazard strobe warning lamp
    const lampCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.09, 10), res.darkSteelMat);
    lampCollar.position.set(sx, 1.14, 0);
    const lampDome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), res.amberGlowMat);
    lampDome.position.set(sx, 1.24, 0);
    g.add(lampCollar, lampDome);
  }

  // Lower steel brace bar
  const lowerBrace = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.12), res.darkSteelMat);
  lowerBrace.position.set(0, 0.28, 0);
  g.add(lowerBrace);

  // Main high-contrast hazard plank with bold upward arrows & "JUMP" text
  const plankFaceMat = new THREE.MeshStandardMaterial({
    map: res.jumpBarrierTex,
    emissive: 0x92400e,
    emissiveMap: res.jumpBarrierTex,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.15,
  });
  const plankMats = [
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    res.darkSteelMat,
    plankFaceMat,
    plankFaceMat,
  ];
  const plank = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.68, 0.18), plankMats);
  plank.position.set(0, 0.78, 0);
  g.add(plank);

  // Bright top reflective lip so jump height is crystal clear
  const topLip = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.06, 0.22), res.amberGlowMat);
  topLip.position.set(0, 1.14, 0);
  g.add(topLip);

  return g;
}

/**
 * Builds a gleaming beveled gold coin with embossed lightning-bolt faces.
 */
export function createRealisticCoin(res: SharedAssetResources): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.44, 0.44, 0.13, 24);
  geo.rotateX(Math.PI / 2);

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.85,
    roughness: 0.2,
    emissive: 0x92400e,
    emissiveIntensity: 0.3,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: res.coinFaceTex,
    metalness: 0.72,
    roughness: 0.22,
    emissive: 0xca8a04,
    emissiveMap: res.coinFaceTex,
    emissiveIntensity: 0.38,
  });

  return new THREE.Mesh(geo, [rimMat, faceMat, faceMat]);
}

/**
 * Builds a sloped industrial steel boarding ramp flush with a train roof.
 * Front entry lip is at +halfLen (y=0), rising smoothly to -halfLen (y=TRAIN_ROOF_Y).
 */
export function createRealisticRamp(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const len = GAME_CONSTANTS.RAMP_LENGTH;
  const h = GAME_CONSTANTS.TRAIN_ROOF_Y;
  const w = 2.22;
  const slopeLen = Math.hypot(len, h);
  const angle = Math.atan2(h, len);

  // Sloped steel ramp deck with bright upward chevrons
  const deckMat = new THREE.MeshStandardMaterial({
    map: res.rampDeckTex,
    roughness: 0.45,
    metalness: 0.35,
  });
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

  // Raised steel side rails along both sloped edges
  const railGeo = new THREE.BoxGeometry(0.12, 0.32, slopeLen);
  for (const sx of [-w * 0.5 + 0.04, w * 0.5 - 0.04]) {
    const rail = new THREE.Mesh(railGeo, res.steelMat);
    rail.position.set(sx, h * 0.5 + 0.14, 0);
    rail.rotation.x = angle;
    g.add(rail);
  }

  // Structural steel side-skirt truss frames & rear vertical support pillars
  const backPostGeo = new THREE.BoxGeometry(0.16, h, 0.18);
  const midPostGeo = new THREE.BoxGeometry(0.14, h * 0.52, 0.16);
  for (const sx of [-w * 0.46, w * 0.46]) {
    const backPost = new THREE.Mesh(backPostGeo, res.darkSteelMat);
    backPost.position.set(sx, h * 0.5, -len * 0.46);
    const midPost = new THREE.Mesh(midPostGeo, res.darkSteelMat);
    midPost.position.set(sx, h * 0.26, 0);
    g.add(backPost, midPost);
  }

  // Rear crossbar connecting the support legs
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.18, 0.16), res.darkSteelMat);
  crossBar.position.set(0, h * 0.55, -len * 0.46);
  g.add(crossBar);

  return g;
}

