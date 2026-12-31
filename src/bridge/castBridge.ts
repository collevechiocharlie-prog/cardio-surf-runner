import type { CastMode, CastStatus, FrameSnapshot } from '../game/types';

interface NativeCastBridgeApi {
  pushTvFrame(snapshotJson: string): void;
  getCastStatus(): string;
  setPreferPresentation?(enabled: boolean): void;
  requestImmersiveMode?(): void;
}

declare global {
  interface Window {
    NativeCastBridge?: NativeCastBridgeApi;
    __onCastStatusChange?: (status: CastStatus) => void;
    __onTvFrame?: (snapshot: FrameSnapshot) => void;
  }
}

export function isTvDisplayMode(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'tv';
}

export class CastBridge {
  private status: CastStatus = { mode: 'none', displayName: '' };
  private listeners = new Set<(status: CastStatus) => void>();

  constructor() {
    window.__onCastStatusChange = (next: CastStatus) => {
      this.status = next;
      for (const fn of this.listeners) fn(next);
    };

    if (window.NativeCastBridge?.getCastStatus) {
      try {
        const parsed = JSON.parse(window.NativeCastBridge.getCastStatus()) as CastStatus;
        if (parsed && parsed.mode) {
          this.status = parsed;
        }
      } catch {
        // Ignore parse error
      }
    }
  }

  getStatus(): CastStatus {
    return this.status;
  }

  getMode(): CastMode {
    return this.status.mode;
  }

  setPreferPresentation(enabled: boolean): void {
    try {
      window.NativeCastBridge?.setPreferPresentation?.(enabled);
    } catch {
      // Ignore outside native APK
    }
  }

  onChange(listener: (status: CastStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => this.listeners.delete(listener);
  }

  pushTvFrame(snapshot: FrameSnapshot): void {
    if (this.status.mode !== 'presentation') return;
    if (!window.NativeCastBridge?.pushTvFrame) return;
    try {
      window.NativeCastBridge.pushTvFrame(JSON.stringify(snapshot));
    } catch {
      // Avoid crashing render loop if TV disconnects mid-frame
    }
  }
}
