// Full-screen overlays: loading, the title with its three mission cards, the control list shown
// when paused, and the debrief that adds the sortie up line by line.
import { MEDALS, formatClock } from '../mission/scoring.js';
import { AMBER, CREAM, CYAN, DIM, GREEN, NIGHT, RED, box, disc, gradient, grouped, plate, shape, text } from './drawing.js';

const CONTROLS = [
  ['W / S  or  ↑ / ↓', 'push / pull the stick'], ['A / D  or  ← / →', 'roll left / right'], ['Q / E', 'rudder (steers on the ground)'],
  ['SHIFT / Z', 'throttle up / down (X: full)'], ['F', 'flaps'], ['B', 'wheel brakes'], ['SPACE', 'drop a mail sack'],
  ['C', 'cockpit / chase view'], ['CLICK', 'mouse yoke (wheel: throttle)'], ['M   P   R', 'mute, pause, restart'],
];
const MEDAL_COLOURS = [['#d89a62', '#7a4a20'], ['#eef2f6', '#7d8894'], ['#ffd65a', '#a36a00']];

// The Ternlight emblem and name: a tern crossing a beacon ring.
function logo(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  disc(ctx, 0, 0, 44, null, AMBER, 9);
  ctx.beginPath();
  ctx.moveTo(-70, 4);
  for (const [cx, cy, px, py] of [[-30, -26, -6, -8], [26, -44, 76, -38], [38, -18, 22, 6], [40, 12, 58, 26], [22, 22, 2, 14], [-28, 4, -70, 4]]) ctx.quadraticCurveTo(cx, cy, px, py);
  ctx.fillStyle = CREAM;
  ctx.fill();
  shape(ctx, [[-70, 4], [-88, 0], [-66, -2]], '#d8452a');
  ctx.restore();
  text(ctx, 'TERNLIGHT', x + size * 0.7, y - size * 0.14, size * 0.68, CREAM, 'left', true, 'italic 800');
  text(ctx, 'AIR MAIL OVER THE SALTMARROW ISLES', x + size * 0.74, y + size * 0.36, size * 0.18, AMBER, 'left', true);
}

function medal(ctx, x, y, r, index, earned) {
  disc(ctx, x, y, r, earned ? gradient(ctx, x - r, y - r, x + r, y + r, MEDAL_COLOURS[index]) : 'rgba(255, 255, 255, 0.07)', earned ? '#fff6dc' : 'rgba(255, 255, 255, 0.25)', 2);
}

// Break `string` into lines no wider than `width` at the font already set by a text() call.
function wrapped(ctx, string, x, y, width, size, colour) {
  let line = '', row = 0;
  ctx.font = `600 ${size}px sans-serif`;
  for (const word of string.split(' ')) {
    if (line && ctx.measureText(`${line} ${word}`).width > width) {
      text(ctx, line, x, y + row * size * 1.3, size, colour, 'left', false, 600);
      line = word;
      row += 1;
    } else line = line ? `${line} ${word}` : word;
  }
  text(ctx, line, x, y + row * size * 1.3, size, colour, 'left', false, 600);
}

export function drawLoading(ctx, w, h) {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, h, ['#16335c', '#e59b5e', '#f6cf8e']);
  ctx.fillRect(0, 0, w, h);
  logo(ctx, w / 2 - 250, h / 2 - 20, 130);
  text(ctx, 'Charting the Saltmarrow Isles…', w / 2, h / 2 + 90, 20, AMBER, 'center', true);
}

// `menu`: { missions, selected, records, soundOn }.
export function drawTitle(ctx, w, h, menu, time) {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, h, ['rgba(6, 14, 28, 0.6)', 'rgba(6, 14, 28, 0)', 'rgba(6, 14, 28, 0)', 'rgba(6, 14, 28, 0.82)']);
  ctx.fillRect(0, 0, w, h);
  logo(ctx, 112, 96, 124);
  text(ctx, 'Fly the Tern Mk II: thread the beacons, drop the mail, and bring her home on what is left in the tank.', 202, 176, 17, DIM, 'left', true, 600);
  const cardW = Math.min(390, (w - 96) / 3), gap = (w - cardW * 3) / 4;
  menu.missions.forEach((mission, i) => {
    const x = gap + i * (cardW + gap), chosen = i === menu.selected, y = h - 318 - (chosen ? 10 : 0), best = menu.records[mission.id];
    box(ctx, x, y, cardW, 196, 12, chosen ? NIGHT : 'rgba(8, 16, 24, 0.66)', chosen ? AMBER : 'rgba(255, 255, 255, 0.25)', chosen ? 3 : 1.5);
    text(ctx, `SORTIE ${i + 1}`, x + 20, y + 26, 14, chosen ? AMBER : CYAN, 'left', false, 800);
    text(ctx, mission.name, x + 20, y + 58, 30, CREAM, 'left', false, 800);
    wrapped(ctx, mission.goal, x + 20, y + 92, cardW - 40, 16, DIM);
    for (let m = 0; m < 3; m += 1) medal(ctx, x + 32 + m * 30, y + 168, 11, m, !!best && best.medal >= m);
    text(ctx, best ? `BEST ${grouped(best.total)}` : `GOLD AT ${grouped(mission.medals[2])}`, x + cardW - 20, y + 168, 15, best ? GREEN : DIM, 'right', false, 800);
  });
  ctx.globalAlpha = 0.72 + 0.28 * Math.sin(time * 4);
  text(ctx, 'PRESS  ENTER  TO FLY', w / 2, h - 86, 28, AMBER, 'center', true, 800);
  ctx.globalAlpha = 1;
  text(ctx, `← →  or  1 2 3  choose a sortie     ·     H  controls     ·     M  sound ${menu.soundOn ? 'on' : 'off'}`, w / 2, h - 50, 16, DIM, 'center', true, 600);
}

// The control list, shown when paused or when H is pressed on the title.
export function drawControlsCard(ctx, w, h, heading, footer) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.6)';
  ctx.fillRect(0, 0, w, h);
  const cw = 640, ch = 160 + CONTROLS.length * 34, x = (w - cw) / 2, y = (h - ch) / 2;
  plate(ctx, x, y, cw, ch, AMBER, NIGHT);
  text(ctx, heading, w / 2, y + 44, 38, AMBER, 'center', false, 800);
  CONTROLS.forEach(([keys, action], i) => {
    text(ctx, keys, x + 270, y + 100 + i * 34, 19, CYAN, 'right', false, 800);
    text(ctx, action, x + 300, y + 100 + i * 34, 19, CREAM, 'left', false, 600);
  });
  text(ctx, footer, w / 2, y + ch - 30, 17, DIM, 'center');
}

// `debrief`: { mission, result, crashed, complete, time, isRecord, best }. The card sits to the
// right so the aircraft, on its runway or in its crater, stays in view on the left.
export function drawDebrief(ctx, w, h, debrief) {
  const { result, mission, crashed } = debrief, rows = result.lines.length, tone = crashed ? RED : AMBER;
  const cw = 610, ch = 346 + rows * 46, x = w - cw - 36, y = Math.max(20, (h - ch) / 2), cx = x + cw / 2, ty = y + 160 + rows * 46;
  plate(ctx, x, y, cw, ch, tone, NIGHT);
  text(ctx, crashed ? 'AIRCRAFT LOST' : debrief.complete ? 'SORTIE COMPLETE' : 'SORTIE CUT SHORT', cx, y + 48, 44, tone, 'center', false, 800);
  text(ctx, `${mission.name}   ·   flight time ${formatClock(debrief.time)}`, cx, y + 90, 18, CYAN, 'center');
  ctx.fillStyle = 'rgba(255, 214, 140, 0.4)';
  ctx.fillRect(x + 30, y + 114, cw - 60, 2);
  ctx.fillRect(x + 30, ty - 20, cw - 60, 2);
  result.lines.forEach((line, i) => {
    const ly = y + 146 + i * 46;
    text(ctx, line.label, x + 36, ly - 8, 20, CREAM, 'left', false, 800);
    text(ctx, line.detail, x + 36, ly + 14, 14, DIM, 'left', false, 600);
    text(ctx, line.points ? `+${grouped(line.points)}` : '—', x + cw - 36, ly, 24, line.points ? GREEN : DIM, 'right', false, 800);
  });
  text(ctx, 'TOTAL', x + 36, ty + 16, 22, AMBER, 'left', false, 800);
  text(ctx, grouped(result.total), x + cw - 36, ty + 16, 46, CREAM, 'right', false, 800);
  MEDALS.forEach((name, m) => {
    const earned = result.medal >= m;
    medal(ctx, x + 46 + m * 152, ty + 76, 17, m, earned);
    text(ctx, name, x + 70 + m * 152, ty + 70, 12, earned ? CREAM : DIM, 'left', false, 800);
    text(ctx, grouped(mission.medals[m]), x + 70 + m * 152, ty + 88, 13, DIM, 'left', false, 600);
  });
  text(ctx, debrief.isRecord ? 'NEW BEST!' : `BEST ${grouped(debrief.best)}`, x + cw - 36, ty + 78, 18, debrief.isRecord ? GREEN : CYAN, 'right', false, 800);
  text(ctx, 'ENTER  fly it again        ESC  back to the hangar', cx, y + ch - 28, 17, DIM, 'center');
}
