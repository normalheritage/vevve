// Audio-synced, complex 4-key charts for "Hypocritical" (Methods of Mayhem, 1999)
// Driven directly by the real MP3's DSP multiband onset analysis (106.000 BPM, 120ms offset).
// Formatted natively for Kade Engine 1.5.4 (SwagSong JSON schema, needsVoices: false).

import {
  ChartNote,
  DIFFICULTY_CONFIGS,
  Difficulty,
  Direction,
  ENDING_START_MS,
  SONG_BEAT_OFFSET_MS,
  SONG_BPM,
  TRANSFORMATION_END_MS,
  TRANSFORMATION_START_MS,
  slugifyDifficulty,
} from './engine';
import { getStepFeature } from './hypocritical-analysis';

const BEAT_MS = 60_000 / SONG_BPM; // 566.0377ms @ 106 BPM
const STEP_MS = BEAT_MS / 4; // 141.5094ms per 16th note
const BAR_MS = BEAT_MS * 4; // 2264.1509ms per measure

type SongSectionKind =
  | 'intro'
  | 'heavy_intro'
  | 'verse1'
  | 'verse2'
  | 'chorus1'
  | 'cut_break'
  | 'verse3'
  | 'prechorus'
  | 'chorus2'
  | 'transform'
  | 'p2_awaken'
  | 'p2_assault'
  | 'final_chorus';

function getSectionForBar(bar: number): SongSectionKind {
  if (bar < 4) return 'intro';
  if (bar < 11) return 'heavy_intro';
  if (bar < 19) return 'verse1';
  if (bar < 29) return 'verse2';
  if (bar < 37) return 'chorus1';
  if (bar === 37) return 'cut_break';
  if (bar < 55) return 'verse3';
  if (bar < 58) return 'prechorus';
  if (bar < 66) return 'chorus2';
  if (bar < 69) return 'transform';
  if (bar < 77) return 'p2_awaken';
  if (bar < 87) return 'p2_assault';
  return 'final_chorus';
}

function stepToTimeMs(step: number): number {
  return Math.round(SONG_BEAT_OFFSET_MS + step * STEP_MS);
}

// Expressive golden-era FNF melodic/directional contour banks
const GROOVE_BANKS: Direction[][] = [
  [0, 2, 1, 3, 2, 0, 1, 3],
  [3, 1, 2, 0, 1, 3, 2, 0],
  [0, 1, 2, 3, 2, 1, 0, 2],
  [2, 3, 1, 0, 2, 0, 3, 1],
];

const RAP_FLOW_BANKS: Direction[][] = [
  [0, 0, 2, 1, 3, 2, 0, 1, 2, 3, 1, 0],
  [3, 2, 1, 3, 0, 2, 2, 1, 3, 0, 1, 2],
  [1, 2, 0, 3, 1, 0, 2, 3, 3, 1, 0, 2],
];

const STREAM_BANKS: Direction[][] = [
  [0, 1, 2, 3, 2, 1, 0, 2, 3, 1, 2, 0, 1, 3, 2, 0],
  [3, 2, 1, 0, 1, 2, 3, 1, 0, 2, 1, 3, 2, 0, 1, 3],
  [0, 2, 1, 3, 0, 3, 1, 2, 3, 0, 2, 1, 2, 3, 0, 1],
  [1, 0, 2, 3, 1, 3, 2, 0, 2, 1, 0, 3, 2, 3, 1, 0],
];

// Deterministic pseudo-random selector so charts are 100% reproducible
function pickHash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Decides who owns each bar (call & response in P1, relentless rapid exchange in P2)
function isPlayerBar(bar: number, section: SongSectionKind): boolean {
  if (section === 'intro') return bar >= 2;
  if (section === 'heavy_intro') return bar >= 7;
  if (section === 'cut_break') return true;
  if (section === 'chorus1' || section === 'chorus2' || section === 'final_chorus') {
    // Alternates every 2 bars during big choruses so player rides every hook!
    return Math.floor(bar / 2) % 2 === 1;
  }
  if (section === 'prechorus') return true; // Build tension on player side straight into chorus!
  if (section === 'p2_awaken') return bar % 2 === 1;
  if (section === 'p2_assault') return bar % 2 === 0;
  // Verses: tight 2-bar call and response
  return Math.floor(bar / 2) % 2 === 1;
}

function getSectionDensityThreshold(
  section: SongSectionKind,
  difficulty: Difficulty
): { threshold: number; allow16ths: boolean; allowJumps: boolean; jumpProb: number; allowTrills: boolean } {
  const isNormal = difficulty === 'normal';
  const isHard = difficulty === 'hard';

  switch (section) {
    case 'intro':
      return {
        threshold: isNormal ? 0.62 : isHard ? 0.56 : 0.50,
        allow16ths: false,
        allowJumps: false,
        jumpProb: 0,
        allowTrills: false,
      };
    case 'heavy_intro':
      return {
        threshold: isNormal ? 0.52 : isHard ? 0.45 : 0.39,
        allow16ths: false,
        allowJumps: false,
        jumpProb: 0,
        allowTrills: false,
      };
    case 'verse1':
    case 'verse2':
      return {
        threshold: isNormal ? 0.48 : isHard ? 0.39 : 0.32,
        allow16ths: difficulty === 'fuck you',
        allowJumps: difficulty === 'fuck you',
        jumpProb: 0.14,
        allowTrills: false,
      };
    case 'cut_break':
      return {
        threshold: isNormal ? 0.58 : isHard ? 0.48 : 0.40,
        allow16ths: !isNormal,
        allowJumps: false,
        jumpProb: 0,
        allowTrills: false,
      };
    case 'verse3':
      return {
        threshold: isNormal ? 0.46 : isHard ? 0.36 : 0.28,
        allow16ths: !isNormal,
        allowJumps: !isNormal,
        jumpProb: isHard ? 0.10 : 0.18,
        allowTrills: difficulty === 'fuck you',
      };
    case 'prechorus':
      return {
        threshold: isNormal ? 0.42 : isHard ? 0.28 : 0.19,
        allow16ths: !isNormal,
        allowJumps: !isNormal,
        jumpProb: isHard ? 0.16 : 0.28,
        allowTrills: !isNormal,
      };
    case 'chorus1':
    case 'chorus2':
      return {
        threshold: isNormal ? 0.40 : isHard ? 0.27 : 0.19,
        allow16ths: !isNormal,
        allowJumps: true,
        jumpProb: isNormal ? 0.06 : isHard ? 0.18 : 0.30,
        allowTrills: difficulty === 'fuck you',
      };
    case 'p2_awaken':
      return {
        threshold: isNormal ? 0.36 : isHard ? 0.17 : 0.08,
        allow16ths: !isNormal,
        allowJumps: true,
        jumpProb: isNormal ? 0.10 : isHard ? 0.26 : 0.48,
        allowTrills: true,
      };
    case 'p2_assault':
      return {
        threshold: isNormal ? 0.33 : isHard ? 0.13 : 0.05,
        allow16ths: !isNormal,
        allowJumps: true,
        jumpProb: isNormal ? 0.12 : isHard ? 0.32 : 0.56,
        allowTrills: true,
      };
    case 'final_chorus':
      return {
        threshold: isNormal ? 0.30 : isHard ? 0.10 : 0.04,
        allow16ths: true,
        allowJumps: true,
        jumpProb: isNormal ? 0.14 : isHard ? 0.36 : 0.64,
        allowTrills: true,
      };
    default:
      return { threshold: 1, allow16ths: false, allowJumps: false, jumpProb: 0, allowTrills: false };
  }
}

export function buildHypocriticalChart(difficulty: Difficulty): ChartNote[] {
  const notes: ChartNote[] = [];
  const totalBars = 103; // Bars 0..102 fit cleanly before 231.8s rooftop collapse

  // Track last lane per side to avoid unfair >3 jacks and create smooth hand flow
  const laneState = {
    player: { lastLane: 0 as Direction, repeatCount: 0 },
    opp: { lastLane: 1 as Direction, repeatCount: 0 },
  };

  const addSafeNote = (
    timeMs: number,
    lane: Direction,
    mustHit: boolean,
    sustainMs = 0,
    kind: 'normal' | 'crown' = 'normal',
    warnLeadMs?: number
  ) => {
    if (timeMs < SONG_BEAT_OFFSET_MS) return;
    // Keep 2:30 transformation blackout totally clean (zero playable notes!)
    if (timeMs >= TRANSFORMATION_START_MS - 300 && timeMs < TRANSFORMATION_END_MS + 1400) return;
    // Stop cleanly right before the rooftop collapse ending cutscene
    if (timeMs >= ENDING_START_MS - 300) return;

    // Prevent exact duplicate lane collision within 95ms
    const dup = notes.some(
      (n) => n.mustHit === mustHit && n.lane === lane && Math.abs(n.timeMs - timeMs) < 95
    );
    if (dup) return;

    notes.push({
      timeMs: Math.round(timeMs),
      lane,
      sustainMs: Math.round(sustainMs),
      mustHit,
      kind,
      ...(warnLeadMs ? { warnLeadMs } : {}),
    });
  };

  for (let bar = 0; bar < totalBars; bar++) {
    const section = getSectionForBar(bar);
    if (section === 'transform') continue;

    const mustHit = isPlayerBar(bar, section);
    const inPhase2 = bar >= 69;
    const isIntenseSection =
      section === 'chorus1' ||
      section === 'chorus2' ||
      section === 'p2_awaken' ||
      section === 'p2_assault' ||
      section === 'final_chorus';

    const params = getSectionDensityThreshold(section, difficulty);
    const side = mustHit ? laneState.player : laneState.opp;

    // Pick musical contour bank matching the section
    const contour =
      section === 'verse1' || section === 'verse2' || section === 'verse3'
        ? RAP_FLOW_BANKS[bar % RAP_FLOW_BANKS.length]
        : isIntenseSection && difficulty !== 'normal'
          ? STREAM_BANKS[bar % STREAM_BANKS.length]
          : GROOVE_BANKS[bar % GROOVE_BANKS.length];

    // Special dramatic breather at end of bars before huge drops (human playability!)
    const isPreDropBar = bar === 28 || bar === 57 || bar === 65 || bar === 86;

    // Determine whether this bar launches an explicit rapid trill motif (hard / fuck you)
    const useTrill =
      params.allowTrills &&
      ((difficulty === 'fuck you' && inPhase2 && bar % 4 === 1) ||
        (difficulty === 'hard' && section === 'final_chorus' && bar % 4 === 2));
    const trillPair: [Direction, Direction] = bar % 2 === 0 ? [0, 1] : [2, 3];

    // Determine whether this bar uses a short controlled 3-hit jack accent ("fuck you" Phase 2)
    const useControlledJack =
      difficulty === 'fuck you' && inPhase2 && !useTrill && bar % 5 === 2;
    const jackLane = ((bar + 1) % 4) as Direction;

    let stepCursorInContour = 0;

    for (let s = 0; s < 16; s++) {
      const globalStep = bar * 16 + s;
      const tMs = stepToTimeMs(globalStep);
      const feat = getStepFeature(globalStep);
      const isQuarter = s % 4 === 0;
      const isEighth = s % 2 === 0;
      const isOffbeat16 = !isEighth;

      // Keep final 2 beats before major drops crisp & clear so impact hits HARD
      if (isPreDropBar && s >= 14) continue;
      // Reserve a clean pair of eighths for the last left / right chord.
      if (tMs > ENDING_START_MS - 690) continue;

      // Skip odd 16ths when section doesn't allow 16th phrasing
      if (isOffbeat16 && !params.allow16ths) continue;
      if (isOffbeat16 && difficulty === 'normal' && (s < 8 || s > 12)) continue;
      if (isOffbeat16 && difficulty === 'hard' && !inPhase2 && feat.combined < 0.45) continue;

      // Check real MP3 energy at this exact 16th-note position!
      // Quarter notes always feel grounded when RMS is active; offbeats trigger from actual audio transients.
      let shouldHit = false;
      if (isQuarter) {
        shouldHit = feat.rms > 0.20 || feat.combined > params.threshold * 0.65;
      } else if (isEighth) {
        shouldHit =
          feat.combined >= params.threshold ||
          feat.mid >= params.threshold * 1.05 ||
          feat.high >= params.threshold * 1.1;
      } else {
        // 16th-note subdivision: driven by real sharp transients OR relentless Phase 2 "fuck you" streams
        const transientTrigger =
          Math.max(feat.mid, feat.high, feat.low * 0.9) >= params.threshold * 1.18;
        const streamTrigger =
          difficulty === 'fuck you' &&
          inPhase2 &&
          (section === 'p2_awaken' ? s < 8 : s < 14);
        const hardBurstTrigger =
          difficulty === 'hard' &&
          inPhase2 &&
          (section === 'final_chorus' ? s >= 6 && s < 14 : s >= 8 && s < 12) &&
          feat.combined >= 0.14;
        shouldHit = transientTrigger || streamTrigger || hardBurstTrigger;
      }

      // Normal stays approachable: cap continuous 8th runs slightly in Phase 1
      if (difficulty === 'normal' && !inPhase2 && isEighth && !isQuarter && s % 4 === 2 && feat.combined < 0.44) {
        shouldHit = false;
      }

      if (!shouldHit) continue;

      // Choose lane smoothly
      let lane: Direction;
      if (useTrill && s >= 4 && s <= 9) {
        lane = trillPair[s % 2];
      } else if (useControlledJack && (s === 0 || s === 2 || s === 4)) {
        lane = jackLane;
      } else {
        lane = contour[stepCursorInContour % contour.length];
        stepCursorInContour++;

        // Modulate lane by frequency band so low kicks pull down/left and vocal/snare spikes pull up/right
        if (feat.high > feat.low + 0.35 && lane < 2 && pickHash(globalStep) > 0.45) {
          lane = (lane + 2) as Direction;
        } else if (feat.low > feat.mid + 0.35 && lane > 1 && pickHash(globalStep + 9) > 0.55) {
          lane = (lane - 2) as Direction;
        }
      }

      // Strictly cap same-lane consecutive repeats at 3 max (prevents impossible jack spam!)
      if (lane === side.lastLane) {
        if (side.repeatCount >= (difficulty === 'fuck you' ? 3 : 2)) {
          lane = ((lane + (globalStep % 2 === 0 ? 1 : 3)) % 4) as Direction;
          side.repeatCount = 1;
        } else {
          side.repeatCount += 1;
        }
      } else {
        side.repeatCount = 1;
      }
      side.lastLane = lane;

      // Expressive sustain tails on strong low/mid downbeats when the next step is open
      let sustainMs = 0;
      const nextFeat = getStepFeature(globalStep + 1);
      const nextNextFeat = getStepFeature(globalStep + 2);
      if (
        isQuarter &&
        !useTrill &&
        s <= 12 &&
        nextFeat.combined < 0.48 &&
        nextNextFeat.combined < 0.49 &&
        !(difficulty === 'fuck you' && inPhase2)
      ) {
        sustainMs = Math.round(STEP_MS * (s === 12 || !params.allow16ths ? 3 : 2));
      }

      addSafeNote(tMs, lane, mustHit, sustainMs);

      // Doubles / Jumps on strong audio accents (downbeat kicks, snare cracks, chorus screams!)
      const strongAccent = feat.low >= 0.62 || feat.mid >= 0.65 || feat.high >= 0.68;
      if (
        params.allowJumps &&
        isEighth &&
        strongAccent &&
        !useTrill &&
        pickHash(globalStep * 3.1 + (difficulty === 'fuck you' ? 7 : 1)) < params.jumpProb
      ) {
        const chordOffset = feat.high > feat.low ? 3 : 2;
        const secondLane = ((lane + chordOffset) % 4) as Direction;
        addSafeNote(tMs, secondLane, mustHit, 0);
      }
    }

    // Companion opponent notes during Phase 2 player bars keep Mayhem singing & fuel authentic health drain!
    if (inPhase2 && mustHit) {
      const oppBeats =
        difficulty === 'fuck you' ? [0, 4, 8, 12] : difficulty === 'hard' ? [0, 6, 12] : [0, 8];
      for (const s of oppBeats) {
        const tMs = stepToTimeMs(bar * 16 + s);
        const oppLane = ((bar + Math.floor(s / 4)) % 4) as Direction;
        addSafeNote(tMs, oppLane, false, 0);
      }
    }

    // Carefully placed CROWN NOTES in Phase 2 (player bars only, never colliding, >=1100ms telegraph!)
    const shouldPlaceCrown =
      inPhase2 &&
      bar > 69 &&
      mustHit &&
      (difficulty === 'fuck you'
        ? bar % 2 === 0 || bar % 3 === 1
        : difficulty === 'hard'
          ? bar % 3 === 0
          : bar % 5 === 0);

    if (shouldPlaceCrown) {
      // Pick the most dramatic beat slot (beat 2 or 3) inside the bar
      const crownStep = bar * 16 + (bar % 2 === 0 ? 6 : 10);
      const crownTime = stepToTimeMs(crownStep);
      const existingInWindow = notes.filter(
        (n) =>
          n.mustHit &&
          n.kind === 'normal' &&
          (Math.abs(n.timeMs - crownTime) < 165 ||
            (n.sustainMs > 0 && n.timeMs <= crownTime && n.timeMs + n.sustainMs >= crownTime - 120))
      );
      const blockedLanes = new Set<Direction>(existingInWindow.map((n) => n.lane));
      // Prefer outer/dramatic free lanes so the player clearly sees the glowing hazard
      const laneOrder: Direction[] = [3, 0, 2, 1];
      const freeLane = laneOrder.find((l) => !blockedLanes.has(l));
      if (freeLane !== undefined) {
        addSafeNote(crownTime, freeLane, true, 0, 'crown', 1150);
      }
    }
  }

  // Final climax chord slam right before the rooftop collapse at 231.8s!
  const finaleTime = stepToTimeMs(1634);
  addSafeNote(finaleTime, 0, true, 0);
  addSafeNote(finaleTime, 3, true, 0);
  addSafeNote(finaleTime, 1, false, 0);
  addSafeNote(finaleTime, 2, false, 0);

  // Sort deterministically
  notes.sort((a, b) => a.timeMs - b.timeMs || Number(a.mustHit) - Number(b.mustHit) || a.lane - b.lane);

  // Sanitize sustain tails so a sustain NEVER runs into the next note on the same lane or into a Crown Note!
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.sustainMs <= 0) continue;
    let maxEnd = Math.min(n.timeMs + n.sustainMs, ENDING_START_MS - 350);
    if (n.timeMs < TRANSFORMATION_START_MS) {
      maxEnd = Math.min(maxEnd, TRANSFORMATION_START_MS - 320);
    }
    for (let j = i + 1; j < notes.length; j++) {
      const next = notes[j];
      if (next.mustHit !== n.mustHit) continue;
      if (next.timeMs > maxEnd + 130) break;
      if (next.lane === n.lane || (next.kind === 'crown' && n.mustHit)) {
        maxEnd = Math.min(maxEnd, next.timeMs - 130);
      }
    }
    const clamped = maxEnd - n.timeMs;
    n.sustainMs = clamped >= 120 ? Math.round(clamped) : 0;
  }

  return notes;
}

/**
 * Generates an authentic Kade Engine 1.5.4 SwagSong JSON chart payload.
 * Drop directly into assets/data/hypocritical/hypocritical-<diff>.json
 */
export function toKadeEngineJson(difficulty: Difficulty): string {
  const notes = buildHypocriticalChart(difficulty);
  const maxTime = notes.length > 0 ? notes[notes.length - 1].timeMs : ENDING_START_MS;
  const sectionCount = Math.ceil((maxTime - SONG_BEAT_OFFSET_MS) / BAR_MS) + 1;

  const sections = Array.from({ length: sectionCount }, (_, idx) => {
    const start = SONG_BEAT_OFFSET_MS + idx * BAR_MS;
    const end = start + BAR_MS;
    const secNotes = notes.filter((n) => n.timeMs >= start && n.timeMs < end);
    const mustHitSection =
      secNotes.length > 0
        ? secNotes.filter((n) => n.mustHit).length >= secNotes.length / 2
        : isPlayerBar(idx, getSectionForBar(idx));

    // Kade Engine SwagSong convention:
    // mustHitSection true -> 0..3 BF, 4..7 Opponent
    // mustHitSection false -> 0..3 Opponent, 4..7 BF
    const sectionNotes = secNotes.map((n) => {
      const encodedLane = mustHitSection === n.mustHit ? n.lane : n.lane + 4;
      if (n.kind === 'crown') {
        return [n.timeMs, encodedLane, 0, 'crown'];
      }
      return [n.timeMs, encodedLane, n.sustainMs];
    });

    return {
      lengthInSteps: 16,
      bpm: SONG_BPM,
      changeBPM: false,
      mustHitSection,
      sectionNotes,
      typeOfSection: 0,
      altAnim: start >= TRANSFORMATION_END_MS,
    };
  });

  const payload = {
    song: {
      song: 'Hypocritical',
      notes: sections,
      bpm: SONG_BPM,
      needsVoices: false, // Original Methods of Mayhem recording kept completely untouched!
      player1: 'bf',
      player2: 'mayhem',
      player3: null,
      gfVersion: 'gf',
      stage: 'rooftop',
      speed: DIFFICULTY_CONFIGS[difficulty].scrollSpeed,
      validScore: true,
      noteStyle: 'normal',
      mania: 0, // Strictly 4-key throughout the entire song!
      difficultyName: difficulty,
      kadeEngineVersion: '1.5.4',
      modMetadata: {
        difficultySlug: slugifyDifficulty(difficulty),
        beatOffsetMs: SONG_BEAT_OFFSET_MS,
        transformationAtMs: TRANSFORMATION_START_MS,
        transformationEndMs: TRANSFORMATION_END_MS,
        endingAtMs: ENDING_START_MS,
        audioSource: 'Methods of Mayhem - Hypocritical (1999, DSP-analyzed 106 BPM)',
      },
    },
  };

  return JSON.stringify(payload, null, 2);
}
