// Pure Kade Engine 1.5.4 timing rules for the browser companion.
// Kept strictly DOM-free for deterministic node:test verification.

export type Difficulty = 'normal' | 'hard' | 'fuck you';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type GameOverCause = 'crown' | 'health' | 'victory';

export type Judgment = 'SICK' | 'GOOD' | 'BAD' | 'SHIT' | 'MISS';

export type Direction = 0 | 1 | 2 | 3; // 0: Left, 1: Down, 2: Up, 3: Right

export type NoteKind = 'normal' | 'crown';

export interface ChartNote {
  timeMs: number;
  lane: Direction;
  sustainMs: number;
  mustHit: boolean; // true = Boyfriend (player), false = Mayhem (opponent)
  kind: NoteKind;
  warnLeadMs?: number; // present on Crown Notes to cue Mayhem's crown-adjust telegraph
}

export interface ModSettings {
  reducedFlashing: boolean;
  reducedCameraShake: boolean;
  reducedChromatic: boolean;
  reducedBackgroundEffects: boolean;
  downscroll: boolean;
  offsetMs: number; // -150 to +150
  volume: number; // 0 to 1
  practice: boolean;
  keybinds: [string, string, string, string]; // Arrow/WASD/DFJK etc.
  photosensitivityAccepted: boolean;
}

export const KADE_ENGINE_VERSION = 'Kade Engine 1.5.4';
export const DEFAULT_AUDIO_URL = '/audio/hypocritical.mp3';
export const DEFAULT_AUDIO_NAME = 'Hypocritical - Methods Of Mayhem.mp3';
export const SONG_BPM = 106; // Exact DSP-verified tempo of "Hypocritical" (Methods of Mayhem, 1999)
export const SONG_BEAT_OFFSET_MS = 120; // Exact measured downbeat offset (first kick transient)
export const FORESHADOW_START_MS = 110_000; // Subtle unsettling shifts build during Verse 3 / Pre-Chorus
export const TRANSFORMATION_START_MS = 150_000; // 2:30 blackout aligned inside the stripped-back drop (bar 66)
export const TRANSFORMATION_END_MS = 156_300; // Phase 2 erupts on the real bar 69 bass slam (2:36.3)
export const ENDING_START_MS = 231_800; // Rooftop collapse locks onto the final screaming climax cut
export const SONG_DURATION_MS = 235_440; // Exact ffprobe duration of the uploaded MP3 (3:55.44)
export const AUDIO_END_MS = 233_686; // Last audible transient before trailing silence

// Exact Kade Engine 1.5.4 Conductor safeFrames = 10 @ 60fps
export const SAFE_ZONE_OFFSET_MS = (10 / 60) * 1000; // ~166.6667ms

export const JUDGMENT_WINDOWS = {
  SICK: 45,
  GOOD: 90,
  BAD: 135,
  SHIT: SAFE_ZONE_OFFSET_MS,
} as const;

export const JUDGMENT_SCORES: Record<Judgment, number> = {
  SICK: 350,
  GOOD: 200,
  BAD: 100,
  SHIT: 50,
  MISS: -10,
};

export const HEALTH_MAX = 2.0;
export const HEALTH_START = 1.0;
export const HEALTH_DRAIN_CRITICAL_FLOOR = 0.08; // Drain alone stops at critical red sliver

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  scrollSpeed: number;
  crownDamage: number; // health subtracted (2.0 = instant death on full bar)
  crownInstantDeath: boolean;
  drainPerOpponentNote: number; // Phase 2 drain per Mayhem note
  missDamage: number;
  hitHeal: number;
  noteDensityScale: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  normal: {
    id: 'normal',
    label: 'normal',
    scrollSpeed: 2.35,
    crownDamage: 0.42,
    crownInstantDeath: false,
    drainPerOpponentNote: 0.016,
    missDamage: 0.065,
    hitHeal: 0.036,
    noteDensityScale: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'hard',
    scrollSpeed: 2.95,
    crownDamage: 0.85,
    crownInstantDeath: false,
    drainPerOpponentNote: 0.031,
    missDamage: 0.095,
    hitHeal: 0.032,
    noteDensityScale: 1.35,
  },
  'fuck you': {
    id: 'fuck you',
    label: 'fuck you',
    scrollSpeed: 3.45,
    crownDamage: 2.0,
    crownInstantDeath: true,
    drainPerOpponentNote: 0.044,
    missDamage: 0.125,
    hitHeal: 0.03,
    noteDensityScale: 1.85,
  },
};

export const DEFAULT_SETTINGS: ModSettings = {
  reducedFlashing: false,
  reducedCameraShake: false,
  reducedChromatic: false,
  reducedBackgroundEffects: false,
  downscroll: false,
  offsetMs: 0,
  volume: 0.8,
  practice: false,
  keybinds: ['KeyA', 'KeyS', 'KeyW', 'KeyD'],
  photosensitivityAccepted: false,
};

export const KEYBIND_PRESETS: Record<string, [string, string, string, string]> = {
  WASD: ['KeyA', 'KeyS', 'KeyW', 'KeyD'],
  Arrows: ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'],
  DFJK: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
};

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase().slice(0, 1);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.toUpperCase().slice(0, 3);
}

/**
 * Classifies timing delta using Kade Engine 1.5.4 windows.
 * Returns null if note is outside the safeZoneOffset hit window.
 */
export function judgeTimingMs(diffMs: number): Judgment | null {
  const abs = Math.abs(diffMs);
  if (abs <= JUDGMENT_WINDOWS.SICK) return 'SICK';
  if (abs <= JUDGMENT_WINDOWS.GOOD) return 'GOOD';
  if (abs <= JUDGMENT_WINDOWS.BAD) return 'BAD';
  if (abs <= JUDGMENT_WINDOWS.SHIT) return 'SHIT';
  return null;
}

/**
 * Kade Engine Wife3-inspired accuracy calculation (0 to 100).
 * Keeps totalNotesPlayed safe from division by zero.
 */
export function calculateKadeAccuracy(counts: {
  sick: number;
  good: number;
  bad: number;
  shit: number;
  miss: number;
}): number {
  const totalPlayed = counts.sick + counts.good + counts.bad + counts.shit + counts.miss;
  if (totalPlayed === 0) return 100;
  const weighted =
    counts.sick * 1.0 +
    counts.good * 0.78 +
    counts.bad * 0.48 +
    counts.shit * 0.16 +
    counts.miss * 0;
  return Math.max(0, Math.min(100, (weighted / totalPlayed) * 100));
}

export function calculateKadeRank(accuracy: number, misses: number): string {
  if (accuracy >= 99 && misses === 0) return 'S+';
  if (accuracy >= 95) return 'S';
  if (accuracy >= 88) return 'A';
  if (accuracy >= 78) return 'B';
  if (accuracy >= 65) return 'C';
  if (accuracy >= 50) return 'D';
  return 'F';
}

export function applyPhase2HealthDrain(
  currentHealth: number,
  difficulty: Difficulty,
  songTimeMs: number,
  totalDurationMs: number = SONG_DURATION_MS
): number {
  if (songTimeMs < TRANSFORMATION_END_MS) return currentHealth;
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  // Escalate aggression gradually across Phase 2 toward ending
  const phase2Progress = Math.max(
    0,
    Math.min(1, (songTimeMs - TRANSFORMATION_END_MS) / Math.max(1, totalDurationMs - TRANSFORMATION_END_MS))
  );
  const multiplier = 0.85 + phase2Progress * 0.65;
  const next = currentHealth - cfg.drainPerOpponentNote * multiplier;
  // Drain leaves the player on critical floor so mistakes kill, matching spec
  return Math.max(Math.min(currentHealth, HEALTH_DRAIN_CRITICAL_FLOOR), next);
}

export function applyCrownNoteHit(
  currentHealth: number,
  difficulty: Difficulty
): { health: number; fatal: boolean } {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  if (cfg.crownInstantDeath) {
    return { health: 0, fatal: true };
  }
  const next = Math.max(0, currentHealth - cfg.crownDamage);
  return { health: next, fatal: next <= 0 };
}

export function isCrownNoteIgnorable(kind: NoteKind): boolean {
  return kind === 'crown';
}

export function getSongPhase(
  songTimeMs: number,
  endingStartMs: number = ENDING_START_MS
): 'phase1' | 'foreshadow' | 'transform' | 'phase2' | 'ending' {
  if (songTimeMs >= endingStartMs) return 'ending';
  if (songTimeMs >= TRANSFORMATION_END_MS) return 'phase2';
  if (songTimeMs >= TRANSFORMATION_START_MS) return 'transform';
  if (songTimeMs >= FORESHADOW_START_MS) return 'foreshadow';
  return 'phase1';
}

export function formatSongTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function slugifyDifficulty(difficulty: Difficulty): string {
  return difficulty === 'fuck you' ? 'fuck-you' : difficulty;
}
