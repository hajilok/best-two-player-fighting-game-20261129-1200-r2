// Every tuning number, colour and fighter definition in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. All timings are frames at the fixed 60 Hz step.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts 60 seconds; first fighter to 2 round wins takes the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const JUMP_SPEED = 820;
export const DASH_SPEED = 980;
export const DASH_FRAMES = 11;
export const DASH_COOLDOWN = 26;

/** Hitstop freezes the world this many frames when a blow lands (feel, criterion 3). */
export const HITSTOP_JAB = 4;
export const HITSTOP_HEAVY = 7;
export const HITSTOP_UPPER = 6;
export const HITSTOP_SPECIAL = 5;
export const HITSTOP_BLOCK = 2;

/** One move entry: startup/active/recovery in frames, reach in px, damage, stun, pushback. */
export const MOVES = {
  jab: { startup: 5, active: 3, recovery: 9, reach: 86, damage: 5, hitstun: 13, blockstun: 8, pushback: 70, meter: 7, hitstop: HITSTOP_JAB },
  heavy: { startup: 13, active: 4, recovery: 19, reach: 124, damage: 12, hitstun: 19, blockstun: 13, pushback: 190, meter: 11, hitstop: HITSTOP_HEAVY },
  upper: { startup: 9, active: 5, recovery: 21, reach: 78, damage: 10, hitstun: 24, blockstun: 12, pushback: 120, launch: 560, meter: 10, hitstop: HITSTOP_UPPER },
  special: { startup: 15, active: 2, recovery: 17, reach: 70, damage: 0, hitstun: 0, blockstun: 0, pushback: 0, cost: 50, meter: 0, hitstop: HITSTOP_SPECIAL },
};

export const PROJECTILE = { speed: 460, width: 44, height: 26, damage: 8, chip: 2, life: 2.2 };

export const FIGHTERS = {
  kara: {
    id: 'kara',
    name: 'KARA',
    title: 'EMBER FIST',
    skin: '#e8734a',
    skinDark: '#b34a26',
    cloth: '#c93a2e',
    clothDark: '#7e1f16',
    accent: '#ffb347',
    glow: '#ff7a1a',
    hair: '#2b1a12',
  },
  rin: {
    id: 'rin',
    name: 'RIN',
    title: 'TIDE BLADE',
    skin: '#5aa8d8',
    skinDark: '#2f6d96',
    cloth: '#1f6f8b',
    clothDark: '#123f52',
    accent: '#7fe3d0',
    glow: '#35c4ff',
    hair: '#101d2b',
  },
};

export const PALETTE = {
  backdrop: '#14101f',
  skyTop: '#241536',
  skyMid: '#5b2a4e',
  skyLow: '#c65a3c',
  sun: '#ffb347',
  sunCore: '#ffe9b0',
  skylineFar: '#2c1f3d',
  skylineNear: '#1c1428',
  roof: '#241d33',
  roofEdge: '#3a2f52',
  floor: '#2e2544',
  floorLine: '#453a63',
  neonPink: '#ff5da2',
  neonCyan: '#4de3ff',
  neonAmber: '#ffb347',
  panel: 'rgba(16, 12, 26, 0.82)',
  panelEdge: '#6b5a8f',
  text: '#f5eefc',
  muted: '#b9a8d6',
  health: '#7ee787',
  healthLow: '#ff5d5d',
  healthChip: '#ffffff',
  meter: '#4de3ff',
  meterFull: '#ffd23e',
  timer: '#ffd23e',
  spark: '#ffe9b0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'rooftop-rumble.best';
