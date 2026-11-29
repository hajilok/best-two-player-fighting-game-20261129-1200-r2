// Keyboard and pointer input for two players on one keyboard, plus the mouse.
// Held keys steer; one-shot presses (attacks, jump, confirm, pause) are queued as edge
// flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. A direction key's first press also reports `tapDir` so the
// fighter can double-tap to dash.
//
// Player 1 — Kara:  A/D move, W jump, S block, F jab, G heavy, H upper, J special.
// Player 2 — Rin:   ←/→ move, ↑ jump, ↓ block, , jab, . heavy, / upper, ' special.
// Both: Space / Enter / click confirms and starts; P or Escape pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JAB = new Set(['KeyF']);
const P1_HEAVY = new Set(['KeyG']);
const P1_UPPER = new Set(['KeyH']);
const P1_SPECIAL = new Set(['KeyJ']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JAB = new Set(['Comma']);
const P2_HEAVY = new Set(['Period']);
const P2_UPPER = new Set(['Slash']);
const P2_SPECIAL = new Set(['Quote']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function playerState() {
  return {
    left: false, right: false, jump: false, block: false, jumpEdge: false,
    jab: false, heavy: false, upper: false, special: false,
    tapDir: 0,
  };
}

export function createDuelInput(target) {
  const p1 = playerState();
  const p2 = playerState();
  let actions = 0;

  function press(player, field) {
    player[field] = true;
  }

  function handle(player, code, isP1, repeat) {
    if (isP1) {
      if (P1_LEFT.has(code)) { if (!player.left) player.tapDir = -1; player.left = true; return true; }
      if (P1_RIGHT.has(code)) { if (!player.right) player.tapDir = 1; player.right = true; return true; }
      if (P1_JUMP.has(code)) { player.jump = true; if (!repeat) player.jumpEdge = true; return true; }
      if (P1_BLOCK.has(code)) { player.block = true; return true; }
      if (P1_JAB.has(code)) { press(player, 'jab'); return true; }
      if (P1_HEAVY.has(code)) { press(player, 'heavy'); return true; }
      if (P1_UPPER.has(code)) { press(player, 'upper'); return true; }
      if (P1_SPECIAL.has(code)) { press(player, 'special'); return true; }
    } else {
      if (P2_LEFT.has(code)) { if (!player.left) player.tapDir = -1; player.left = true; return true; }
      if (P2_RIGHT.has(code)) { if (!player.right) player.tapDir = 1; player.right = true; return true; }
      if (P2_JUMP.has(code)) { player.jump = true; if (!repeat) player.jumpEdge = true; return true; }
      if (P2_BLOCK.has(code)) { player.block = true; return true; }
      if (P2_JAB.has(code)) { press(player, 'jab'); return true; }
      if (P2_HEAVY.has(code)) { press(player, 'heavy'); return true; }
      if (P2_UPPER.has(code)) { press(player, 'upper'); return true; }
      if (P2_SPECIAL.has(code)) { press(player, 'special'); return true; }
    }
    return false;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
      return;
    }
    if (handle(p1, event.code, true, event.repeat) || handle(p2, event.code, false, event.repeat)) {
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (P1_LEFT.has(code)) p1.left = false;
    else if (P1_RIGHT.has(code)) p1.right = false;
    else if (P1_JUMP.has(code)) p1.jump = false;
    else if (P1_BLOCK.has(code)) p1.block = false;
    else if (P2_LEFT.has(code)) p2.left = false;
    else if (P2_RIGHT.has(code)) p2.right = false;
    else if (P2_JUMP.has(code)) p2.jump = false;
    else if (P2_BLOCK.has(code)) p2.block = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    for (const player of [p1, p2]) {
      player.left = false;
      player.right = false;
      player.jump = false;
      player.block = false;
    }
  });

  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  /** Snapshot one player's live input and clear its one-shot presses. */
  function take(player) {
    const input = {
      move: (player.right ? 1 : 0) - (player.left ? 1 : 0),
      jump: player.jumpEdge,
      block: player.block,
      jab: player.jab,
      heavy: player.heavy,
      upper: player.upper,
      special: player.special,
      tapDir: player.tapDir,
    };
    player.jab = false;
    player.heavy = false;
    player.upper = false;
    player.special = false;
    player.jumpEdge = false;
    player.tapDir = 0;
    return input;
  }

  return {
    /** [player 1 input, player 2 input] for this step; one-shots are consumed. */
    takeBoth() {
      return [take(p1), take(p2)];
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
