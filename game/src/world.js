// The match: two fighters, rounds, the timer, hit resolution, projectiles, sparks and
// hitstop. No drawing and no browser in it — step() advances one fixed step and returns
// what happened as bit flags, so the caller can play sounds without the world knowing
// about screens. Sparks and dust are cosmetic particles driven by the same seeded RNG
// as the rest of the match, so a fixed seed replays exactly.
//
// Round flow: intro ("ROUND N" -> "FIGHT!") -> fight -> round end ("K.O.!" or
// "TIME UP!") -> next round or match end (winner poses, "KARA WINS").

import { FIELD, MOVES, PROJECTILE, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { createFighter } from './fighter.js';
import { createProjectiles } from './projectiles.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_SPECIAL = 16;
export const EVENT_COUNTER = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_FRAMES = 110;
const ROUND_END_FRAMES = 150;
const MATCH_END_FRAMES = 260;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function blankInput() {
  return { move: 0, jump: false, block: false, jab: false, heavy: false, upper: false, special: false, tapDir: 0 };
}

export function createMatch(random, defA, defB) {
  const fighters = [
    createFighter(defA, FIELD.width * 0.32, 1),
    createFighter(defB, FIELD.width * 0.68, -1),
  ];
  const projectiles = createProjectiles();
  const sparks = [];
  const dust = [];
  const state = {
    phase: PHASE_INTRO,
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    timerFrames: 0,
    hitstop: 0,
    shake: 0,
    banner: 'ROUND 1',
    bannerSub: 'First to 2 rounds',
    winner: null,
    roundWinner: null,
    counterText: '',
    counterT: 0,
  };

  function resetRound() {
    fighters[0].x = FIELD.width * 0.32;
    fighters[1].x = FIELD.width * 0.68;
    for (const fighter of fighters) {
      fighter.y = FIELD.groundY;
      fighter.vx = 0;
      fighter.vy = 0;
      fighter.air = false;
      fighter.hp = 100;
      fighter.meter = fighter.roundsWon > 0 ? 25 : 0;
      fighter.setState('idle');
      fighter.move = null;
    }
    projectiles.clear();
    sparks.length = 0;
    dust.length = 0;
    state.timer = ROUND_TIME;
    state.timerFrames = 0;
    state.hitstop = 0;
    state.shake = 0;
    state.banner = `ROUND ${state.round}`;
    state.bannerSub = 'First to 2 rounds';
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.roundWinner = null;
    state.counterText = '';
    state.counterT = 0;
  }

  function resetMatch() {
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    state.round = 1;
    state.winner = null;
    resetRound();
  }

  function addSpark(x, y, color, big) {
    const count = big ? 32 : 8;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = (big ? 460 : 220) * (0.4 + random() * 0.8);
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 0.22 + random() * 0.22, max: 0.44, color, size: 2 + random() * (big ? 13 : 3) });
    }
    if (sparks.length > 120) sparks.splice(0, sparks.length - 120);
  }

  function addDust(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      dust.push({ x: x + (random() - 0.5) * 40, y: y - random() * 6, vx: (random() - 0.5) * 90, vy: -20 - random() * 50, life: 0.4 + random() * 0.3, max: 0.7, size: 3 + random() * 4 });
    }
    if (dust.length > 80) dust.splice(0, dust.length - 80);
  }

  /** Resolve one attacker's active hitbox against the other fighter. */
  function resolveAttack(attacker, defender, events) {
    const box = attacker.attackBox();
    if (!box || attacker.moveHit) return events;
    if (attacker.move === 'special') return events;
    const body = defender.bodyBox();
    if (!overlaps(box, body)) return events;
    const move = MOVES[attacker.move];
    attacker.moveHit = true;
    const hitX = defender.facing > 0 ? body.x : body.x + body.width;
    const hitY = box.y + box.height / 2;
    const blocking = (defender.state === 'block' || defender.state === 'blockstun')
      && Math.sign(defender.facing) === -Math.sign(attacker.facing);
    const counter = ['idle', 'walk', 'jab', 'heavy', 'upper', 'special'].includes(defender.state) && defender.stateT <= 6;
    if (blocking) {
      defender.takeBlock(PROJECTILE.chip, move.pushback, move.blockstun);
      // A blocked blow bursts cyan, not a pinprick: the block has to read.
      addSpark(hitX, hitY, '#7fe3ff', true);
      state.hitstop = Math.max(state.hitstop, 2);
      state.shake = Math.max(state.shake, 3);
      return events | EVENT_BLOCK;
    }
    const damage = counter ? Math.round(move.damage * 1.25) : move.damage;
    defender.takeHit(damage, attacker.facing * move.pushback, move.hitstun, move.launch ?? 0);
    attacker.gainMeter(move.meter);
    defender.gainMeter(3);
    addSpark(hitX, hitY, attacker.def.glow, move.damage >= 10);
    state.hitstop = Math.max(state.hitstop, move.hitstop);
    state.shake = Math.max(state.shake, move.damage >= 10 ? 9 : 5);
    if (counter) {
      state.counterText = 'COUNTER!';
      state.counterT = 45;
      return events | EVENT_HIT | EVENT_COUNTER;
    }
    return events | EVENT_HIT;
  }

  /** Resolve live projectiles against the fighter they do not belong to. */
  function resolveProjectiles(events) {
    for (const shot of projectiles.shots) {
      if (!shot.active) continue;
      const target = fighters[1 - shot.owner];
      const body = target.bodyBox();
      if (!overlaps(projectiles.box(shot), body)) continue;
      shot.active = false;
      const blocking = (target.state === 'block' || target.state === 'blockstun')
        && Math.sign(target.facing) === -Math.sign(shot.vx);
      const hitX = shot.x;
      const hitY = shot.y;
      if (blocking) {
        target.takeBlock(PROJECTILE.chip, 90, 10);
        addSpark(hitX, hitY, '#7fe3ff', true);
        state.hitstop = Math.max(state.hitstop, 2);
        events |= EVENT_BLOCK;
      } else {
        target.takeHit(PROJECTILE.damage, Math.sign(shot.vx) * 130, 14, 0);
        fighters[shot.owner].gainMeter(6);
        addSpark(hitX, hitY, fighters[shot.owner].def.glow, true);
        state.hitstop = Math.max(state.hitstop, PROJECTILE ? 5 : 5);
        state.shake = Math.max(state.shake, 6);
        events |= EVENT_HIT;
      }
    }
    return events;
  }

  function endRound(winnerIndex, reason) {
    state.roundWinner = winnerIndex;
    // A stale COUNTER! must never sit over the K.O. banner: the round is
    // over, so the callout slot is cleared with it.
    state.counterText = '';
    state.counterT = 0;
    if (winnerIndex !== null) fighters[winnerIndex].roundsWon += 1;
    const winner = winnerIndex === null ? null : fighters[winnerIndex];
    if (winnerIndex !== null && winner.roundsWon >= ROUNDS_TO_WIN) {
      state.winner = winnerIndex;
      state.phase = PHASE_MATCH_END;
      state.phaseT = 0;
      state.banner = `${winner.def.name} WINS`;
      state.bannerSub = winner.def.title;
      winner.setState('win');
      const loser = fighters[1 - winnerIndex];
      if (loser.state !== 'ko') loser.setState('ko');
    } else {
      state.phase = PHASE_ROUND_END;
      state.phaseT = 0;
      state.banner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
      state.bannerSub = winnerIndex === null ? 'Draw round — replayed' : `${winner.def.name} takes round ${state.round}`;
      if (winnerIndex !== null) winner.setState('win');
    }
    return EVENT_KO | EVENT_ROUND;
  }

  /**
   * One fixed step. `inputs` is [p1, p2] live input; during intro/round-end the
   * fighters idle. Returns EVENT_* flags for sounds and announcements.
   */
  function step(inputs) {
    let events = 0;
    state.phaseT += 1;
    if (state.counterT > 0) state.counterT -= 1;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.6);

    // Particles always animate, even through hitstop, so a frozen hit still sparkles.
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
      s.vy += 500 * STEP;
      s.life -= STEP;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const d = dust[i];
      d.x += d.vx * STEP;
      d.y += d.vy * STEP;
      d.life -= STEP;
      if (d.life <= 0) dust.splice(i, 1);
    }

    if (state.hitstop > 0) {
      state.hitstop -= 1;
      return events;
    }

    switch (state.phase) {
      case PHASE_INTRO: {
        fighters[0].update(blankInput(), STEP);
        fighters[1].update(blankInput(), STEP);
        if (state.phaseT === 55) state.banner = 'FIGHT!';
        if (state.phaseT >= INTRO_FRAMES) {
          state.phase = PHASE_FIGHT;
          state.phaseT = 0;
          state.banner = '';
        }
        break;
      }
      case PHASE_FIGHT: {
        state.timerFrames += 1;
        state.timer = Math.max(0, ROUND_TIME - state.timerFrames / 60);
        fighters[0].update(inputs[0], STEP);
        fighters[1].update(inputs[1], STEP);

        // Face each other, and keep the fighters from walking through one another.
        const a = fighters[0];
        const b = fighters[1];
        a.facing = a.x < b.x ? 1 : -1;
        b.facing = b.x < a.x ? 1 : -1;
        const gap = 58;
        if (Math.abs(a.x - b.x) < gap && !a.air && !b.air) {
          const mid = (a.x + b.x) / 2;
          a.x = mid - gap / 2;
          b.x = mid + gap / 2;
        }

        // Specials launch their projectile the moment the move's active frames open.
        for (let i = 0; i < 2; i += 1) {
          const f = fighters[i];
          if (f.move === 'special' && f.stateT === MOVES.special.startup && !f.moveHit) {
            f.moveHit = true;
            const px = f.x + f.facing * 70;
            projectiles.spawn(i, f.def.id, px, f.y - 96, f.facing);
            addDust(px, f.y - 20, 4);
            // Name the special on screen: the callout telegraphs which blast
            // just left the fighter's hands. Only the first of a pair claims
            // the slot, so a double special still reads as one callout.
            if (state.counterT <= 0) {
              state.counterText = i === 0 ? 'EMBER WAVE!' : 'TIDE SURGE!';
              state.counterT = 45;
            }
            events |= EVENT_SPECIAL;
          }
        }

        events = resolveAttack(a, b, events);
        events = resolveAttack(b, a, events);
        projectiles.update(STEP);
        events = resolveProjectiles(events);

        // Dust where a fighter dashes or lands.
        for (const f of fighters) {
          if (f.state === 'dash' && f.stateT === 1) addDust(f.x, f.y, 5);
        }

        if (a.hp <= 0 || b.hp <= 0) {
          events |= endRound(a.hp <= 0 && b.hp <= 0 ? null : a.hp > 0 ? 0 : 1, 'ko');
        } else if (state.timer <= 0) {
          events |= endRound(a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1, 'time');
        }
        break;
      }
      case PHASE_ROUND_END: {
        fighters[0].update(blankInput(), STEP);
        fighters[1].update(blankInput(), STEP);
        if (state.phaseT >= ROUND_END_FRAMES) {
          if (state.roundWinner === null) {
            resetRound();
          } else {
            state.round += 1;
            resetRound();
          }
        }
        break;
      }
      case PHASE_MATCH_END: {
        fighters[0].update(blankInput(), STEP);
        fighters[1].update(blankInput(), STEP);
        break;
      }
      default:
        break;
    }
    return events;
  }

  resetMatch();

  return { fighters, projectiles, sparks, dust, state, step, resetMatch, resetRound, blankInput };
}
