import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { PoseLandmark2D } from '../game/types';

type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
};

export class PoseTracker {
  private landmarker: PoseLandmarker | null = null;
  private initPromise: Promise<void> | null = null;
  private lastVideoTime = -1;
  private lastInferMs = 0;
  private hasFreshCallbackFrame = false;
  private attachedVideo: HTMLVideoElement | null = null;
  private readonly minIntervalMs = 12;

  async init(): Promise<void> {
    if (this.landmarker) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
      const modelAssetPath = './mediapipe/pose_landmarker_lite.task';

      // Track up to 4 people simultaneously so our foreground selector can actively
      // ignore people sitting on a couch or walking in the background.
      const baseConfig = {
        runningMode: 'VIDEO' as const,
        numPoses: 4,
        minPoseDetectionConfidence: 0.42,
        minPosePresenceConfidence: 0.42,
        minTrackingConfidence: 0.42,
      };

      try {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'GPU',
          },
          ...baseConfig,
        });
      } catch {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'CPU',
          },
          ...baseConfig,
        });
      }
    })();

    return this.initPromise;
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

  /**
   * Returns all detected poses in the frame (empty array if none),
   * or undefined if no new video frame was ready.
   */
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
    this.initPromise = null;
    this.attachedVideo = null;
    this.hasFreshCallbackFrame = false;
  }
}
