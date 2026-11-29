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
    let x = -20;
    while (x < FIELD.width + 40) {
      const w = 60 + random() * 90;
      far.push({ x, w, h: 120 + random() * 150, lit: random() });
      x += w + 8 + random() * 30;
    }
    x = -40;
    while (x < FIELD.width + 60) {
      const w = 90 + random() * 130;
      near.push({ x, w, h: 60 + random() * 110, lit: random() });
      x += w + 14 + random() * 40;
    }
    return { far, near };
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
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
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
    // Low sun, half-sunk behind the skyline.
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(640, 470, 58, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 470, 78, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(640, 470, 58, 0, Math.PI * 2);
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
    context.ellipse(fighter.x, FIELD.groundY + 8, 52, 9, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** One fighter, drawn facing `facing` (1 right, -1 left), feet at (x, y). */
  function drawFighter(fighter) {
    const def = fighter.def;
    const bob = fighter.state === 'idle' ? Math.sin(fighter.idlePhase / 28) * 2 : 0;
    const lean = fighter.state === 'hit' ? -0.3 : fighter.state === 'blockstun' ? -0.07 : fighter.state === 'launched' ? -0.42 : 0;
    context.save();
    context.translate(fighter.x, fighter.y + bob);
    context.rotate(lean);
    context.scale(fighter.facing * 1.3, 1.3);
    if (fighter.state === 'ko') {
      // Lying flat on the roof, head toward the side that lost the exchange.
      context.rotate(-Math.PI / 2);
      context.translate(0, 10);
    }
    const hipY = -72;
    const shoulderY = -118;
    const headY = -136;
    // Legs.
    const walkSwing = fighter.state === 'walk' ? Math.sin(fighter.walkPhase / 5) * 16 : 0;
    if (fighter.state === 'heavy') {
      // Roundhouse: front leg extended straight ahead, standing leg planted.
      limb(0, hipY, -14, -6, 13, def.clothDark);
      limb(-4, hipY, 66, -96, 13, def.skin);
      limb(66, -96, 88, -92, 11, def.skin);
    } else if (fighter.state === 'jump' || fighter.state === 'launched') {
      limb(0, hipY, -18, -34, 13, def.clothDark);
      limb(0, hipY, 20, -30, 13, def.clothDark);
    } else if (fighter.state === 'ko') {
      limb(0, hipY, -34, -8, 13, def.clothDark);
      limb(0, hipY, -30, -14, 13, def.clothDark);
    } else {
      limb(0, hipY, -12 + walkSwing, -4, 13, def.clothDark);
      limb(0, hipY, 14 - walkSwing, -4, 13, def.clothDark);
    }
    // Torso: gi top, belt, chest.
    context.fillStyle = def.cloth;
    context.beginPath();
    context.moveTo(-20, hipY + 4);
    context.lineTo(20, hipY + 4);
    context.lineTo(16, shoulderY + 8);
    context.lineTo(-16, shoulderY + 8);
    context.closePath();
    context.fill();
    context.fillStyle = def.accent;
    context.fillRect(-21, hipY - 2, 42, 8);
    // Head + hair: Kara's spiked topknot, Rin's long ponytail.
    context.fillStyle = def.skin;
    context.beginPath();
    context.arc(2, headY, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = def.hair;
    if (def.id === 'kara') {
      context.beginPath();
      context.moveTo(-13, headY - 4);
      context.lineTo(-4, headY - 26);
      context.lineTo(4, headY - 12);
      context.lineTo(12, headY - 24);
      context.lineTo(16, headY - 6);
      context.lineTo(14, headY - 2);
      context.lineTo(-12, headY - 2);
      context.closePath();
      context.fill();
      // Headband tails hang down behind the head.
      context.fillStyle = def.accent;
      context.fillRect(-14, headY - 8, 26, 5);
      limb(-10, headY - 4, -24, headY + 24, 4, def.accent);
      limb(-6, headY - 4, -16, headY + 28, 4, def.accent);
    } else {
      context.beginPath();
      context.arc(0, headY - 4, 15, Math.PI, 0);
      context.fill();
      limb(-8, headY - 12, -26, headY + 34, 7, def.hair);
      context.fillStyle = def.accent;
      context.fillRect(-14, headY - 10, 28, 4);
    }
    // Arms, by pose.
    const guardY = shoulderY + 16;
    if (fighter.state === 'jab') {
      const ext = 30 + Math.min(1, fighter.stateT / 5) * 52;
      limb(-4, guardY, -22, guardY + 22, 11, def.skin);
      limb(6, guardY, ext, guardY - 4, 11, def.skin);
      context.fillStyle = def.glow;
      context.beginPath();
      context.arc(ext + 6, guardY - 4, 7, 0, Math.PI * 2);
      context.fill();
    } else if (fighter.state === 'upper') {
      limb(-4, guardY, -22, guardY + 22, 11, def.skin);
      limb(6, guardY, 26, shoulderY - 42, 11, def.skin);
    } else if (fighter.state === 'special') {
      limb(-4, guardY, 34, guardY - 6, 11, def.skin);
      limb(6, guardY, 34, guardY + 12, 11, def.skin);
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
      limb(-4, guardY, 26, guardY - 2, 11, def.skin);
      limb(6, guardY, 26, guardY + 18, 11, def.skin);
      context.strokeStyle = 'rgba(127, 227, 255, 0.8)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(30, guardY + 8, 26, -Math.PI / 2.5, Math.PI / 2.5);
      context.stroke();
    } else if (fighter.state === 'win') {
      limb(-4, guardY, -24, guardY + 20, 11, def.skin);
      limb(6, guardY, 18, shoulderY - 34, 11, def.skin);
    } else if (fighter.state === 'hit' || fighter.state === 'launched') {
      // Rocked back: both arms thrown up and away from the blow.
      limb(-4, guardY, -30, guardY - 30, 11, def.skin);
      limb(6, guardY, 30, guardY - 34, 11, def.skin);
    } else {
      // Guard: both fists up in front of the chest.
      limb(-4, guardY, 18, guardY - 8, 11, def.skin);
      limb(6, guardY, 22, guardY + 14, 11, def.skin);
    }
    context.restore();
  }

  function drawProjectiles(match) {
    for (const shot of match.projectiles.shots) {
      if (!shot.active) continue;
      const def = FIGHTERS[shot.kind];
      context.save();
      context.globalAlpha = 0.9;
      context.fillStyle = def.glow;
      context.beginPath();
      context.arc(shot.x, shot.y, 20, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(shot.x, shot.y, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = def.glow;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(shot.x - Math.sign(shot.vx) * 26, shot.y);
      context.lineTo(shot.x - Math.sign(shot.vx) * 64, shot.y);
      context.stroke();
      context.restore();
    }
  }

  function drawSparks(match) {
    for (const s of match.sparks) {
      const alpha = Math.max(0, s.life / s.max);
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(s.x, s.y, Math.max(1, s.size * alpha), 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = s.color;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(s.x - s.size * 2.4, s.y);
      context.lineTo(s.x + s.size * 2.4, s.y);
      context.moveTo(s.x, s.y - s.size * 2.4);
      context.lineTo(s.x, s.y + s.size * 2.4);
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
    context.translate(640, 330);
    context.scale(pop, pop);
    textOutlined(match.state.banner, 0, 0, 84, '#ffffff', 'center', '900 ');
    if (match.state.bannerSub) text(match.state.bannerSub, 0, 52, 26, PALETTE.muted, 'center', '600 ');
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
