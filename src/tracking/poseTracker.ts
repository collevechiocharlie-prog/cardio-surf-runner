import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { PoseLandmark2D } from '../game/types';

export class PoseTracker {
  private landmarker: PoseLandmarker | null = null;
  private initPromise: Promise<void> | null = null;
  private lastVideoTime = -1;
  private lastInferMs = 0;
  private readonly minIntervalMs = 36; // ~28 FPS inference cap so GPU stays free for 60 FPS 3D

  async init(): Promise<void> {
    if (this.landmarker) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
      const modelAssetPath = './mediapipe/pose_landmarker_lite.task';

      try {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      } catch {
        // Fallback to CPU delegate if WebView GPU delegate is unavailable
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
      }
    })();

    return this.initPromise;
  }

  detect(video: HTMLVideoElement, nowMs: number): PoseLandmark2D[] | null | undefined {
    if (!this.landmarker) return undefined;
    if (video.readyState < 2 || video.videoWidth === 0) return undefined;
    if (nowMs - this.lastInferMs < this.minIntervalMs) return undefined;
    if (video.currentTime === this.lastVideoTime) return undefined;

    this.lastInferMs = nowMs;
    this.lastVideoTime = video.currentTime;

    const result = this.landmarker.detectForVideo(video, nowMs);
    if (!result.landmarks || result.landmarks.length === 0) {
      return null;
    }
    return result.landmarks[0] as PoseLandmark2D[];
  }

  close(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.initPromise = null;
  }
}
