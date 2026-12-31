import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { PoseLandmark2D } from '../game/types';

type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
};

export class PoseTracker {
  private landmarker: PoseLandmarker | null = null;
  private initPromise: Promise<void> | null = null;
  private activeDelegate: 'GPU' | 'CPU' | null = null;
  private preferCpu = false;
  private lastVideoTime = -1;
  private lastInferMs = 0;
  private hasFreshCallbackFrame = false;
  private attachedVideo: HTMLVideoElement | null = null;
  // 28ms cadence aligns cleanly with 30fps camera frames (no 36ms frame-skip bug!)
  // while leaving ample main-thread budget for locked 60 FPS Three.js rendering.
  private readonly minIntervalMs = 28;

  /**
   * When dual-screen TV Presentation is active, switching MediaPipe to CPU (XNNPACK SIMD)
   * keeps WebView #1 completely off Chromium's shared WebGL GPU thread so the TV WebView
   * renders Three.js smoothly without GPU pipeline stalls.
   */
  async setPreferCpu(preferCpu: boolean): Promise<void> {
    if (this.preferCpu === preferCpu) return;
    this.preferCpu = preferCpu;
    if (this.landmarker && this.activeDelegate !== (preferCpu ? 'CPU' : 'GPU')) {
      this.close();
      await this.init(preferCpu);
    }
  }

  async init(preferCpu = this.preferCpu): Promise<void> {
    this.preferCpu = preferCpu;
    const desired: 'GPU' | 'CPU' = preferCpu ? 'CPU' : 'GPU';
    if (this.landmarker && this.activeDelegate === desired) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
      const modelAssetPath = './mediapipe/pose_landmarker_lite.task';

      const baseConfig = {
        runningMode: 'VIDEO' as const,
        numPoses: 3,
        minPoseDetectionConfidence: 0.42,
        minPosePresenceConfidence: 0.42,
        minTrackingConfidence: 0.42,
      };

      const createWith = async (delegate: 'GPU' | 'CPU'): Promise<PoseLandmarker> =>
        PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate,
          },
          ...baseConfig,
        });

      if (desired === 'CPU') {
        this.landmarker = await createWith('CPU');
        this.activeDelegate = 'CPU';
      } else {
        try {
          this.landmarker = await createWith('GPU');
          this.activeDelegate = 'GPU';
        } catch {
          this.landmarker = await createWith('CPU');
          this.activeDelegate = 'CPU';
        }
      }
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private ensureVideoFrameHook(video: HTMLVideoElement): void {
    if (this.attachedVideo === video) return;
    this.attachedVideo = video;
    const v = video as VideoWithFrameCallback;
    if (typeof v.requestVideoFrameCallback === 'function') {
      const onFrame = () => {
        if (this.attachedVideo !== video) return;
        this.hasFreshCallbackFrame = true;
        v.requestVideoFrameCallback?.(onFrame);
      };
      v.requestVideoFrameCallback(onFrame);
    }
  }

  detectAll(video: HTMLVideoElement, nowMs: number): PoseLandmark2D[][] | undefined {
    if (!this.landmarker) return undefined;
    if (video.readyState < 2 || video.videoWidth === 0) return undefined;

    this.ensureVideoFrameHook(video);

    if (nowMs - this.lastInferMs < this.minIntervalMs) return undefined;

    const v = video as VideoWithFrameCallback;
    const usesCallback = typeof v.requestVideoFrameCallback === 'function';
    if (usesCallback) {
      if (!this.hasFreshCallbackFrame && video.currentTime === this.lastVideoTime) {
        return undefined;
      }
      this.hasFreshCallbackFrame = false;
    } else if (video.currentTime === this.lastVideoTime) {
      return undefined;
    }

    this.lastInferMs = nowMs;
    this.lastVideoTime = video.currentTime;

    const result = this.landmarker.detectForVideo(video, nowMs);
    if (!result.landmarks || result.landmarks.length === 0) {
      return [];
    }
    return result.landmarks as PoseLandmark2D[][];
  }

  close(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.activeDelegate = null;
    this.initPromise = null;
    this.attachedVideo = null;
    this.hasFreshCallbackFrame = false;
  }
}
