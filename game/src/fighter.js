// One fighter: body, stance and the move state machine. No drawing and no browser in
// here — only the rules of moving, jumping, dashing, blocking and striking. A fighter
// is a standing box (width 62, height 148) whose feet sit at y; the renderer reads
// `pose` to draw the right limbs for the current state.
//
// States: idle, walk, jump, dash, block, jab, heavy, upper, special, hit, blockstun,
// launched, ko, win. `stateT` counts frames spent in the state. Attacks resolve in
// world.js, which reads the active frames and reach from MOVES.

import { DASH_COOLDOWN, DASH_FRAMES, DASH_SPEED, FIELD, GRAVITY, JUMP_SPEED, MOVES, WALK_SPEED } from './config.js';

export const FIGHTER_WIDTH = 62;
export const FIGHTER_HEIGHT = 148;

const ATTACK_STATE = { jab: 'jab', heavy: 'heavy', upper: 'upper', special: 'special' };

/** Frames after a direction tap that still count as the second tap of a dash. */
const DASH_TAP_WINDOW = 14;

/**
 * A fighter's live input for one step: move -1/0/1, jump/block booleans, and one-shot
 * attack presses (jab/heavy/upper/special). `tapDir` is -1/1 on the frame a direction
 * key is first pressed, for double-tap dashing.
 */
export function createFighter(def, x, facing) {
  const fighter = {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    roundsWon: 0,
    state: 'idle',
    stateT: 0,
    move: null,
    moveHit: false,
    air: false,
    dashCooldown: 0,
    lastTapDir: 0,
    lastTapT: -999,
    walkPhase: 0,
    idlePhase: 0,
    frame: 0,
  };

  function setState(state) {
    fighter.state = state;
    fighter.stateT = 0;
  }

  /** Start a move if the fighter is free to act; returns true when it started. */
  function startMove(name) {
    const move = MOVES[name];
    if (fighter.state === 'ko' || fighter.state === 'win') return false;
    if (fighter.air && name !== 'upper') return false;
    if (!['idle', 'walk', 'block', 'jump'].includes(fighter.state)) return false;
    if (name === 'special' && fighter.meter < move.cost) return false;
    if (name === 'special') fighter.meter -= move.cost;
    fighter.move = name;
    fighter.moveHit = false;
    fighter.vx = 0;
    setState(ATTACK_STATE[name]);
    return true;
  }

  function startDash(direction) {
    if (fighter.state === 'ko' || fighter.state === 'win') return false;
    if (fighter.air) return false;
    if (!['idle', 'walk', 'block'].includes(fighter.state)) return false;
    if (fighter.dashCooldown > 0) return false;
    fighter.dashCooldown = DASH_COOLDOWN + DASH_FRAMES;
    fighter.vx = direction * DASH_SPEED;
    setState('dash');
    return true;
  }

  function takeHit(damage, pushback, stun, launch) {
    if (fighter.state === 'ko') return;
    fighter.hp = Math.max(0, fighter.hp - damage);
    fighter.vx = pushback;
    fighter.move = null;
    if (launch) {
      fighter.vy = -launch;
      fighter.air = true;
      setState('launched');
    } else {
      setState('hit');
    }
    fighter.stateT = 0;
    fighter.stun = stun;
    if (fighter.hp <= 0) {
      setState('ko');
      fighter.vx = pushback * 0.4;
    }
  }

  function takeBlock(chip, pushback, stun) {
    if (fighter.state === 'ko') return;
    fighter.hp = Math.max(0, fighter.hp - chip);
    fighter.vx = pushback * 0.5;
    fighter.move = null;
    setState('blockstun');
    fighter.stateT = 0;
    fighter.stun = stun;
    if (fighter.hp <= 0) setState('ko');
  }

  /** Advance one fixed step. `input` is the fighter's live input for this step. */
  function update(input, step) {
    fighter.frame += 1;
    fighter.stateT += 1;
    fighter.idlePhase += 1;
    if (fighter.dashCooldown > 0) fighter.dashCooldown -= 1;

    // Double-tap dash: a second tap of the same direction inside the window dashes.
    if (input.tapDir !== 0) {
      if (input.tapDir === fighter.lastTapDir && fighter.frame - fighter.lastTapT <= DASH_TAP_WINDOW) {
        startDash(input.tapDir);
        fighter.lastTapDir = 0;
      } else {
        fighter.lastTapDir = input.tapDir;
        fighter.lastTapT = fighter.frame;
      }
    }

    const busy = ['jab', 'heavy', 'upper', 'special', 'hit', 'blockstun', 'launched', 'ko', 'win'].includes(fighter.state);
    if (!busy) {
      if (input.special) startMove('special');
      else if (input.upper) startMove('upper');
      else if (input.heavy) startMove('heavy');
      else if (input.jab) startMove('jab');
    }

    switch (fighter.state) {
      case 'idle':
      case 'walk': {
        if (input.block && !fighter.air) {
          setState('block');
          fighter.vx = 0;
          break;
        }
        if (input.jump && !fighter.air) {
          fighter.vy = -JUMP_SPEED;
          fighter.air = true;
          setState('jump');
          break;
        }
        fighter.vx = input.move * WALK_SPEED;
        if (input.move !== 0) {
          setState('walk');
          fighter.walkPhase += 1;
        } else setState('idle');
        break;
      }
      case 'block': {
        fighter.vx = 0;
        if (!input.block) setState('idle');
        else if (input.jump && !fighter.air) {
          fighter.vy = -JUMP_SPEED;
          fighter.air = true;
          setState('jump');
        }
        break;
      }
      case 'jump': {
        fighter.vx = input.move * WALK_SPEED * 0.85;
        break;
      }
      case 'dash': {
        fighter.vx = Math.sign(fighter.vx) * DASH_SPEED;
        if (fighter.stateT >= DASH_FRAMES) {
          fighter.vx = 0;
          setState('idle');
        }
        break;
      }
      case 'jab':
      case 'heavy':
      case 'upper':
      case 'special': {
        const move = MOVES[fighter.move];
        const total = move.startup + move.active + move.recovery;
        fighter.vx = 0;
        if (fighter.stateT >= total) {
          fighter.move = null;
          setState('idle');
        }
        break;
      }
      case 'hit':
      case 'blockstun': {
        fighter.vx *= 0.86;
        if (fighter.stateT >= (fighter.stun ?? 10)) {
          fighter.vx = 0;
          setState('idle');
        }
        break;
      }
      case 'launched': {
        if (!fighter.air) setState('hit');
        break;
      }
      case 'ko':
      case 'win': {
        fighter.vx *= 0.9;
        break;
      }
      default:
        break;
    }

    // Gravity and floor.
    if (fighter.air) {
      fighter.vy += GRAVITY * step;
      fighter.y += fighter.vy * step;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.air = false;
        if (fighter.state === 'jump' || fighter.state === 'launched') setState('idle');
      }
    }

    fighter.x += fighter.vx * step;
    const minX = 56;
    const maxX = FIELD.width - 56;
    if (fighter.x < minX) fighter.x = minX;
    if (fighter.x > maxX) fighter.x = maxX;
  }

  /** The attack's hitbox this step, or null when no active frames are running. */
  function attackBox() {
    if (!fighter.move) return null;
    if (!['jab', 'heavy', 'upper', 'special'].includes(fighter.state)) return null;
    const move = MOVES[fighter.move];
    const into = fighter.stateT;
    if (into < move.startup || into >= move.startup + move.active) return null;
    const front = fighter.x + fighter.facing * (FIGHTER_WIDTH / 2);
    const reach = move.reach;
    const x0 = fighter.facing > 0 ? front : front - reach;
    return { x: x0, y: fighter.y - FIGHTER_HEIGHT + 18, width: reach, height: 96, move: fighter.move };
  }

  /** The body's hurt box. */
  function bodyBox() {
    return { x: fighter.x - FIGHTER_WIDTH / 2, y: fighter.y - FIGHTER_HEIGHT, width: FIGHTER_WIDTH, height: FIGHTER_HEIGHT };
  }

  function gainMeter(amount) {
    fighter.meter = Math.min(100, fighter.meter + amount);
  }

  fighter.setState = setState;
  fighter.startMove = startMove;
  fighter.startDash = startDash;
  fighter.takeHit = takeHit;
  fighter.takeBlock = takeBlock;
  fighter.update = update;
  fighter.attackBox = attackBox;
  fighter.bodyBox = bodyBox;
  fighter.gainMeter = gainMeter;
  return fighter;
}
