// Full-screen overlays: loading, the title with its three mission cards, pause with the
// control list, and the debrief that adds the sortie up line by line.
import { MEDALS, formatClock } from '../mission/scoring.js';
import { AMBER, CREAM, CYAN, GREEN, RED, VERMILION, grouped, label, plate, roundedPath } from './drawing.js';

const CONTROL_LIST = [
  ['W / S  or  ↑ / ↓', 'push / pull the stick'], ['A / D  or  ← / →', 'roll left / right'], ['Q / E', 'rudder'],
  ['SHIFT / Z', 'throttle up / down (X: full)'], ['F', 'flaps'], ['B', 'wheel brakes'], ['SPACE', 'drop a mail sack'],
  ['C', 'cockpit / chase view'], ['CLICK', 'mouse yoke (wheel: throttle)'], ['M   P   R', 'mute, pause, restart'],
];

/** The Ternlight emblem: a tern crossing a beacon ring. */
function emblem(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size / 100, size / 100);
  ctx.lineWidth = 9; ctx.strokeStyle = AMBER;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255, 244, 214, 0.9)';
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(-70, 4); ctx.quadraticCurveTo(-30, -26, -6, -8); ctx.quadraticCurveTo(26, -44, 76, -38);
  ctx.quadraticCurveTo(38, -18, 22, 6); ctx.quadraticCurveTo(40, 12, 58, 26); ctx.quadraticCurveTo(22, 22, 2, 14);
  ctx.quadraticCurveTo(-28, 4, -70, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = VERMILION;
  ctx.beginPath(); ctx.moveTo(-70, 4); ctx.lineTo(-88, 0); ctx.lineTo(-66, -2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function medalDisc(ctx, x, y, r, index, earned) {
  const colours = [['#d89a62', '#7a4a20'], ['#eef2f6', '#7d8894'], ['#ffd65a', '#a36a00']][index];
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (earned) {
    const shine = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    shine.addColorStop(0, colours[0]); shine.addColorStop(1, colours[1]);
    ctx.fillStyle = shine; ctx.fill();
  } else { ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'; ctx.fill(); }
  ctx.lineWidth = 2; ctx.strokeStyle = earned ? '#fff6dc' : 'rgba(255, 255, 255, 0.25)'; ctx.stroke();
}

export function drawLoading(ctx, w, h, text) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#16335c'); sky.addColorStop(0.7, '#e59b5e'); sky.addColorStop(1, '#f6cf8e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  emblem(ctx, w / 2, h / 2 - 70, 150);
  label(ctx, 'TERNLIGHT', w / 2, h / 2 + 50, { size: 64, weight: 800, align: 'center', italic: true, spacing: 8 });
  label(ctx, text, w / 2, h / 2 + 110, { size: 20, weight: 600, align: 'center', colour: AMBER });
}

/** `menu`: { missions, selected, records, time, soundOn }. */
export function drawTitle(ctx, w, h, menu) {
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(6, 14, 28, 0.6)'); shade.addColorStop(0.3, 'rgba(6, 14, 28, 0)'); shade.addColorStop(0.62, 'rgba(6, 14, 28, 0)'); shade.addColorStop(1, 'rgba(6, 14, 28, 0.82)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  emblem(ctx, 112, 96, 124);
  label(ctx, 'TERNLIGHT', 196, 78, { size: 84, weight: 800, italic: true, spacing: 6 });
  label(ctx, 'AIR MAIL OVER THE SALTMARROW ISLES', 202, 138, { size: 22, weight: 700, colour: AMBER, spacing: 4 });
  label(ctx, 'Fly the Tern Mk II: thread the beacons, drop the mail, and bring her home on what is left in the tank.', 202, 172, { size: 17, weight: 600, colour: 'rgba(246, 240, 224, 0.92)' });

  const cardW = Math.min(390, (w - 96) / 3), gap = (w - cardW * 3) / 4, top = h - 318;
  menu.missions.forEach((mission, i) => {
    const x = gap + i * (cardW + gap), chosen = i === menu.selected;
    const lift = chosen ? -10 : 0;
    plate(ctx, x, top + lift, cardW, 196, 12, chosen ? AMBER : 'rgba(255, 255, 255, 0.25)', chosen ? 'rgba(12, 24, 36, 0.9)' : 'rgba(8, 16, 24, 0.66)');
    if (chosen) { roundedPath(ctx, x, top + lift, cardW, 196, 12); ctx.lineWidth = 3; ctx.strokeStyle = AMBER; ctx.stroke(); }
    label(ctx, `SORTIE ${i + 1}`, x + 20, top + lift + 26, { size: 14, weight: 800, colour: chosen ? AMBER : CYAN, spacing: 3, edge: false });
    label(ctx, mission.name, x + 20, top + lift + 58, { size: 30, weight: 800, edge: false });
    wrapText(ctx, mission.goal, x + 20, top + lift + 92, cardW - 40, 21, { size: 16, weight: 600, colour: 'rgba(246, 240, 224, 0.9)', edge: false });
    const best = menu.records[mission.id];
    for (let m = 0; m < 3; m += 1) medalDisc(ctx, x + 32 + m * 30, top + lift + 168, 11, m, !!best && best.medal >= m);
    label(ctx, best ? `BEST ${grouped(best.total)}` : `GOLD AT ${grouped(mission.medals[2])}`, x + cardW - 20, top + lift + 168, { size: 15, weight: 800, align: 'right', colour: best ? GREEN : 'rgba(246, 240, 224, 0.7)', edge: false });
  });
  const pulse = 0.72 + 0.28 * Math.sin(menu.time * 4);
  ctx.globalAlpha = pulse;
  label(ctx, 'PRESS  ENTER  TO FLY', w / 2, h - 86, { size: 28, weight: 800, align: 'center', colour: AMBER, spacing: 5 });
  ctx.globalAlpha = 1;
  label(ctx, '← →  or  1 2 3  choose a sortie     ·     H  controls     ·     M  sound ' + (menu.soundOn ? 'on' : 'off'), w / 2, h - 50, { size: 16, weight: 600, align: 'center', colour: 'rgba(246, 240, 224, 0.85)' });
  label(ctx, 'W S pitch   A D roll   Q E rudder   SHIFT / Z throttle   F flaps   B brakes   SPACE drop   C view', w / 2, h - 22, { size: 14, weight: 600, align: 'center', colour: 'rgba(246, 240, 224, 0.7)' });
}

function wrapText(ctx, text, x, y, width, lineHeight, style) {
  ctx.font = `${style.weight} ${style.size}px sans-serif`;
  let line = '', row = 0;
  for (const word of text.split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > width * 0.96 && line) {
      label(ctx, line, x, y + row * lineHeight, style);
      line = word; row += 1;
    } else line = trial;
  }
  if (line) label(ctx, line, x, y + row * lineHeight, style);
  return row + 1;
}

/** The control list, shown when paused or when H is held on the title. */
export function drawControlsCard(ctx, w, h, heading, footer) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.6)'; ctx.fillRect(0, 0, w, h);
  const cw = 620, ch = 110 + CONTROL_LIST.length * 34 + 50, x = (w - cw) / 2, y = (h - ch) / 2;
  plate(ctx, x, y, cw, ch, 14, AMBER, 'rgba(10, 20, 30, 0.94)');
  label(ctx, heading, w / 2, y + 44, { size: 38, weight: 800, align: 'center', colour: AMBER, spacing: 6, edge: false });
  CONTROL_LIST.forEach(([keys, action], i) => {
    label(ctx, keys, x + 270, y + 100 + i * 34, { size: 19, weight: 800, align: 'right', colour: CYAN, edge: false });
    label(ctx, action, x + 300, y + 100 + i * 34, { size: 19, weight: 600, edge: false });
  });
  label(ctx, footer, w / 2, y + ch - 30, { size: 17, weight: 700, align: 'center', colour: 'rgba(246, 240, 224, 0.85)', edge: false });
}

/** The first seconds of a sortie: its goal and its tips, in a band across the lower third. */
export function drawBriefing(ctx, w, h, mission, fade) {
  ctx.globalAlpha = fade;
  const top = h * 0.235;
  plate(ctx, w / 2 - 380, top, 760, 112, 12, AMBER, 'rgba(10, 20, 30, 0.86)');
  label(ctx, mission.name.toUpperCase(), w / 2, top + 26, { size: 22, weight: 800, align: 'center', colour: AMBER, spacing: 4, edge: false });
  label(ctx, mission.goal, w / 2, top + 56, { size: 18, weight: 700, align: 'center', edge: false });
  label(ctx, mission.tips[0], w / 2, top + 84, { size: 15, weight: 600, align: 'center', colour: CYAN, edge: false });
  ctx.globalAlpha = 1;
}

/** `debrief`: { mission, result, crashed, complete, time, isRecord, best, reveal }. */
export function drawDebrief(ctx, w, h, debrief) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.16)'; ctx.fillRect(0, 0, w, h);
  const { result } = debrief, rows = result.lines.length;
  const cw = 610, ch = 250 + rows * 46 + 96, x = w - cw - 36, y = Math.max(20, (h - ch) / 2), cx = x + cw / 2;
  plate(ctx, x, y, cw, ch, 16, debrief.crashed ? RED : AMBER, 'rgba(10, 20, 30, 0.93)');
  const title = debrief.crashed ? 'AIRCRAFT LOST' : debrief.complete ? 'SORTIE COMPLETE' : 'SORTIE CUT SHORT';
  label(ctx, title, cx, y + 48, { size: 44, weight: 800, align: 'center', colour: debrief.crashed ? RED : AMBER, spacing: 6, edge: false });
  label(ctx, `${debrief.mission.name}   ·   flight time ${formatClock(debrief.time)}`, cx, y + 90, { size: 18, weight: 700, align: 'center', colour: CYAN, edge: false });
  ctx.fillStyle = 'rgba(255, 214, 140, 0.4)'; ctx.fillRect(x + 30, y + 114, cw - 60, 2);
  result.lines.forEach((line, i) => {
    const ly = y + 146 + i * 46;
    label(ctx, line.label, x + 36, ly - 8, { size: 20, weight: 800, edge: false });
    label(ctx, line.detail, x + 36, ly + 14, { size: 14, weight: 600, colour: 'rgba(246, 240, 224, 0.7)', edge: false });
    label(ctx, line.points ? `+${grouped(line.points)}` : '—', x + cw - 36, ly, { size: 24, weight: 800, align: 'right', colour: line.points ? GREEN : 'rgba(246, 240, 224, 0.5)', edge: false });
  });
  const ty = y + 146 + rows * 46 + 14;
  ctx.fillStyle = 'rgba(255, 214, 140, 0.4)'; ctx.fillRect(x + 30, ty - 20, cw - 60, 2);
  label(ctx, 'TOTAL', x + 36, ty + 16, { size: 22, weight: 800, colour: AMBER, spacing: 4, edge: false });
  label(ctx, grouped(result.total), x + cw - 36, ty + 16, { size: 46, weight: 800, align: 'right', edge: false });
  for (let m = 0; m < 3; m += 1) {
    medalDisc(ctx, x + 46 + m * 152, ty + 76, 17, m, result.medal >= m);
    label(ctx, MEDALS[m], x + 70 + m * 152, ty + 70, { size: 12, weight: 800, colour: result.medal >= m ? CREAM : 'rgba(246, 240, 224, 0.4)', edge: false });
    label(ctx, grouped(debrief.mission.medals[m]), x + 70 + m * 152, ty + 88, { size: 13, weight: 600, colour: 'rgba(246, 240, 224, 0.55)', edge: false });
  }
  label(ctx, debrief.isRecord ? 'NEW BEST!' : `BEST ${grouped(debrief.best)}`, x + cw - 36, ty + 78, { size: 18, weight: 800, align: 'right', colour: debrief.isRecord ? GREEN : CYAN, edge: false });
  label(ctx, 'ENTER  fly it again        ESC  back to the hangar', cx, y + ch - 28, { size: 17, weight: 700, align: 'center', colour: 'rgba(246, 240, 224, 0.9)', edge: false });
}
