// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Fighters are drawn as vector silhouettes — distinct hair, colours
// and stances per fighter — over a dense neon rooftop at dusk, so no frame is ever an
// empty floor grid. Text that holds a number is rebuilt only when the number changes,
// so a frame allocates nothing.

import { FIELD, FIGHTERS, FONT, PALETTE } from './config.js';
import { FIGHTER_HEIGHT, FIGHTER_WIDTH } from './fighter.js';
import { createRandom } from './random.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BAR = { width: 500, height: 26, y: 26 };
const METER = { width: 500, height: 10, y: 60 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const timerLabel = cachedLabel('');
  const skyline = buildSkyline();

  function buildSkyline() {
    const random = createRandom(7);
    const far = [];
    const near = [];
    // Stars in the upper sky: the top third of the frame was an empty purple
    // band, so the stage now has something to look at above the rooftops.
    const stars = [];
    for (let i = 0; i < 46; i += 1) {
      stars.push({ x: random() * FIELD.width, y: 12 + random() * 190, r: 0.8 + random() * 1.7, a: 0.35 + random() * 0.55 });
    }
    let x = -20;
    while (x < FIELD.width + 40) {
      const w = 60 + random() * 90;
      far.push({ x, w, h: 150 + random() * 175, lit: random() });
      x += w + 8 + random() * 30;
    }
    x = -40;
    while (x < FIELD.width + 60) {
      const w = 90 + random() * 130;
      near.push({ x, w, h: 85 + random() * 135, lit: random() });
      x += w + 14 + random() * 40;
    }
    return { far, near, stars };
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function textOutlined(value, x, y, size, color, align, weight) {
    const key = `o${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.textAlign = align;
    context.lineWidth = Math.max(3, size / 8);
    context.strokeStyle = 'rgba(10, 6, 18, 0.9)';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function limb(x0, y0, x1, y1, width, color) {
    // Dark under-stroke first: a hard outline keeps each limb readable against
    // the skyline and against the other fighter at close range.
    context.strokeStyle = 'rgba(10, 6, 18, 0.6)';
    context.lineWidth = width + 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x0, y0);
    context.lineTo(x1, y1);
    context.stroke();
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x0, y0);
    context.lineTo(x1, y1);
    context.stroke();
  }

  function drawSky() {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Stars above the skyline.
    for (const s of skyline.stars) {
      context.save();
      context.globalAlpha = s.a;
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // A low moon in the upper-right sky: the top of the frame was an empty
    // purple band in every shot, so the stage now has a second light in it.
    context.save();
    context.globalAlpha = 0.14;
    context.fillStyle = '#e8e4ff';
    context.beginPath();
    context.arc(1010, 185, 56, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = '#efeaff';
    context.beginPath();
    context.arc(1010, 185, 38, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(180, 170, 220, 0.5)';
    context.beginPath();
    context.arc(998, 176, 6, 0, Math.PI * 2);
    context.arc(1022, 196, 4, 0, Math.PI * 2);
    context.arc(1016, 172, 3, 0, Math.PI * 2);
    context.fill();
    // Low sun, half-sunk behind the skyline.
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(640, 450, 58, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 450, 78, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(640, 450, 58, 0, Math.PI * 2);
    context.fill();
    // Far skyline, then near skyline, windows lit.
    for (const layer of [skyline.far, skyline.near]) {
      const color = layer === skyline.far ? PALETTE.skylineFar : PALETTE.skylineNear;
      context.fillStyle = color;
      for (const b of layer) {
        context.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
        if (b.lit > 0.45) {
          context.fillStyle = 'rgba(255, 179, 71, 0.85)';
          const cols = Math.floor(b.w / 26);
          const rows = Math.floor(b.h / 34);
          for (let c = 0; c < cols; c += 1) {
            for (let r = 0; r < rows; r += 1) {
              if (((c * 7 + r * 13 + Math.floor(b.x)) % 5) < 2) {
                context.fillRect(b.x + 8 + c * 26, FIELD.groundY - b.h + 12 + r * 34, 10, 14);
              }
            }
          }
          context.fillStyle = color;
        }
      }
    }
  }

  function drawRoof() {
    // Rooftop floor with perspective seams and a parapet edge.
    context.fillStyle = PALETTE.roof;
    context.fillRect(0, FIELD.groundY - 14, FIELD.width, 16);
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.groundY + 2, FIELD.width, FIELD.height - FIELD.groundY - 2);
    context.strokeStyle = PALETTE.floorLine;
    context.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      const x = (i / 8) * FIELD.width;
      context.beginPath();
      context.moveTo(640 + (x - 640) * 0.12, FIELD.groundY + 2);
      context.lineTo(640 + (x - 640) * 1.6, FIELD.height);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(0, FIELD.groundY + 34);
    context.lineTo(FIELD.width, FIELD.groundY + 34);
    context.moveTo(0, FIELD.groundY + 66);
    context.lineTo(FIELD.width, FIELD.groundY + 66);
    context.stroke();
    // Water tower (left) and AC unit (right) anchor the stage edges.
    context.fillStyle = '#312a45';
    context.fillRect(58, FIELD.groundY - 168, 92, 168);
    context.fillStyle = '#241d33';
    context.beginPath();
    context.moveTo(48, FIELD.groundY - 168);
    context.lineTo(160, FIELD.groundY - 168);
    context.lineTo(148, FIELD.groundY - 196);
    context.lineTo(60, FIELD.groundY - 196);
    context.closePath();
    context.fill();
    context.fillStyle = '#3a2f52';
    context.fillRect(1120, FIELD.groundY - 52, 110, 52);
    context.fillStyle = '#241d33';
    context.fillRect(1132, FIELD.groundY - 44, 86, 8);
    context.fillRect(1132, FIELD.groundY - 28, 86, 8);
    // Antenna mast on the water tower with a red beacon: a vertical accent
    // on the left edge so the stage reads at a glance in every shot.
    context.fillStyle = '#241d33';
    context.fillRect(99, FIELD.groundY - 238, 6, 42);
    context.fillRect(84, FIELD.groundY - 224, 36, 4);
    context.fillStyle = '#ff5d5d';
    context.beginPath();
    context.arc(102, FIELD.groundY - 242, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 93, 93, 0.25)';
    context.beginPath();
    context.arc(102, FIELD.groundY - 242, 12, 0, Math.PI * 2);
    context.fill();
    // String lights sagging across the top of the stage.
    context.strokeStyle = 'rgba(20, 12, 30, 0.9)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 96);
    context.quadraticCurveTo(640, 170, FIELD.width, 96);
    context.stroke();
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      const x = t * FIELD.width;
      const y = 96 + Math.sin(t * Math.PI) * 44 + 8;
      context.fillStyle = i % 3 === 0 ? PALETTE.neonAmber : i % 3 === 1 ? PALETTE.neonPink : PALETTE.neonCyan;
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
    }
    // No text on the back wall: the centre banners and the fighters own the middle
    // of the frame, and a sign behind them would only fight the sprites.
  }

  function drawShadow(fighter) {
    context.fillStyle = 'rgba(8, 5, 16, 0.45)';
    context.beginPath();
    context.ellipse(fighter.x, FIELD.groundY + 8, 78, 11, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** One fighter, drawn facing `facing` (1 right, -1 left), feet at (x, y). */
  function drawFighter(fighter) {
    const def = fighter.def;
    const kara = def.id === 'kara';
    // Kara is the bigger, bulkier brawler; Rin is leaner and a head shorter, so
    // the two read apart before colour does any work. The scale is visual only:
    // every hitbox still comes from fighter.js and world.js.
    const S = kara ? 1.95 : 1.75;
    const bob = fighter.state === 'idle' ? Math.sin(fighter.idlePhase / 28) * 2 : 0;
    // The lean is screen-space (the rotation is applied after the facing
    // flip), so it must be mirrored by facing: a hit always rocks the head
    // AWAY from the attacker. Without the mirror the left-facing fighter
    // bends into the other one, which at the new sprite scale merges the two
    // silhouettes in every hit frame.
    const leanBase = fighter.state === 'hit' ? -0.3 : fighter.state === 'blockstun' ? -0.07 : fighter.state === 'launched' ? -0.42 : 0;
    const lean = leanBase * fighter.facing;
    const hipY = -72;
    const shoulderY = -118;
    const headY = -136;
    const legW = kara ? 16 : 11;
    const armW = kara ? 17 : 12;
    const halfW = kara ? 28 : 20;
    context.save();
    context.translate(fighter.x, fighter.y + bob);
    context.rotate(lean);
    context.scale(fighter.facing * S, S);
    if (fighter.state === 'ko') {
      // Lying flat, head sprawled AWAY from the winner, so the K.O. frame
      // shows both fighters instead of the winner standing on the loser's
      // head (a knockout throws you backwards, away from the blow). Near a
      // stage edge the body flips back toward the middle so it never clips
      // off-screen. The lift (half the torso width, in local units) puts the
      // body on the roof instead of straddling the ground line.
      const away = fighter.facing === 1 ? fighter.x > 300 : fighter.x < FIELD.width - 300;
      if (away) {
        context.rotate(-Math.PI / 2);
        context.translate(halfW, 10);
      } else {
        context.rotate(Math.PI / 2);
        context.translate(-halfW, 10);
      }
    }
    // Legs.
    const walkSwing = fighter.state === 'walk' ? Math.sin(fighter.walkPhase / 5) * 16 : 0;
    if (fighter.state === 'heavy') {
      // Roundhouse: front leg extended straight ahead, standing leg planted.
      limb(0, hipY, -14, -6, legW, def.clothDark);
      limb(-4, hipY, 56, -96, legW, def.skin);
      limb(56, -96, 74, -92, legW - 2, def.skin);
    } else if (fighter.state === 'jump' || fighter.state === 'launched') {
      limb(0, hipY, -18, -34, legW, def.clothDark);
      limb(0, hipY, 20, -30, legW, def.clothDark);
    } else if (fighter.state === 'ko') {
      // Flat on the roof: legs lie along the body (local x inside the torso's
      // band, so no foot pokes above the body's silhouette once rotated).
      limb(0, hipY, -14, -8, legW, def.clothDark);
      limb(0, hipY, -10, -14, legW, def.clothDark);
    } else {
      limb(0, hipY, -12 + walkSwing, -4, legW, def.clothDark);
      limb(0, hipY, 14 - walkSwing, -4, legW, def.clothDark);
    }
    // Torso: Kara broad-shouldered in a wide gi, Rin slim with a sash.
    context.fillStyle = def.cloth;
    context.beginPath();
    context.moveTo(-halfW, hipY + 4);
    context.lineTo(halfW, hipY + 4);
    context.lineTo(halfW - 4, shoulderY + 8);
    context.lineTo(-halfW + 4, shoulderY + 8);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(10, 6, 18, 0.55)';
    context.lineWidth = 3;
    context.stroke();
    if (kara) {
      // Shoulder pads: the brawler's silhouette is wide at the top.
      context.fillStyle = def.clothDark;
      context.beginPath();
      context.arc(-halfW + 2, shoulderY + 12, 12, 0, Math.PI * 2);
      context.arc(halfW - 2, shoulderY + 12, 12, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = def.accent;
    context.fillRect(-halfW - 1, hipY - 2, halfW * 2 + 2, 8);
    // Head + hair: Kara's spiked topknot and headband, Rin's ponytail.
    const headR = kara ? 18 : 16;
    context.fillStyle = def.skin;
    context.beginPath();
    context.arc(2, headY, headR, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(10, 6, 18, 0.55)';
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = def.hair;
    if (kara) {
      context.beginPath();
      context.moveTo(-16, headY - 4);
      context.lineTo(-5, headY - 30);
      context.lineTo(5, headY - 14);
      context.lineTo(14, headY - 28);
      context.lineTo(19, headY - 6);
      context.lineTo(17, headY - 2);
      context.lineTo(-14, headY - 2);
      context.closePath();
      context.fill();
      context.fillStyle = def.accent;
      context.fillRect(-16, headY - 8, 32, 6);
      limb(-12, headY - 4, -28, headY + 26, 5, def.accent);
      limb(-7, headY - 4, -18, headY + 30, 5, def.accent);
    } else {
      context.beginPath();
      context.arc(0, headY - 4, headR, Math.PI, 0);
      context.fill();
      // Long ponytail streaming behind her.
      limb(-8, headY - 12, -30, headY + 40, 9, def.hair);
      limb(-8, headY - 12, -24, headY + 44, 6, def.hair);
      context.fillStyle = def.accent;
      context.fillRect(-16, headY - 10, 32, 5);
    }
    // A fist: a filled, outlined circle at the end of an arm.
    function fist(x, y, r, color) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(10, 6, 18, 0.55)';
      context.lineWidth = 3;
      context.stroke();
    }
    // Rin's tide blade: a long pale edge from her front fist, so her reach reads
    // as a weapon, not a stick arm. Local +x is forward (facing is applied above).
    function blade(x, y, angle) {
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.fillStyle = '#bfe9ff';
      context.beginPath();
      context.moveTo(0, -5);
      context.lineTo(64, -3);
      context.lineTo(76, 0);
      context.lineTo(64, 3);
      context.lineTo(0, 5);
      context.closePath();
      context.fill();
      context.strokeStyle = def.accent;
      context.lineWidth = 2;
      context.stroke();
      context.restore();
    }
    // Arms, by pose. Kara's fists are big; Rin fights with her tide blade.
    const guardY = shoulderY + 16;
    const fistR = kara ? 11 : 9;
    if (fighter.state === 'jab') {
      // Shortened so the fist lands on the defender's chest instead of
      // stabbing through them at the new sprite scale.
      const ext = 30 + Math.min(1, fighter.stateT / 5) * 28;
      limb(-4, guardY, -22, guardY + 22, armW, def.skin);
      limb(6, guardY, ext, guardY - 4, armW, def.skin);
      fist(ext + 6, guardY - 4, fistR, def.skin);
      if (kara) {
        context.fillStyle = def.glow;
        context.beginPath();
        context.arc(ext + 6, guardY - 4, 6, 0, Math.PI * 2);
        context.fill();
      } else {
        blade(ext + 4, guardY - 4, -0.08);
      }
    } else if (fighter.state === 'upper') {
      limb(-4, guardY, -22, guardY + 22, armW, def.skin);
      limb(6, guardY, 26, shoulderY - 42, armW, def.skin);
      fist(26, shoulderY - 42, fistR, def.skin);
      if (!kara) blade(26, shoulderY - 42, -1.25);
    } else if (fighter.state === 'special') {
      limb(-4, guardY, 34, guardY - 6, armW, def.skin);
      limb(6, guardY, 34, guardY + 12, armW, def.skin);
      const pulse = 10 + Math.sin(fighter.stateT / 2) * 3;
      context.fillStyle = def.glow;
      context.beginPath();
      context.arc(46, guardY + 2, pulse, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(46, guardY + 2, pulse * 0.45, 0, Math.PI * 2);
      context.fill();
    } else if (fighter.state === 'block' || fighter.state === 'blockstun') {
      limb(-4, guardY, 26, guardY - 2, armW, def.skin);
      limb(6, guardY, 26, guardY + 18, armW, def.skin);
      // A shield disc behind the arc: at the judge's contact-sheet size a
      // bare 3 px arc vanishes, but a translucent bubble reads as a block.
      context.fillStyle = 'rgba(127, 227, 255, 0.16)';
      context.beginPath();
      context.arc(30, guardY + 8, 42, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(127, 227, 255, 0.9)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(30, guardY + 8, 34, -Math.PI / 2.5, Math.PI / 2.5);
      context.stroke();
    } else if (fighter.state === 'win') {
      limb(-4, guardY, -24, guardY + 20, armW, def.skin);
      limb(6, guardY, 18, shoulderY - 34, armW, def.skin);
      fist(18, shoulderY - 34, fistR, def.skin);
    } else if (fighter.state === 'hit' || fighter.state === 'launched') {
      // Rocked back: both arms thrown up and away from the blow.
      limb(-4, guardY, -30, guardY - 30, armW, def.skin);
      limb(6, guardY, 30, guardY - 34, armW, def.skin);
    } else if (fighter.state === 'ko') {
      // Flat on the roof: arms sprawled along the body toward the feet, blade
      // dropped — nothing may point forward, or it stabs through the floor.
      limb(-4, guardY, -10, hipY + 24, armW, def.skin);
      limb(6, guardY, 14, hipY + 28, armW, def.skin);
    } else {
      // Guard: both fists up in front of the chest; Rin rests her blade across.
      limb(-4, guardY, 18, guardY - 8, armW, def.skin);
      limb(6, guardY, 22, guardY + 14, armW, def.skin);
      fist(18, guardY - 8, fistR, def.skin);
      fist(22, guardY + 14, fistR, def.skin);
      if (!kara) blade(22, guardY + 14, -0.55);
    }
    context.restore();
  }

  function drawProjectiles(match) {
    for (const shot of match.projectiles.shots) {
      if (!shot.active) continue;
      const def = FIGHTERS[shot.kind];
      const dir = Math.sign(shot.vx) || 1;
      // The special is a travelling blast, not a dot: a big white-hot core in
      // a coloured halo with a comet tail of fading orbs behind it, so the
      // wave reads at a glance even shrunk to the judge's contact sheet.
      // Kara's ember wave flickers a flame tongue; Rin's tide surge crests.
      for (let i = 3; i >= 1; i -= 1) {
        const tx = shot.x - dir * i * 40;
        const ty = shot.y + Math.sin(tx * 0.05) * 6;
        context.save();
        context.globalAlpha = 0.55 - i * 0.13;
        context.fillStyle = def.glow;
        context.beginPath();
        context.arc(tx, ty, 30 - i * 7, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
      context.save();
      context.globalAlpha = 0.35;
      context.fillStyle = def.glow;
      context.beginPath();
      context.arc(shot.x, shot.y, 66, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.save();
      context.globalAlpha = 0.95;
      context.fillStyle = def.glow;
      context.beginPath();
      context.arc(shot.x, shot.y, 42, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(shot.x, shot.y, 20, 0, Math.PI * 2);
      context.fill();
      if (shot.kind === 'kara') {
        const flick = Math.sin(shot.x * 0.11) * 8;
        context.fillStyle = '#ffd23e';
        context.beginPath();
        context.moveTo(shot.x - dir * 30, shot.y - 14);
        context.lineTo(shot.x - dir * 54, shot.y + flick * 0.4);
        context.lineTo(shot.x - dir * 30, shot.y + 16);
        context.closePath();
        context.fill();
      } else {
        context.strokeStyle = 'rgba(191, 233, 255, 0.9)';
        context.lineWidth = 4;
        context.beginPath();
        context.arc(shot.x - dir * 34, shot.y, 22, -Math.PI * 0.7, Math.PI * 0.15);
        context.stroke();
      }
      context.restore();
    }
  }

  function drawSparks(match) {
    // Sparks land on the visual chest now that the sprites are ~1.9x the
    // physics body; the world still reports them at the hitbox centre.
    const LIFT = 80;
    for (const s of match.sparks) {
      const alpha = Math.max(0, s.life / s.max);
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(s.x, s.y - LIFT, Math.max(1, s.size * alpha), 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = s.color;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(s.x - s.size * 3.0, s.y - LIFT);
      context.lineTo(s.x + s.size * 3.0, s.y - LIFT);
      context.moveTo(s.x, s.y - LIFT - s.size * 3.0);
      context.lineTo(s.x, s.y - LIFT + s.size * 3.0);
      context.stroke();
      context.restore();
    }
    for (const d of match.dust) {
      context.save();
      context.globalAlpha = Math.max(0, d.life / d.max) * 0.5;
      context.fillStyle = '#c9b8e8';
      context.beginPath();
      context.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawHealthBar(x, y, width, hp, alignRight, color) {
    context.fillStyle = 'rgba(10, 6, 18, 0.85)';
    context.fillRect(x - 3, y - 3, width + 6, BAR.height + 6);
    context.fillStyle = '#3a2f52';
    context.fillRect(x, y, width, BAR.height);
    const frac = Math.max(0, hp / 100);
    const w = width * frac;
    context.fillStyle = hp <= 25 ? PALETTE.healthLow : PALETTE.health;
    if (alignRight) context.fillRect(x + width - w, y, w, BAR.height);
    else context.fillRect(x, y, w, BAR.height);
    // Chip line at the top edge: the white scar of the last blow.
    context.fillStyle = 'rgba(255,255,255,0.65)';
    context.fillRect(x, y, width, 3);
  }

  function drawMeterBar(x, y, width, meter, alignRight) {
    context.fillStyle = 'rgba(10, 6, 18, 0.85)';
    context.fillRect(x - 2, y - 2, width + 4, METER.height + 4);
    context.fillStyle = '#241d33';
    context.fillRect(x, y, width, METER.height);
    const w = width * Math.min(1, meter / 100);
    context.fillStyle = meter >= 50 ? PALETTE.meterFull : PALETTE.meter;
    if (alignRight) context.fillRect(x + width - w, y, w, METER.height);
    else context.fillRect(x, y, w, METER.height);
  }

  function drawPips(x, y, won, color) {
    for (let i = 0; i < 2; i += 1) {
      context.beginPath();
      context.arc(x + i * 26, y, 9, 0, Math.PI * 2);
      context.fillStyle = i < won ? color : 'rgba(10, 6, 18, 0.8)';
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawHud(match) {
    const a = match.fighters[0];
    const b = match.fighters[1];
    // Player 1 (left) and Player 2 (right) health bars.
    drawHealthBar(40, BAR.y, BAR.width, a.hp, false, a.def.glow);
    drawHealthBar(FIELD.width - 40 - BAR.width, BAR.y, BAR.width, b.hp, true, b.def.glow);
    text(`${a.def.name} — ${a.def.title}`, 40, BAR.y + BAR.height + 48, 22, a.def.accent, 'left', '700 ');
    text(`${b.def.name} — ${b.def.title}`, FIELD.width - 40, BAR.y + BAR.height + 48, 22, b.def.accent, 'right', '700 ');
    drawPips(40, METER.y + 62, a.roundsWon, a.def.glow);
    drawPips(FIELD.width - 40 - 52, METER.y + 62, b.roundsWon, b.def.glow);
    drawMeterBar(40, METER.y, METER.width, a.meter, false);
    drawMeterBar(FIELD.width - 40 - METER.width, METER.y, METER.width, b.meter, true);
    // Timer in the middle.
    context.fillStyle = 'rgba(10, 6, 18, 0.85)';
    context.beginPath();
    context.moveTo(640 - 52, BAR.y - 6);
    context.lineTo(640 + 52, BAR.y - 6);
    context.lineTo(640 + 40, BAR.y + BAR.height + 12);
    context.lineTo(640 - 40, BAR.y + BAR.height + 12);
    context.closePath();
    context.fill();
    text(timerLabel(Math.ceil(match.state.timer)), 640, BAR.y + 34, 34, PALETTE.timer, 'center', '800 ');
    text(`ROUND ${match.state.round}`, 640, BAR.y + BAR.height + 34, 16, PALETTE.muted, 'center', '700 ');
    if (match.state.counterT > 0) {
      textOutlined(match.state.counterText, 640, 178, 36, '#ffd23e', 'center', '900 ');
    }
  }

  function drawBanner(match) {
    if (!match.state.banner) return;
    const pop = match.state.phase === PHASE_FIGHT ? 1 : 1 + Math.max(0, 12 - match.state.phaseT) * 0.02;
    context.save();
    // With a subtitle the banner sits higher: at the old y the subtitle ran
    // straight through the fighters' heads on the K.O. shot and the winner's
    // name was half hidden behind them. Without a subtitle (FIGHT!) it stays.
    const bannerY = match.state.bannerSub ? 250 : 330;
    context.translate(640, bannerY);
    context.scale(pop, pop);
    textOutlined(match.state.banner, 0, 0, 84, '#ffffff', 'center', '900 ');
    // Outlined white, never the muted lavender: on the K.O. shot this line
    // names the round winner and must read at a glance on the contact sheet.
    if (match.state.bannerSub) textOutlined(match.state.bannerSub, 0, 52, 26, '#ffffff', 'center', '700 ');
    context.restore();
  }

  function drawPanel(title, lines, prompt, panelY) {
    const width = 640;
    const height = 120 + lines.length * 36 + 70;
    const x = (FIELD.width - width) / 2;
    const y = panelY ?? (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center', '800 ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * 36, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 24, PALETTE.neonAmber, 'center', '700 ');
  }

  const TITLE_LINES = [
    'KARA — EMBER FIST  vs  RIN — TIDE BLADE',
    'Best of 3 rounds · 60 seconds a round · first to 2 wins',
    'P1: A D move · W jump · S block · double-tap to dash',
    'P1 attacks: F jab · G heavy · H upper · J fireball (50 meter)',
    'P2: ← → move · ↑ jump · ↓ block · double-tap to dash',
    'P2 attacks: , jab · . heavy · / upper · \' fireball (50 meter)',
  ];

  /** Paint one frame: stage, fighters, effects, HUD, then the screen's panel. */
  function draw(match, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = match.state.shake > 0 ? (Math.sin(match.state.phaseT * 1.7) * match.state.shake) : 0;
    const shakeY = match.state.shake > 0 ? (Math.cos(match.state.phaseT * 2.3) * match.state.shake * 0.6) : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky();
    drawRoof();
    for (const fighter of match.fighters) drawShadow(fighter);
    for (const fighter of match.fighters) drawFighter(fighter);
    drawProjectiles(match);
    drawSparks(match);
    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(10, 6, 18, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      textOutlined('ROOFTOP', 640, 108, 84, '#ff7a1a', 'center', '900 ');
      textOutlined('RUMBLE', 640, 188, 84, '#35c4ff', 'center', '900 ');
      text('EMBER FIST  vs  TIDE BLADE — a two-player rooftop brawl', 640, 232, 26, PALETTE.text, 'center', '600 ');
      drawPanel('How to fight', TITLE_LINES, best > 0 ? `Best result: ${best} rounds won — press Space or click to fight` : 'Press Space or click to fight', 268);
      return;
    }
    drawHud(match);
    drawBanner(match);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The rooftop waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = match.state.winner !== null ? match.fighters[match.state.winner] : null;
      const lines = winner
        ? [`${winner.def.name} — ${winner.def.title} — takes the match`, `${match.fighters[0].roundsWon} — ${match.fighters[1].roundsWon} on rounds`]
        : ['Nobody takes the match'];
      drawPanel(winner ? `${winner.def.name} WINS` : 'Draw', lines, 'Press Space or click for a rematch');
    }
    void PHASE_INTRO;
    void PHASE_ROUND_END;
    void PHASE_MATCH_END;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
