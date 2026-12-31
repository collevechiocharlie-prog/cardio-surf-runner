import { CastBridge, isTvDisplayMode } from '../bridge/castBridge';
import {
  GAME_CONSTANTS,
  loadShopProfile,
  loadTuning,
  saveTuning,
  type Difficulty,
  type ShopProfile,
  type TuningConfig,
} from '../config/defaults';
import { SoundEngine } from '../game/audio';
import { GameEngine } from '../game/gameEngine';
import { Renderer3D } from '../game/renderer3d';
import type { CastStatus, FrameSnapshot, PoseTelemetry } from '../game/types';
import { CameraManager } from '../tracking/camera';
import { GestureEngine } from '../tracking/gestureEngine';
import { PoseTracker } from '../tracking/poseTracker';
import { ShopModal } from './shopModal';
import { TuningDrawer } from './tuningDrawer';

const SKELETON_EDGES: Array<[number, number]> = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
];

export function bootstrapApp(): void {
  if (isTvDisplayMode()) {
    bootstrapTvReceiver();
  } else {
    bootstrapTabletController();
  }
}

/**
 * Clean TV Presentation receiver (?mode=tv).
 * Renders ONLY the 3D game world + clean minimal score/hearts HUD.
 * Zero controls, settings buttons, shop modals, tuning drawers, or camera overlays exist here.
 */
function bootstrapTvReceiver(): void {
  document.body.classList.add('tv-mode');
  const host = document.getElementById('game-canvas-host')!;
  const renderer = new Renderer3D(host, { tvOptimized: true });

  let latestSnapshot: FrameSnapshot | null = null;
  let dirty = false;
  let lastRenderedPhase = '';
  let lastAppliedTheme = '';

  const ingestSnapshot = (snap: FrameSnapshot): void => {
    latestSnapshot = snap;
    dirty = true;
  };

  // Receive frames via Android WebView.postWebMessage (zero JS script compilation overhead)
  window.addEventListener('message', (ev: MessageEvent) => {
    if (typeof ev.data === 'string' && ev.data.startsWith('{')) {
      try {
        ingestSnapshot(JSON.parse(ev.data) as FrameSnapshot);
      } catch {
        // Ignore malformed messages
      }
    }
  });

  // Fallback hook for evaluateJavascript / browser testing
  window.__onTvFrame = (snap: FrameSnapshot) => {
    ingestSnapshot(snap);
  };

  const params = new URLSearchParams(window.location.search);
  const showcaseMode = params.get('showcase');
  if (showcaseMode) {
    const isDay = showcaseMode === 'day' || showcaseMode === 'ramp' || showcaseMode === 'tunnel';
    const isRamp = showcaseMode === 'ramp' || showcaseMode === 'day' || showcaseMode === 'tunnel';
    ingestSnapshot({
      phase: 'playing',
      theme: isDay ? 'day' : 'night',
      skinId: isDay ? 'solar_blaze' : 'cyber_cyan',
      deathEffectId: 'neon_confetti',
      ownedBuildings: ['neon_arcade', 'sakura_pagoda', 'cyber_billboard', 'golden_tower'],
      runSeed: 7,
      hitEventSeq: 0,
      timeSec: 1.4,
      speed: 20,
      distance: 15,
      tunnelZ: showcaseMode === 'tunnel' ? -38 : null,
      score: 1840,
      coinsCollected: 24,
      totalCoins: 360,
      bestScore: 2500,
      hearts: 3,
      maxHearts: 3,
      practiceMode: false,
      combo: 5,
      hitFlash: 0,
      coinFlash: 0,
      camShake: 0,
      calProgress: 1,
      countdownValue: 0,
      player: {
        x: 0,
        y: 0,
        targetLane: 0,
        isJumping: false,
        isDucking: showcaseMode === 'duck',
        onTrain: false,
        onTunnel: false,
        invuln: false,
        runCycle: 1.1,
        laneTilt: 0,
      },
      obstacles: isRamp
        ? [
            { id: 1, k: 3, l: 0, z: -7.5, len: GAME_CONSTANTS.RAMP_LENGTH, c: 0 },
            { id: 2, k: 2, l: 0, z: -16.45, len: 11.5, c: 0 },
            { id: 3, k: 2, l: -1, z: -14.5, len: 11.5, c: 1 },
            { id: 4, k: 0, l: 1, z: -8.5, len: 1.4, c: 0 },
            { id: 5, k: 1, l: 1, z: -22, len: 1.4, c: 0 },
          ]
        : [
            { id: 1, k: 2, l: -1, z: -13.5, len: 11.5, c: 0 },
            { id: 2, k: 1, l: 0, z: -7.5, len: 1.4, c: 0 },
            { id: 3, k: 0, l: 1, z: -7.5, len: 1.4, c: 0 },
            { id: 4, k: 2, l: 1, z: -26, len: 11.5, c: 1 },
          ],
      coins: isRamp
        ? [
            { id: 10, l: 0, z: -5.5, y: 1.7 },
            { id: 11, l: 0, z: -7.5, y: 2.6 },
            { id: 12, l: 0, z: -9.5, y: 3.7 },
            { id: 13, l: 0, z: -12.5, y: GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95 },
            { id: 14, l: 0, z: -15.0, y: GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95 },
          ]
        : [
            { id: 10, l: 0, z: -3.2, y: 1.0 },
            { id: 11, l: 0, z: -5.2, y: 1.0 },
            { id: 12, l: 1, z: -7.5, y: 2.3 },
          ],
    });
  }

  // Strictly pace WebGL rendering inside requestAnimationFrame so Chromium's
  // Presentation display compositor hits smooth 60 FPS vsync without stalls!
  const tvLoop = (): void => {
    if (dirty && latestSnapshot) {
      dirty = false;
      const snap = latestSnapshot;
      if (snap.theme !== lastAppliedTheme) {
        lastAppliedTheme = snap.theme;
        document.body.classList.toggle('day-theme', snap.theme === 'day');
      }
      renderer.applySnapshot(snap);
      updateSharedHudAndOverlays(snap, lastRenderedPhase);
      lastRenderedPhase = snap.phase;
    }
    requestAnimationFrame(tvLoop);
  };
  requestAnimationFrame(tvLoop);
}

/**
 * Primary Tablet Controller (Samsung Galaxy Tab S10+ Landscape).
 * Runs low-latency front-camera MediaPipe tracking, authoritative 60 FPS game loop,
 * Shop, Settings/Tuning UI, and streams clean frames to TV Presentation when casting.
 */
function bootstrapTabletController(): void {
  let tuning: TuningConfig = loadTuning();
  let shopProfile: ShopProfile = loadShopProfile();
  const audio = new SoundEngine();
  const castBridge = new CastBridge();
  const cameraManager = new CameraManager();
  const poseTracker = new PoseTracker();
  const gestureEngine = new GestureEngine(tuning);

  let cameraControlActive = false;
  let lastRenderedPhase = '';
  let mirrorRevealUntilMs = 0;

  const host = document.getElementById('game-canvas-host')!;
  const renderer = new Renderer3D(host);

  const syncCoinBankBadges = (total: number): void => {
    const t1 = document.getElementById('toolbar-bank-coins');
    const t2 = document.getElementById('title-bank-coins');
    if (t1) t1.textContent = `● ${total.toLocaleString()}`;
    if (t2) t2.textContent = total.toLocaleString();
  };

  let shopModal: ShopModal | null = null;

  const engine = new GameEngine(tuning, audio, {
    onPhaseChange: () => {
      syncTabletChrome(castBridge.getStatus());
    },
    onCoinsBanked: (_added, newTotal) => {
      shopProfile = engine.getShopProfile();
      syncCoinBankBadges(newTotal);
      shopModal?.sync(shopProfile);
    },
  });

  const videoEl = document.getElementById('camera-video') as HTMLVideoElement;
  const skelCanvas = document.getElementById('skeleton-canvas') as HTMLCanvasElement;
  const skelCtx = skelCanvas.getContext('2d')!;
  const posePill = document.getElementById('pose-status-pill')!;
  const cameraPip = document.getElementById('camera-pip')!;
  const errorMsg = document.getElementById('camera-error-msg')!;

  const syncPracticeCheckbox = (): void => {
    const chk = document.getElementById('chk-practice-title') as HTMLInputElement | null;
    if (chk) chk.checked = tuning.practiceMode;
  };

  const applyTuning = (next: TuningConfig): void => {
    tuning = next;
    engine.updateTuning(tuning);
    gestureEngine.updateTuning(tuning);
    videoEl.classList.toggle('mirrored', tuning.mirrorCamera);
    document.body.classList.toggle('day-theme', tuning.theme === 'day');
    castBridge.setPreferPresentation(tuning.smartViewMode === 'dual_screen');
    syncPracticeCheckbox();
    syncTabletChrome(castBridge.getStatus());
  };

  const tuningDrawer = new TuningDrawer(tuning, applyTuning);
  shopModal = new ShopModal(shopProfile, (nextProfile) => {
    shopProfile = nextProfile;
    engine.updateShopProfile(shopProfile);
    syncCoinBankBadges(shopProfile.totalCoins);
  });

  castBridge.setPreferPresentation(tuning.smartViewMode === 'dual_screen');
  videoEl.classList.toggle('mirrored', tuning.mirrorCamera);
  document.body.classList.toggle('day-theme', tuning.theme === 'day');
  syncPracticeCheckbox();
  syncCoinBankBadges(shopProfile.totalCoins);

  // Difficulty buttons on Title screen
  const diffBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.diff-btn'));
  const syncDifficultyButtons = (): void => {
    for (const btn of diffBtns) {
      btn.classList.toggle('active', btn.dataset.diff === tuning.difficulty);
    }
  };
  syncDifficultyButtons();
  for (const btn of diffBtns) {
    btn.addEventListener('click', () => {
      tuning.difficulty = (btn.dataset.diff as Difficulty) || 'normal';
      saveTuning(tuning);
      engine.updateTuning(tuning);
      syncDifficultyButtons();
    });
  }

  document.getElementById('chk-practice-title')?.addEventListener('change', (e) => {
    tuning.practiceMode = (e.target as HTMLInputElement).checked;
    saveTuning(tuning);
    tuningDrawer.sync(tuning);
    engine.updateTuning(tuning);
  });

  // Shop open buttons
  const openShop = (): void => {
    if (engine.getPhase() === 'playing') engine.pause('paused');
    engine.bankRunCoins();
    shopProfile = engine.getShopProfile();
    shopModal?.sync(shopProfile);
    shopModal?.open();
  };
  document.getElementById('btn-shop-bar')?.addEventListener('click', openShop);
  document.getElementById('btn-open-shop-title')?.addEventListener('click', openShop);
  document.getElementById('btn-open-shop-go')?.addEventListener('click', openShop);

  // Start Camera Run
  const startCameraRun = async (recalibrateOnly = false): Promise<void> => {
    audio.unlock();
    errorMsg.classList.add('hidden');
    const btn = document.getElementById('btn-start-camera') as HTMLButtonElement;
    if (!recalibrateOnly) {
      btn.disabled = true;
      btn.textContent = 'Starting Camera & AI…';
    }

    try {
      if (!cameraManager.isActive()) {
        await cameraManager.start(videoEl);
      }
      await poseTracker.init(castBridge.getMode() === 'presentation');
      cameraControlActive = true;
      gestureEngine.startCalibration(performance.now());
      engine.startCalibration();
      syncTabletChrome(castBridge.getStatus());
    } catch (err) {
      cameraControlActive = false;
      const msg = err instanceof Error ? err.message : 'Unable to start camera tracking.';
      errorMsg.textContent = `Camera error: ${msg}. You can still play using Touch / Keyboard.`;
      errorMsg.classList.remove('hidden');
    } finally {
      if (!recalibrateOnly) {
        btn.disabled = false;
        btn.textContent = 'Start Camera Run';
      }
    }
  };

  document.getElementById('btn-start-camera')?.addEventListener('click', () => {
    void startCameraRun(false);
  });

  document.getElementById('btn-start-touch')?.addEventListener('click', () => {
    audio.unlock();
    cameraControlActive = false;
    engine.startCountdown();
    syncTabletChrome(castBridge.getStatus());
  });

  document.getElementById('btn-cal-cancel')?.addEventListener('click', () => engine.returnToTitle());
  document.getElementById('btn-pause')?.addEventListener('click', () => {
    if (engine.getPhase() === 'playing') engine.pause('paused');
    else if (engine.getPhase() === 'paused') engine.resume();
  });
  document.getElementById('btn-recalibrate')?.addEventListener('click', () => void startCameraRun(true));
  document.getElementById('btn-tuning')?.addEventListener('click', () => {
    if (engine.getPhase() === 'playing') engine.pause('paused');
    tuningDrawer.open();
  });

  document.getElementById('btn-resume')?.addEventListener('click', () => engine.resume());
  document.getElementById('btn-pause-recal')?.addEventListener('click', () => void startCameraRun(true));
  document.getElementById('btn-pause-quit')?.addEventListener('click', () => engine.returnToTitle());

  document.getElementById('btn-oof-resume')?.addEventListener('click', () => engine.resume());
  document.getElementById('btn-oof-recal')?.addEventListener('click', () => void startCameraRun(true));

  document.getElementById('btn-restart')?.addEventListener('click', () => {
    audio.unlock();
    if (cameraControlActive && !gestureEngine.isCalibrated()) {
      void startCameraRun(true);
    } else {
      engine.startCountdown();
    }
  });
  document.getElementById('btn-go-recal')?.addEventListener('click', () => void startCameraRun(true));
  document.getElementById('btn-go-title')?.addEventListener('click', () => engine.returnToTitle());

  // Keyboard fallback controls
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      engine.shiftLane(-1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      engine.shiftLane(1);
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
      e.preventDefault();
      engine.triggerJump();
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      engine.triggerTimedDuck();
    } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (shopModal?.isOpen()) {
        shopModal.close();
      } else if (engine.getPhase() === 'playing') {
        engine.pause('paused');
      } else if (engine.getPhase() === 'paused') {
        engine.resume();
      }
    }
  });

  // Touch swipe controls + tap to reveal controls in mirror-only Smart View
  let touchStartX = 0;
  let touchStartY = 0;
  window.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;

      if (castBridge.getMode() === 'mirror') {
        mirrorRevealUntilMs = performance.now() + 4500;
        syncTabletChrome(castBridge.getStatus());
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchend',
    (e) => {
      if (e.changedTouches.length !== 1) return;
      if ((e.target as HTMLElement)?.closest('button, input, aside, #shop-modal')) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (Math.max(absX, absY) < 36) return;

      if (absX > absY) {
        engine.shiftLane(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        engine.triggerJump();
      } else {
        engine.triggerTimedDuck();
      }
    },
    { passive: true }
  );

  const syncTabletChrome = (castStatus: CastStatus): void => {
    const phase = engine.getPhase();
    const isActiveRun = phase === 'playing' || phase === 'countdown';
    const isPresentation = castStatus.mode === 'presentation';
    const isMirror = castStatus.mode === 'mirror';

    const castBadge = document.getElementById('cast-badge')!;
    const castBadgeText = document.getElementById('cast-badge-text')!;
    if (isPresentation) {
      castBadge.classList.remove('hidden');
      castBadgeText.textContent = `TV Clean Output (${castStatus.displayName || 'Smart View'})`;
    } else if (isMirror) {
      castBadge.classList.remove('hidden');
      castBadgeText.textContent = 'Smart View Mirror (Auto-Clean Active)';
    } else {
      castBadge.classList.add('hidden');
    }

    const showInRunBtns = phase === 'playing' || phase === 'paused' || phase === 'out_of_frame';
    document.getElementById('btn-pause')?.classList.toggle('hidden', !showInRunBtns);
    document
      .getElementById('btn-recalibrate')
      ?.classList.toggle('hidden', !cameraControlActive || phase === 'title');
    document.getElementById('btn-shop-bar')?.classList.toggle('hidden', isActiveRun || phase === 'calibrating');

    const showPip = cameraControlActive && (tuning.showCameraPip || isPresentation || phase === 'calibrating');
    cameraPip.classList.toggle('hidden', !showPip);

    const useDeck = isPresentation && !tuning.show3dOnTabletWhileCasting && phase !== 'title';
    document.getElementById('casting-deck')?.classList.toggle('hidden', !useDeck);
    document.body.classList.toggle('casting-deck-active', useDeck);
    renderer.setPaused(useDeck);

    const hideForMirror =
      isMirror &&
      tuning.autoHideControlsOnMirror &&
      (isActiveRun || phase === 'calibrating') &&
      !tuningDrawer.isOpen() &&
      !(shopModal?.isOpen() ?? false) &&
      performance.now() > mirrorRevealUntilMs;
    document.body.classList.toggle('mirror-clean-active', hideForMirror);
  };

  castBridge.onChange((status) => {
    void poseTracker.setPreferCpu(status.mode === 'presentation');
    syncTabletChrome(status);
  });

  // Main 60 FPS Loop
  let lastFrameMs = performance.now();
  const loop = (nowMs: number): void => {
    const dtSec = Math.max(0.001, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;

    if (cameraControlActive && cameraManager.isActive()) {
      const allPoses = poseTracker.detectAll(videoEl, nowMs);
      if (allPoses !== undefined) {
        const res = gestureEngine.processPoses(allPoses, nowMs);
        handlePoseEvents(res.telemetry, res.calProgress, res.lane, res.jumpTriggered, res.isDucking, nowMs);
        drawSkeletonOverlay(res.telemetry);
      }
    }

    engine.step(dtSec);
    const snap = engine.getSnapshot();

    renderer.applySnapshot(snap);
    castBridge.pushTvFrame(snap);

    updateSharedHudAndOverlays(snap, lastRenderedPhase);
    updateCastingDeckStats(snap);
    lastRenderedPhase = snap.phase;

    if (castBridge.getMode() === 'mirror' && mirrorRevealUntilMs > 0 && nowMs > mirrorRevealUntilMs) {
      mirrorRevealUntilMs = 0;
      syncTabletChrome(castBridge.getStatus());
    }

    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  function handlePoseEvents(
    telemetry: PoseTelemetry,
    calProgress: number,
    lane: -1 | 0 | 1,
    jumpTriggered: boolean,
    isDucking: boolean,
    nowMs: number
  ): void {
    const phase = engine.getPhase();

    if (phase === 'calibrating') {
      engine.setCalibrationProgress(calProgress);
      const inst = document.getElementById('cal-instruction');
      if (inst) {
        inst.textContent = telemetry.inFrame
          ? 'Hold still! Locking your center stance…'
          : 'Step back so both shoulders are clearly visible.';
      }
      if (telemetry.calibrated) {
        audio.playCalibrated();
        engine.startCountdown();
      }
      return;
    }

    if (phase === 'playing') {
      if (!telemetry.inFrame) {
        if (gestureEngine.getMsSinceLastSeen(nowMs) >= GAME_CONSTANTS.OUT_OF_FRAME_PAUSE_MS) {
          engine.pause('out_of_frame');
        }
        return;
      }
      engine.setTargetLane(lane);
      if (jumpTriggered) engine.triggerJump();
      engine.setPoseDuck(isDucking);
    } else if (phase === 'countdown' && telemetry.inFrame) {
      engine.setTargetLane(lane);
    } else if (phase === 'out_of_frame' && telemetry.inFrame) {
      engine.resume();
    }
  }

  function drawSkeletonOverlay(telemetry: PoseTelemetry): void {
    const w = skelCanvas.clientWidth || 240;
    const h = skelCanvas.clientHeight || 180;
    if (skelCanvas.width !== w || skelCanvas.height !== h) {
      skelCanvas.width = w;
      skelCanvas.height = h;
    }
    skelCtx.clearRect(0, 0, w, h);

    posePill.className = 'pose-pill';
    let label = 'NO POSE';
    if (!telemetry.inFrame) {
      posePill.classList.add('warn');
      label = 'OUT OF FRAME';
    } else if (!telemetry.calibrated) {
      label = 'CALIBRATING';
    } else if (telemetry.isJumping) {
      posePill.classList.add('jump');
      label = 'JUMP ▲';
    } else if (telemetry.isDucking) {
      posePill.classList.add('duck');
      label = 'DUCK ▼';
    } else {
      label = telemetry.lane === -1 ? '◀ LEFT' : telemetry.lane === 1 ? 'RIGHT ▶' : '● CENTER';
    }
    posePill.textContent = label;
    const deckPose = document.getElementById('deck-pose');
    if (deckPose) deckPose.textContent = label;

    if (!tuning.showSkeleton) return;

    const baseline = gestureEngine.getBaseline();
    if (baseline) {
      const dxPx = tuning.laneThreshold * baseline.torsoScale * w;
      const cxPx = baseline.centerX * w;
      const syPx = baseline.shoulderY * h;
      const jumpY = (baseline.shoulderY - tuning.jumpThreshold * baseline.torsoScale) * h;
      const duckY = (baseline.shoulderY + tuning.duckThreshold * baseline.torsoScale) * h;

      skelCtx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
      skelCtx.lineWidth = 1.5;
      skelCtx.setLineDash([4, 4]);
      skelCtx.beginPath();
      skelCtx.moveTo(cxPx - dxPx, 0);
      skelCtx.lineTo(cxPx - dxPx, h);
      skelCtx.moveTo(cxPx + dxPx, 0);
      skelCtx.lineTo(cxPx + dxPx, h);
      skelCtx.stroke();

      skelCtx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      skelCtx.beginPath();
      skelCtx.moveTo(0, jumpY);
      skelCtx.lineTo(w, jumpY);
      skelCtx.stroke();

      skelCtx.strokeStyle = 'rgba(244, 114, 182, 0.65)';
      skelCtx.beginPath();
      skelCtx.moveTo(0, duckY);
      skelCtx.lineTo(w, duckY);
      skelCtx.stroke();

      skelCtx.setLineDash([]);
      skelCtx.fillStyle = 'rgba(56, 189, 248, 0.7)';
      skelCtx.beginPath();
      skelCtx.arc(cxPx, syPx, 4, 0, Math.PI * 2);
      skelCtx.fill();
    }

    const toX = (rawX: number) => (tuning.mirrorCamera ? 1 - rawX : rawX) * w;
    const toY = (rawY: number) => rawY * h;

    // Draw ignored background people in subtle dim gray so you can see they are locked out
    if (telemetry.ignoredPoses && telemetry.ignoredPoses.length > 0) {
      skelCtx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      skelCtx.lineWidth = 1.5;
      for (const bgPose of telemetry.ignoredPoses) {
        for (const [a, b] of SKELETON_EDGES) {
          const pa = bgPose[a];
          const pb = bgPose[b];
          if (!pa || !pb) continue;
          if ((pa.visibility ?? 1) < 0.4 || (pb.visibility ?? 1) < 0.4) continue;
          skelCtx.beginPath();
          skelCtx.moveTo(toX(pa.x), toY(pa.y));
          skelCtx.lineTo(toX(pb.x), toY(pb.y));
          skelCtx.stroke();
        }
      }
    }

    if (!telemetry.landmarks) return;

    skelCtx.strokeStyle = '#34d399';
    skelCtx.lineWidth = 2.5;
    for (const [a, b] of SKELETON_EDGES) {
      const pa = telemetry.landmarks[a];
      const pb = telemetry.landmarks[b];
      if (!pa || !pb) continue;
      if ((pa.visibility ?? 1) < 0.4 || (pb.visibility ?? 1) < 0.4) continue;
      skelCtx.beginPath();
      skelCtx.moveTo(toX(pa.x), toY(pa.y));
      skelCtx.lineTo(toX(pb.x), toY(pb.y));
      skelCtx.stroke();
    }

    for (const idx of [0, 11, 12, 23, 24]) {
      const p = telemetry.landmarks[idx];
      if (!p || (p.visibility ?? 1) < 0.4) continue;
      skelCtx.fillStyle = idx === 11 || idx === 12 ? '#22d3ee' : '#facc15';
      skelCtx.beginPath();
      skelCtx.arc(toX(p.x), toY(p.y), 4.5, 0, Math.PI * 2);
      skelCtx.fill();
    }
  }
}

const hudCache = {
  score: -1,
  coins: -1,
  best: -1,
  speedKmh: -1,
  combo: -1,
  heartsKey: '',
  practice: false,
  calPct: -1,
  countdown: -1,
  hitFlash: -1,
  coinFlash: -1,
};

function updateSharedHudAndOverlays(snap: FrameSnapshot, prevPhase: string): void {
  if (snap.hitFlash !== hudCache.hitFlash) {
    hudCache.hitFlash = snap.hitFlash;
    const hitEl = document.getElementById('hit-vignette');
    if (hitEl) hitEl.style.opacity = String(snap.hitFlash);
  }
  if (snap.coinFlash !== hudCache.coinFlash) {
    hudCache.coinFlash = snap.coinFlash;
    const coinEl = document.getElementById('coin-vignette');
    if (coinEl) coinEl.style.opacity = String(snap.coinFlash);
  }

  const showHud = snap.phase !== 'title';
  if (snap.phase !== prevPhase) {
    document.getElementById('hud')!.classList.toggle('hidden', !showHud);
  }

  if (showHud) {
    if (snap.score !== hudCache.score) {
      hudCache.score = snap.score;
      document.getElementById('hud-score')!.textContent = snap.score.toLocaleString();
    }
    if (snap.coinsCollected !== hudCache.coins) {
      hudCache.coins = snap.coinsCollected;
      document.getElementById('hud-coins')!.textContent = `● ${snap.coinsCollected}`;
    }
    if (snap.bestScore !== hudCache.best) {
      hudCache.best = snap.bestScore;
      document.getElementById('hud-best')!.textContent = `BEST ${snap.bestScore.toLocaleString()}`;
    }
    const speedKmh = Math.round(snap.speed * 1.4);
    if (speedKmh !== hudCache.speedKmh) {
      hudCache.speedKmh = speedKmh;
      document.getElementById('hud-speed')!.textContent = `${speedKmh} km/h`;
    }
    if (snap.combo !== hudCache.combo) {
      hudCache.combo = snap.combo;
      const comboEl = document.getElementById('hud-combo')!;
      comboEl.classList.toggle('hidden', snap.combo < 2);
      if (snap.combo >= 2) comboEl.textContent = `×${snap.combo} COMBO`;
    }
    if (snap.practiceMode !== hudCache.practice) {
      hudCache.practice = snap.practiceMode;
      document.getElementById('hud-practice')!.classList.toggle('hidden', !snap.practiceMode);
    }

    const heartsKey = snap.practiceMode ? 'inf' : `${snap.hearts}/${snap.maxHearts}`;
    if (heartsKey !== hudCache.heartsKey) {
      hudCache.heartsKey = heartsKey;
      const heartsEl = document.getElementById('hud-hearts')!;
      if (snap.practiceMode) {
        heartsEl.innerHTML = '<span class="heart-full">∞</span>';
      } else {
        let html = '';
        for (let i = 0; i < snap.maxHearts; i++) {
          html += `<span class="${i < snap.hearts ? 'heart-full' : 'heart-empty'}">♥</span>`;
        }
        heartsEl.innerHTML = html;
      }
    }
  }

  if (snap.phase === 'calibrating') {
    const pct = Math.round(snap.calProgress * 100);
    if (pct !== hudCache.calPct) {
      hudCache.calPct = pct;
      const bar = document.getElementById('cal-progress-bar');
      if (bar) bar.style.width = `${pct}%`;
    }
  }

  if (snap.phase === 'countdown' && snap.countdownValue !== hudCache.countdown) {
    hudCache.countdown = snap.countdownValue;
    document.getElementById('countdown-number')!.textContent = String(snap.countdownValue);
  }

  if (snap.phase === 'gameover' && snap.phase !== prevPhase) {
    document.getElementById('go-score')!.textContent = snap.score.toLocaleString();
    document.getElementById('go-best')!.textContent = snap.bestScore.toLocaleString();
    document.getElementById('go-coins')!.textContent = `+${snap.coinsCollected}`;
    const totalEl = document.getElementById('go-total-coins');
    if (totalEl) totalEl.textContent = `● ${snap.totalCoins.toLocaleString()}`;
  }

  if (snap.phase !== prevPhase) {
    document.getElementById('overlay-title')!.classList.toggle('hidden', snap.phase !== 'title');
    document
      .getElementById('overlay-calibrating')!
      .classList.toggle('hidden', snap.phase !== 'calibrating');
    document
      .getElementById('overlay-countdown')!
      .classList.toggle('hidden', snap.phase !== 'countdown');
    document.getElementById('overlay-paused')!.classList.toggle('hidden', snap.phase !== 'paused');
    document
      .getElementById('overlay-out-of-frame')!
      .classList.toggle('hidden', snap.phase !== 'out_of_frame');
    document.getElementById('overlay-gameover')!.classList.toggle('hidden', snap.phase !== 'gameover');
  }
}

function updateCastingDeckStats(snap: FrameSnapshot): void {
  const scoreEl = document.getElementById('deck-score');
  const heartsEl = document.getElementById('deck-hearts');
  if (scoreEl) scoreEl.textContent = snap.score.toLocaleString();
  if (heartsEl) {
    heartsEl.textContent = snap.practiceMode
      ? '∞'
      : '♥'.repeat(snap.hearts) + '♡'.repeat(Math.max(0, snap.maxHearts - snap.hearts));
  }
}
