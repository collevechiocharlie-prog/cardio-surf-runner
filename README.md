# CardioSurf 3D (Galaxy Tab S10+ Landscape APK)

Camera-controlled 3D endless runner inspired by Subway Surfers & CardioSurf, tuned for the **Samsung Galaxy Tab S10+** in landscape orientation with **clean TV-only Smart View casting**.

## Features
- **3D Subway Runner (`Three.js`)**: Stylized low-poly 60 FPS neon subway track with trains, low jump barriers, overhead duck signs, spinning coins, combo multipliers, and Web Audio synthesized sound effects.
- **100% Offline On-Device Body Tracking**: Uses locally bundled `@mediapipe/tasks-vision` WASM + `pose_landmarker_lite.task` (no internet required once installed).
  - **Step Left / Right**: Switch lanes with scale-invariant hysteresis.
  - **Jump**: Clear yellow hazard barriers with bounce-safe cooldown.
  - **Squat / Duck**: Duck under overhead neon signs.
  - **2-Second Standing Calibration** + **Out-of-Frame Auto-Pause**.
- **Clean Smart View TV Mode**:
  - **True Dual-Screen (`android.app.Presentation`)**: When Smart View exposes a presentation display, your TV renders **only the 3D game + clean score/hearts HUD** (`?mode=tv`) while your Galaxy Tab S10+ becomes the private Control & Camera Framing Deck (Settings, Tuning sliders, Pause, Recalibrate, Camera PiP).
  - **Mirror-Mode Auto-Clean Fallback**: If your TV mirrors the screen without a presentation display, all buttons, settings, and camera previews automatically hide during active runs (tap tablet screen to reveal controls).
- **Live On-Tablet Tuning Drawer**: Adjust side-step width, jump sensitivity, squat depth, cooldown, mirror flip, and practice mode directly on the tablet without rebuilding the APK.

## Local Development & APK Build
```bash
npm install
npm run dev          # Browser preview (Keyboard Arrows/WASD + Touch fallback)
npm test             # Run unit tests
npm run android:sync # Build web bundle and sync into Capacitor Android
cd android && ./gradlew assembleDebug
```
The installable APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.
