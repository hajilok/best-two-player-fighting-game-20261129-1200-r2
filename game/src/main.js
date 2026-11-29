// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and match over.
//
// ?seed=N fixes the sparks and skyline. ?shot=fight|clash|special|ko (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, FIGHTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_SPECIAL, PHASE_FIGHT, PHASE_MATCH_END } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createDuelInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed), FIGHTERS.kara, FIGHTERS.rin);
const renderer = createRenderer(canvas);
const sounds = createSoundBank();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createDuelInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    sounds.unlock();
    match.resetMatch();
    screen = SCREEN_PLAY;
    announce('Round 1. Kara, Ember Fist, against Rin, Tide Blade. Fight!');
  }

  function playEvents(events) {
    if (events & EVENT_SPECIAL) sounds.special();
    else if (events & EVENT_HIT) sounds.punch(true);
    else if (events & EVENT_BLOCK) sounds.block();
    if (events & EVENT_KO) sounds.ko();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = match.step(input.takeBoth());
        playEvents(events);
        accumulator -= STEP;
        if (match.state.phase === PHASE_MATCH_END && match.state.phaseT > 120) {
          screen = SCREEN_OVER;
          const winner = match.fighters[match.state.winner];
          announce(`${winner.def.name} wins the match.`);
          if (match.fighters[0].roundsWon + match.fighters[1].roundsWon > best) {
            best = match.fighters[0].roundsWon + match.fighters[1].roundsWon;
            saveBest(best);
          }
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting a round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Rooftop Rumble. Two players, one keyboard. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
