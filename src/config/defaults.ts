export type Difficulty = 'chill' | 'normal' | 'intense';
export type ThemeMode = 'night' | 'day';
export type SmartViewMode = 'dual_screen' | 'clean_mirror';
export type SkinId = 'cyber_cyan' | 'solar_blaze' | 'midnight_stealth' | 'mint_pulse' | 'gold_champion';
export type DeathEffectId = 'classic_sparks' | 'neon_confetti' | 'electric_shock' | 'gold_burst';
export type BuildingSkinId = 'neon_arcade' | 'sakura_pagoda' | 'cyber_billboard' | 'golden_tower';

export interface TuningConfig {
  laneThreshold: number;
  laneHysteresis: number;
  jumpThreshold: number;
  jumpCooldownMs: number;
  duckThreshold: number;
  smoothingAlpha: number;
  mirrorCamera: boolean;
  showCameraPip: boolean;
  showSkeleton: boolean;
  soundEnabled: boolean;
  autoHideControlsOnMirror: boolean;
  show3dOnTabletWhileCasting: boolean;
  smartViewMode: SmartViewMode;
  practiceMode: boolean;
  difficulty: Difficulty;
  theme: ThemeMode;
}

export interface SkinDefinition {
  id: SkinId;
  name: string;
  price: number;
  previewHex: string;
  jacket: number;
  jacketTrim: number;
  stripe: number;
  joggers: number;
  cap: number;
  shoeUpper: number;
  pack: number;
  packAccent: number;
}

export interface DeathEffectDefinition {
  id: DeathEffectId;
  name: string;
  price: number;
  previewHex: string;
  colors: number[];
}

export interface BuildingSkinDefinition {
  id: BuildingSkinId;
  name: string;
  description: string;
  price: number;
  previewFrom: string;
  previewTo: string;
}

export const BUILDING_SKINS: BuildingSkinDefinition[] = [
  {
    id: 'neon_arcade',
    name: 'Neon Arcade Tower',
    description: 'Retro glowing arcade marquee & neon trim',
    price: 2000,
    previewFrom: '#ec4899',
    previewTo: '#38bdf8',
  },
  {
    id: 'sakura_pagoda',
    name: 'Sakura Pagoda',
    description: 'Tiered crimson pagoda roofs & warm lanterns',
    price: 2500,
    previewFrom: '#dc2626',
    previewTo: '#fbcfe8',
  },
  {
    id: 'cyber_billboard',
    name: 'Cyber Billboard HQ',
    description: 'Glass mega-tower with giant glowing billboard',
    price: 3000,
    previewFrom: '#06b6d4',
    previewTo: '#6366f1',
  },
  {
    id: 'golden_tower',
    name: 'Golden Skyscraper',
    description: 'Art-deco gold & marble spire landmark',
    price: 4000,
    previewFrom: '#facc15',
    previewTo: '#b45309',
  },
];

export const SKINS: SkinDefinition[] = [
  {
    id: 'cyber_cyan',
    name: 'Cyber Cyan',
    price: 0,
    previewHex: '#0891b2',
    jacket: 0x0891b2,
    jacketTrim: 0x0f172a,
    stripe: 0x38bdf8,
    joggers: 0x1e293b,
    cap: 0xe11d48,
    shoeUpper: 0xf43f5e,
    pack: 0x334155,
    packAccent: 0xf97316,
  },
  {
    id: 'solar_blaze',
    name: 'Solar Blaze',
    price: 150,
    previewHex: '#f97316',
    jacket: 0xea580c,
    jacketTrim: 0x1c1917,
    stripe: 0xfde047,
    joggers: 0x292524,
    cap: 0x18181b,
    shoeUpper: 0xf59e0b,
    pack: 0x1c1917,
    packAccent: 0xfacc15,
  },
  {
    id: 'midnight_stealth',
    name: 'Midnight Stealth',
    price: 300,
    previewHex: '#7c3aed',
    jacket: 0x1e1b4b,
    jacketTrim: 0x09090b,
    stripe: 0xc084fc,
    joggers: 0x09090b,
    cap: 0x6d28d9,
    shoeUpper: 0xa855f7,
    pack: 0x18181b,
    packAccent: 0xe879f9,
  },
  {
    id: 'mint_pulse',
    name: 'Mint Pulse',
    price: 450,
    previewHex: '#10b981',
    jacket: 0xf1f5f9,
    jacketTrim: 0x0f766e,
    stripe: 0x34d399,
    joggers: 0x1e293b,
    cap: 0x059669,
    shoeUpper: 0x10b981,
    pack: 0x0f172a,
    packAccent: 0x2dd4bf,
  },
  {
    id: 'gold_champion',
    name: 'Gold Champion',
    price: 750,
    previewHex: '#eab308',
    jacket: 0xd97706,
    jacketTrim: 0x172554,
    stripe: 0xfef08a,
    joggers: 0x172554,
    cap: 0xfacc15,
    shoeUpper: 0xfbbf24,
    pack: 0x1e3a8a,
    packAccent: 0xfef08a,
  },
];

export const DEATH_EFFECTS: DeathEffectDefinition[] = [
  {
    id: 'classic_sparks',
    name: 'Crimson Sparks',
    price: 0,
    previewHex: '#fb7185',
    colors: [0xf43f5e, 0xfb923c, 0xfef08a],
  },
  {
    id: 'neon_confetti',
    name: 'Neon Confetti',
    price: 200,
    previewHex: '#f472b6',
    colors: [0x22d3ee, 0xf472b6, 0xfacc15, 0x34d399],
  },
  {
    id: 'electric_shock',
    name: 'Electric Surge',
    price: 350,
    previewHex: '#38bdf8',
    colors: [0x38bdf8, 0xe0f2fe, 0x818cf8],
  },
  {
    id: 'gold_burst',
    name: 'Gold Jackpot',
    price: 500,
    previewHex: '#facc15',
    colors: [0xfacc15, 0xfef08a, 0xf59e0b, 0xffffff],
  },
];

export interface ShopProfile {
  totalCoins: number;
  ownedSkins: SkinId[];
  ownedEffects: DeathEffectId[];
  ownedBuildings: BuildingSkinId[];
  equippedSkin: SkinId;
  equippedEffect: DeathEffectId;
}

export const DEFAULT_SHOP_PROFILE: ShopProfile = {
  totalCoins: 0,
  ownedSkins: ['cyber_cyan'],
  ownedEffects: ['classic_sparks'],
  ownedBuildings: [],
  equippedSkin: 'cyber_cyan',
  equippedEffect: 'classic_sparks',
};

export const DEFAULT_TUNING: TuningConfig = {
  laneThreshold: 0.25,
  laneHysteresis: 0.05,
  jumpThreshold: 0.14,
  jumpCooldownMs: 460,
  duckThreshold: 0.18,
  smoothingAlpha: 0.56,
  mirrorCamera: true,
  showCameraPip: true,
  showSkeleton: true,
  soundEnabled: true,
  autoHideControlsOnMirror: true,
  show3dOnTabletWhileCasting: false,
  smartViewMode: 'dual_screen',
  practiceMode: false,
  difficulty: 'normal',
  theme: 'night',
};

export const GAME_CONSTANTS = {
  LANE_WIDTH: 2.8,
  PLAYER_Z: 0,
  TRAIN_ROOF_Y: 3.38,
  TUNNEL_ROOF_Y: 5.05,
  TUNNEL_LENGTH: 44,
  RAMP_LENGTH: 6.4,
  GRAVITY: 38,
  // Peak jump = 12.6^2 / (2*38) = 2.09m: clears barriers & hops train->tunnel (3.38+2.09=5.47 > 5.05),
  // while making it impossible to jump onto a 3.38m train directly from ground level!
  JUMP_VELOCITY: 12.6,
  DUCK_DURATION_MS: 650,
  INVULN_DURATION_MS: 1600,
  MAX_HEARTS: 3,
  TRACK_LENGTH: 150,
  SPAWN_Z: -115,
  DESPAWN_Z: 16,
  CALIBRATION_DURATION_MS: 2000,
  OUT_OF_FRAME_PAUSE_MS: 1100,
} as const;

export const DIFFICULTY_PRESETS: Record<
  Difficulty,
  { startSpeed: number; maxSpeed: number; rampPerSec: number; minWaveGap: number }
> = {
  chill: { startSpeed: 15, maxSpeed: 28, rampPerSec: 0.14, minWaveGap: 26 },
  normal: { startSpeed: 19, maxSpeed: 36, rampPerSec: 0.20, minWaveGap: 22 },
  intense: { startSpeed: 24, maxSpeed: 44, rampPerSec: 0.28, minWaveGap: 18 },
};

const TUNING_KEY = 'cardio_surf_tuning_v2';
const BEST_SCORE_KEY = 'cardio_surf_best_score_v1';
const SHOP_PROFILE_KEY = 'cardio_surf_shop_v1';

export function loadTuning(): TuningConfig {
  try {
    const raw = localStorage.getItem(TUNING_KEY) ?? localStorage.getItem('cardio_surf_tuning_v1');
    if (!raw) return { ...DEFAULT_TUNING };
    const parsed = JSON.parse(raw) as Partial<TuningConfig>;
    return { ...DEFAULT_TUNING, ...parsed };
  } catch {
    return { ...DEFAULT_TUNING };
  }
}

export function saveTuning(config: TuningConfig): void {
  try {
    localStorage.setItem(TUNING_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBestScore(): number {
  try {
    const val = Number(localStorage.getItem(BEST_SCORE_KEY) ?? '0');
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore
  }
}

export function loadShopProfile(): ShopProfile {
  try {
    const raw = localStorage.getItem(SHOP_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_SHOP_PROFILE };
    const parsed = JSON.parse(raw) as Partial<ShopProfile>;
    const ownedSkins =
      Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0
        ? parsed.ownedSkins
        : ['cyber_cyan'];
    const ownedEffects =
      Array.isArray(parsed.ownedEffects) && parsed.ownedEffects.length > 0
        ? parsed.ownedEffects
        : ['classic_sparks'];
    const ownedBuildings = Array.isArray(parsed.ownedBuildings) ? parsed.ownedBuildings : [];
    return {
      totalCoins: Math.max(0, Math.floor(Number(parsed.totalCoins ?? 0)) || 0),
      ownedSkins: ownedSkins as SkinId[],
      ownedEffects: ownedEffects as DeathEffectId[],
      ownedBuildings: ownedBuildings as BuildingSkinId[],
      equippedSkin: (parsed.equippedSkin as SkinId) || 'cyber_cyan',
      equippedEffect: (parsed.equippedEffect as DeathEffectId) || 'classic_sparks',
    };
  } catch {
    return { ...DEFAULT_SHOP_PROFILE };
  }
}

export function saveShopProfile(profile: ShopProfile): void {
  try {
    localStorage.setItem(SHOP_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore
  }
}

export function getSkinById(id: SkinId): SkinDefinition {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function getEffectById(id: DeathEffectId): DeathEffectDefinition {
  return DEATH_EFFECTS.find((e) => e.id === id) ?? DEATH_EFFECTS[0];
}
