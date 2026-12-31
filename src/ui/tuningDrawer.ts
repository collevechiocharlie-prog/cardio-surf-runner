import {
  DEFAULT_TUNING,
  saveTuning,
  type SmartViewMode,
  type ThemeMode,
  type TuningConfig,
} from '../config/defaults';

interface SliderDef {
  key: keyof TuningConfig;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

interface ToggleDef {
  key: keyof TuningConfig;
  label: string;
}

const SLIDERS: SliderDef[] = [
  {
    key: 'laneThreshold',
    label: 'Side-Step Distance',
    hint: 'Lower = faster lane switch, higher = wider step needed',
    min: 0.14,
    max: 0.52,
    step: 0.02,
    format: (v) => `${Math.round(v * 100)}% torso`,
  },
  {
    key: 'jumpThreshold',
    label: 'Jump Sensitivity',
    hint: 'Lower = smaller hop triggers jump',
    min: 0.08,
    max: 0.32,
    step: 0.01,
    format: (v) => `${Math.round(v * 100)}% torso`,
  },
  {
    key: 'duckThreshold',
    label: 'Squat / Duck Depth',
    hint: 'Lower = shallow squat ducks, higher = deeper squat',
    min: 0.10,
    max: 0.40,
    step: 0.02,
    format: (v) => `${Math.round(v * 100)}% torso`,
  },
  {
    key: 'jumpCooldownMs',
    label: 'Jump Cooldown',
    hint: 'Prevents landing bounce from triggering a second jump',
    min: 250,
    max: 850,
    step: 25,
    format: (v) => `${Math.round(v)} ms`,
  },
  {
    key: 'smoothingAlpha',
    label: 'Response Speed (Base)',
    hint: 'Higher = lowest lag, lower = extra smoothing while still',
    min: 0.25,
    max: 0.88,
    step: 0.02,
    format: (v) => `${Math.round(v * 100)}%`,
  },
];

const TOGGLES: ToggleDef[] = [
  { key: 'mirrorCamera', label: 'Mirror Front Camera (Selfie View)' },
  { key: 'showCameraPip', label: 'Show Camera Preview on Tablet' },
  { key: 'showSkeleton', label: 'Show Pose Skeleton & Guides' },
  { key: 'soundEnabled', label: 'Sound Effects' },
  { key: 'practiceMode', label: 'Practice Mode (Infinite Hearts)' },
  { key: 'autoHideControlsOnMirror', label: 'Hide Controls on Mirror-Only Smart View' },
  { key: 'show3dOnTabletWhileCasting', label: 'Also Render 3D on Tablet While Casting' },
];

export class TuningDrawer {
  private readonly drawerEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private config: TuningConfig;
  private readonly onChange: (next: TuningConfig) => void;

  constructor(config: TuningConfig, onChange: (next: TuningConfig) => void) {
    this.config = { ...config };
    this.onChange = onChange;

    this.drawerEl = document.getElementById('tuning-drawer')!;
    this.bodyEl = document.getElementById('tuning-body')!;

    document.getElementById('btn-close-tuning')?.addEventListener('click', () => this.close());
    document.getElementById('btn-done-tuning')?.addEventListener('click', () => this.close());
    document.getElementById('btn-reset-tuning')?.addEventListener('click', () => {
      this.config = { ...DEFAULT_TUNING };
      saveTuning(this.config);
      this.render();
      this.onChange({ ...this.config });
    });

    this.render();
  }

  sync(config: TuningConfig): void {
    this.config = { ...config };
    this.render();
  }

  open(): void {
    this.drawerEl.classList.remove('hidden');
  }

  close(): void {
    this.drawerEl.classList.add('hidden');
  }

  isOpen(): boolean {
    return !this.drawerEl.classList.contains('hidden');
  }

  private render(): void {
    this.bodyEl.innerHTML = '';

    // Day / Night Theme Toggle at top of Settings
    const themeBlock = document.createElement('div');
    themeBlock.className = 'tuning-row';
    const themeLabel = document.createElement('div');
    themeLabel.className = 'tuning-row-top';
    themeLabel.innerHTML = `<span>World Theme</span><span>${this.config.theme === 'day' ? 'Day (Light)' : 'Night (Neon)'}</span>`;

    const seg = document.createElement('div');
    seg.className = 'theme-segmented';
    for (const mode of ['night', 'day'] as ThemeMode[]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seg-btn ${this.config.theme === mode ? 'active' : ''}`;
      btn.textContent = mode === 'night' ? '🌙 Night' : '☀️ Day (Light)';
      btn.addEventListener('click', () => {
        if (this.config.theme === mode) return;
        this.config.theme = mode;
        saveTuning(this.config);
        this.render();
        this.onChange({ ...this.config });
      });
      seg.appendChild(btn);
    }
    themeBlock.append(themeLabel, seg);
    this.bodyEl.appendChild(themeBlock);

    // Smart View TV Output Mode Toggle
    const castBlock = document.createElement('div');
    castBlock.className = 'tuning-row';
    const castLabel = document.createElement('div');
    castLabel.className = 'tuning-row-top';
    castLabel.innerHTML = `<span>Smart View TV Mode</span><span>${
      this.config.smartViewMode === 'clean_mirror' ? '60 FPS Clean Mirror' : 'Dual-Screen'
    }</span>`;

    const castSeg = document.createElement('div');
    castSeg.className = 'theme-segmented';
    const castModes: Array<{ id: SmartViewMode; label: string }> = [
      { id: 'dual_screen', label: '📺 Dual-Screen' },
      { id: 'clean_mirror', label: '⚡ Smooth Mirror' },
    ];
    for (const m of castModes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seg-btn ${this.config.smartViewMode === m.id ? 'active' : ''}`;
      btn.textContent = m.label;
      btn.addEventListener('click', () => {
        if (this.config.smartViewMode === m.id) return;
        this.config.smartViewMode = m.id;
        saveTuning(this.config);
        this.render();
        this.onChange({ ...this.config });
      });
      castSeg.appendChild(btn);
    }
    const castHint = document.createElement('div');
    castHint.className = 'tuning-hint';
    castHint.textContent =
      'Use Smooth Mirror if Smart View drops TV FPS — hides all controls during play so only the game shows on your TV.';
    castBlock.append(castLabel, castSeg, castHint);
    this.bodyEl.appendChild(castBlock);

    for (const def of SLIDERS) {
      const value = Number(this.config[def.key]);
      const row = document.createElement('div');
      row.className = 'tuning-row';

      const top = document.createElement('div');
      top.className = 'tuning-row-top';
      const label = document.createElement('span');
      label.textContent = def.label;
      const valSpan = document.createElement('span');
      valSpan.textContent = def.format(value);
      top.append(label, valSpan);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(def.min);
      input.max = String(def.max);
      input.step = String(def.step);
      input.value = String(value);

      input.addEventListener('input', () => {
        const nextVal = Number(input.value);
        valSpan.textContent = def.format(nextVal);
        (this.config as unknown as Record<string, unknown>)[def.key] = nextVal;
        saveTuning(this.config);
        this.onChange({ ...this.config });
      });

      const hint = document.createElement('div');
      hint.className = 'tuning-hint';
      hint.textContent = def.hint;

      row.append(top, input, hint);
      this.bodyEl.appendChild(row);
    }

    for (const def of TOGGLES) {
      const label = document.createElement('label');
      label.className = 'tuning-toggle';
      const text = document.createElement('span');
      text.textContent = def.label;

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(this.config[def.key]);
      cb.addEventListener('change', () => {
        (this.config as unknown as Record<string, unknown>)[def.key] = cb.checked;
        saveTuning(this.config);
        this.onChange({ ...this.config });
      });

      label.append(text, cb);
      this.bodyEl.appendChild(label);
    }
  }
}
