// The screenshot scenes behind ?shot=fight|clash|special|ko (with &seed=N). Each one
// plays the real rules forward from a fresh match with a scripted input timeline —
// no hand-placed poses — so the frame is what a real game looks like, and the same
// seed always gives the same frame. The driver hunts for the exact moment a blow
// lands (or a round ends) and freezes there, inside hitstop, so sparks are visible.
//
// Timelines are per-frame input functions: `script(frame)` returns [p1, p2].
// A fighter walks toward the other until in range, then attacks on a fixed rhythm.

import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function blank() {
  return { move: 0, jump: false, block: false, jab: false, heavy: false, upper: false, special: false, tapDir: 0 };
}

function toward(a, b) {
  return a.x < b.x ? 1 : -1;
}

/** Walk toward the opponent until inside `range`, then stand. */
function approach(a, b, range) {
  const input = blank();
  if (Math.abs(a.x - b.x) > range) input.move = toward(a, b);
  return input;
}

/** One attack press on the frames where (frame % period) === offset. */
function strike(input, frame, period, offset, kind) {
  if (frame % period === offset) input[kind] = true;
  return input;
}

/**
 * Step the match with `script` until `stop` returns true or `maxFrames` passes.
 * Returns the events of the stopping step.
 */
function drive(match, script, stop, maxFrames) {
  let events = 0;
  for (let frame = 0; frame < maxFrames; frame += 1) {
    events = match.step(script(frame));
    if (stop(match, events, frame)) break;
  }
  return events;
}

/** Skip the intro so the fight is already running. */
function skipIntro(match) {
  drive(match, () => [blank(), blank()], (m) => m.state.phase === PHASE_FIGHT, 200);
}

/** Fight scene: both close to heavy range (~130) and trade roundhouses; freeze the frame a heavy lands. */
function stageFight(match) {
  skipIntro(match);
  const script = (frame) => {
    const [a, b] = match.fighters;
    // Fight at heavy range, not in a clinch: both stop at ~130, so the frozen
    // frame has a full body-width of air between the two fighters and each
    // reads on its own. (The old 95 range put every hit at 58-95, where the
    // bigger sprites overlap into one blob.)
    const p1 = approach(a, b, 130);
    const p2 = approach(b, a, 130);
    if (Math.abs(a.x - b.x) <= 135) {
      strike(p1, frame, 47, 0, 'jab');
      strike(p1, frame, 47, 23, 'heavy');
      strike(p2, frame, 53, 9, 'jab');
      strike(p2, frame, 53, 31, 'heavy');
      if (frame % 211 === 100) p2.block = true;
    }
    return [p1, p2];
  };
  // A heavy lands at the range the fighters stand at (~130); a floor of 115
  // keeps the frame separated while still firing on the first exchanges.
  drive(match, script, (m, events) => (events & 1) !== 0 && m.state.phase === PHASE_FIGHT && (m.fighters[0].hp + m.fighters[1].hp) <= 140 && Math.abs(m.fighters[0].x - m.fighters[1].x) >= 115, 60 * 30);
  // Step a few frames inside hitstop: the fighters stay frozen, but the spark
  // burst spreads from a dot into a starburst at the point of impact.
  for (let i = 0; i < 3; i += 1) match.step([blank(), blank()]);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Clash scene: both heavies at once at heavy range; freeze on the double hit. */
function stageClash(match) {
  skipIntro(match);
  const script = (frame) => {
    const [a, b] = match.fighters;
    const p1 = approach(a, b, 130);
    const p2 = approach(b, a, 130);
    if (Math.abs(a.x - b.x) <= 135) {
      strike(p1, frame, 40, 0, 'heavy');
      strike(p2, frame, 40, 2, 'heavy');
      strike(p1, frame, 40, 20, 'jab');
      strike(p2, frame, 40, 22, 'jab');
    }
    return [p1, p2];
  };
  // Same floor as the fight shot: the roundhouses meet at ~130, limbs extended
  // toward each other with the spark between them.
  drive(match, script, (m, events) => (events & 1) !== 0 && m.fighters[0].hp < 100 && m.fighters[1].hp < 100 && (m.fighters[0].hp + m.fighters[1].hp) <= 176 && Math.abs(m.fighters[0].x - m.fighters[1].x) >= 115, 60 * 30);
  // Let the impact starburst spread inside hitstop, as in the fight shot.
  for (let i = 0; i < 3; i += 1) match.step([blank(), blank()]);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Special scene: Kara fires her ember wave while Rin answers with a tide surge. */
function stageSpecial(match) {
  skipIntro(match);
  const script = (frame) => {
    const [a, b] = match.fighters;
    // Stand far apart (420) so both waves have room to fly: at the old 260
    // Kara's wave hit before Rin's had even left, and the frame showed one
    // small dot instead of the two specials crossing.
    const p1 = approach(a, b, 420);
    const p2 = approach(b, a, 420);
    if (frame === 150) p1.special = true;
    if (frame === 168) p2.special = true;
    if (frame > 170) {
      strike(p1, frame, 50, 0, 'jab');
      strike(p2, frame, 50, 25, 'jab');
    }
    return [p1, p2];
  };
  // Give both fighters a full meter so the specials can actually fire.
  match.fighters[0].meter = 100;
  match.fighters[1].meter = 100;
  // Freeze once BOTH waves are in the air, then let them travel a few frames
  // so the ember wave and the tide surge cross near the middle of the roof,
  // with the EMBER WAVE! callout still up.
  drive(match, script, (m) => m.projectiles.shots.filter((s) => s.active).length >= 2, 60 * 8);
  for (let i = 0; i < 3; i += 1) match.step([blank(), blank()]);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** KO scene: Rin never blocks; Kara finishes round 1. Freeze on the K.O. banner. */
function stageKo(match) {
  skipIntro(match);
  const script = (frame) => {
    const [a, b] = match.fighters;
    // Finish at heavy range (130), not in a clinch: the loser falls a full
    // body-width from the winner, so the K.O. frame shows both fighters
    // instead of the winner standing on the loser's head.
    const p1 = approach(a, b, 130);
    if (Math.abs(a.x - b.x) <= 130) {
      strike(p1, frame, 41, 0, 'heavy');
      strike(p1, frame, 41, 20, 'jab');
      strike(p1, frame, 82, 41, 'upper');
    }
    const p2 = approach(b, a, 400);
    return [p1, p2];
  };
  drive(match, script, (m) => m.state.phase === PHASE_ROUND_END || m.state.phase === PHASE_MATCH_END, 60 * 55);
  // The K.O. banner over the fallen fighter and the round winner's pose — no panel.
  return { screen: SCREEN_PLAY, best: 1 };
}

/**
 * Set `match` to the named scene (fight, clash, special or ko; any other name is the
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, match) {
  match.resetMatch();
  if (name === 'fight') return stageFight(match);
  if (name === 'clash') return stageClash(match);
  if (name === 'special') return stageSpecial(match);
  if (name === 'ko') return stageKo(match);
  for (let index = 0; index < 3 / STEP; index += 1) match.step([blank(), blank()]);
  return { screen: SCREEN_TITLE, best: 0 };
}
