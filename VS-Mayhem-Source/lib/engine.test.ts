import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENDING_START_MS,
  HEALTH_DRAIN_CRITICAL_FLOOR,
  JUDGMENT_WINDOWS,
  SAFE_ZONE_OFFSET_MS,
  SONG_BEAT_OFFSET_MS,
  SONG_BPM,
  SONG_DURATION_MS,
  TRANSFORMATION_END_MS,
  TRANSFORMATION_START_MS,
  applyCrownNoteHit,
  applyPhase2HealthDrain,
  calculateKadeAccuracy,
  calculateKadeRank,
  getSongPhase,
  isCrownNoteIgnorable,
  judgeTimingMs,
  slugifyDifficulty,
} from './engine';
import { buildHypocriticalChart, toKadeEngineJson } from './charts';

test('Real Hypocritical audio timing metadata matches DSP analysis', () => {
  assert.equal(SONG_BPM, 106);
  assert.equal(SONG_BEAT_OFFSET_MS, 120);
  assert.equal(SONG_DURATION_MS, 235_440);
  assert.equal(TRANSFORMATION_START_MS, 150_000);
  assert.equal(TRANSFORMATION_END_MS, 156_300);
  assert.equal(ENDING_START_MS, 231_800);
});

test('Kade Engine 1.5.4 safeZoneOffset and timing windows match spec', () => {
  assert.ok(Math.abs(SAFE_ZONE_OFFSET_MS - 166.6667) < 0.01);
  assert.equal(judgeTimingMs(0), 'SICK');
  assert.equal(judgeTimingMs(-JUDGMENT_WINDOWS.SICK), 'SICK');
  assert.equal(judgeTimingMs(JUDGMENT_WINDOWS.SICK + 1), 'GOOD');
  assert.equal(judgeTimingMs(JUDGMENT_WINDOWS.GOOD), 'GOOD');
  assert.equal(judgeTimingMs(JUDGMENT_WINDOWS.BAD), 'BAD');
  assert.equal(judgeTimingMs(150), 'SHIT');
  assert.equal(judgeTimingMs(200), null);
});

test('Wife3-based accuracy and rank grading compute accurately', () => {
  assert.equal(calculateKadeAccuracy({ sick: 0, good: 0, bad: 0, shit: 0, miss: 0 }), 100);
  const allSick = calculateKadeAccuracy({ sick: 50, good: 0, bad: 0, shit: 0, miss: 0 });
  assert.equal(allSick, 100);
  assert.equal(calculateKadeRank(allSick, 0), 'S+');

  const mixed = calculateKadeAccuracy({ sick: 40, good: 10, bad: 0, shit: 0, miss: 2 });
  assert.ok(mixed > 88 && mixed < 96);
  assert.equal(calculateKadeRank(mixed, 2), 'A');
});

test('Crown Notes are ignorable and instant-death on fuck you', () => {
  assert.equal(isCrownNoteIgnorable('crown'), true);
  assert.equal(isCrownNoteIgnorable('normal'), false);

  const normalHit = applyCrownNoteHit(1.0, 'normal');
  assert.equal(normalHit.fatal, false);
  assert.ok(normalHit.health < 1.0 && normalHit.health > 0);

  const hardHit = applyCrownNoteHit(1.0, 'hard');
  assert.equal(hardHit.fatal, false);
  assert.ok(hardHit.health < normalHit.health);

  const fuckYouHit = applyCrownNoteHit(2.0, 'fuck you');
  assert.equal(fuckYouHit.fatal, true);
  assert.equal(fuckYouHit.health, 0);
});

test('Phase 2 health drain never triggers before 2:30 transformation and respects critical floor', () => {
  assert.equal(applyPhase2HealthDrain(1.0, 'fuck you', 60_000), 1.0);
  assert.equal(applyPhase2HealthDrain(1.0, 'fuck you', TRANSFORMATION_START_MS + 1000), 1.0);
  const drained = applyPhase2HealthDrain(1.0, 'fuck you', TRANSFORMATION_END_MS + 10_000);
  assert.ok(drained < 1.0);

  let hp = 0.15;
  for (let i = 0; i < 40; i++) {
    hp = applyPhase2HealthDrain(hp, 'fuck you', TRANSFORMATION_END_MS + 45_000);
  }
  assert.equal(hp, HEALTH_DRAIN_CRITICAL_FLOOR);
});

test('Song phases transition accurately across the 3:55.44 song', () => {
  assert.equal(getSongPhase(0), 'phase1');
  assert.equal(getSongPhase(115_000), 'foreshadow');
  assert.equal(getSongPhase(150_000), 'transform');
  assert.equal(getSongPhase(156_500), 'phase2');
  assert.equal(getSongPhase(232_000), 'ending');
});

test('DSP-driven charts scale complexity, keep 4-key lanes, clear 2:30 blackout, and avoid crown+sustain overlaps', () => {
  const counts: Record<string, number> = {};

  for (const diff of ['normal', 'hard', 'fuck you'] as const) {
    const chart = buildHypocriticalChart(diff);
    counts[diff] = chart.length;
    assert.ok(chart.length > 350, `${diff} should have substantial DSP-synced notes`);

    const p1Player = chart.filter((n) => n.mustHit && n.timeMs < TRANSFORMATION_START_MS && n.kind === 'normal');
    const p2Player = chart.filter((n) => n.mustHit && n.timeMs >= TRANSFORMATION_END_MS && n.kind === 'normal');
    const p1Nps = p1Player.length / (TRANSFORMATION_START_MS / 1000);
    const p2Nps = p2Player.length / ((ENDING_START_MS - TRANSFORMATION_END_MS) / 1000);
    assert.ok(p2Nps > p1Nps, `${diff} Phase 2 NPS (${p2Nps.toFixed(2)}) must exceed Phase 1 (${p1Nps.toFixed(2)})`);

    const crownNotes = chart.filter((n) => n.kind === 'crown');
    assert.ok(crownNotes.length >= 3, `${diff} should contain Crown Notes in Phase 2`);

    // Check max jack length <= 3 on same lane within tight spacing
    for (const mustHit of [true, false]) {
      const side = chart.filter((n) => n.mustHit === mustHit && n.kind === 'normal');
      let lastLane = -1;
      let lastTime = -9999;
      let streak = 0;
      for (const n of side) {
        if (n.lane === lastLane && n.timeMs - lastTime <= 340) {
          streak++;
          assert.ok(streak <= 3, `${diff} exceeded max controlled jack of 3 on lane ${n.lane} at ${n.timeMs}ms`);
        } else {
          streak = 1;
        }
        lastLane = n.lane;
        lastTime = n.timeMs;
      }
    }

    for (const n of chart) {
      assert.ok(n.lane >= 0 && n.lane <= 3, 'Strictly 4-key gameplay');
      assert.ok(
        n.timeMs < TRANSFORMATION_START_MS - 250 || n.timeMs >= TRANSFORMATION_END_MS + 350,
        'No notes inside transformation blackout'
      );
      assert.ok(n.timeMs < ENDING_START_MS - 250, 'No notes past rooftop collapse start');
    }

    for (const cn of crownNotes) {
      assert.ok(cn.timeMs >= TRANSFORMATION_END_MS, 'Crown Notes appear in Phase 2');
      assert.equal(cn.mustHit, true);
      assert.ok((cn.warnLeadMs ?? 0) >= 1000, 'Crown Notes include telegraph warning');
      const overlap = chart.find(
        (other) =>
          other.mustHit &&
          other.kind === 'normal' &&
          ((other.lane === cn.lane && Math.abs(other.timeMs - cn.timeMs) < 150) ||
            (other.sustainMs > 0 &&
              other.timeMs <= cn.timeMs &&
              other.timeMs + other.sustainMs >= cn.timeMs - 100))
      );
      assert.equal(overlap, undefined, `Crown note on ${diff} at ${cn.timeMs}ms must not collide or overlap sustain`);
    }
  }

  assert.ok(counts['hard'] > counts['normal'], `hard (${counts['hard']}) should be denser than normal (${counts['normal']})`);
  assert.ok(counts['fuck you'] > counts['hard'], `fuck you (${counts['fuck you']}) should be denser than hard (${counts['hard']})`);
});

test('Kade Engine JSON export formats SwagSong cleanly with zero old name references', () => {
  assert.equal(slugifyDifficulty('fuck you'), 'fuck-you');
  const json = toKadeEngineJson('fuck you');
  assert.equal(/\bgrin\b/i.test(json), false, 'No references to previous character name');
  const parsed = JSON.parse(json);
  assert.equal(parsed.song.song, 'Hypocritical');
  assert.equal(parsed.song.bpm, 106);
  assert.equal(parsed.song.needsVoices, false);
  assert.equal(parsed.song.mania, 0);
  assert.equal(parsed.song.difficultyName, 'fuck you');
  assert.equal(parsed.song.kadeEngineVersion, '1.5.4');
  assert.ok(Array.isArray(parsed.song.notes) && parsed.song.notes.length >= 100);
});
