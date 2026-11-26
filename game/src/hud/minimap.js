// The chart: a round, heading-up map of the isles with the Tern at its centre, the runways,
// the beacons still to fly and the drop zones still to serve.
import { AMBER, GREEN, label } from './drawing.js';
import { AIRFIELDS, runwayPoint } from '../world/airfields.js';
import { CHART_SIZE } from '../world/groundTexture.js';

let chartCanvas = null;

/** Turn the baked chart pixels into a canvas once. */
function chartImage(chart) {
  if (!chartCanvas) {
    chartCanvas = document.createElement('canvas');
    chartCanvas.width = chartCanvas.height = CHART_SIZE;
    chartCanvas.getContext('2d').putImageData(new ImageData(chart, CHART_SIZE, CHART_SIZE), 0, 0);
  }
  return chartCanvas;
}

/**
 * Draw the chart at (cx, cy) with radius r. `view` is { chart, landSize, position, heading,
 * rings, zones }; `metres` is how far the edge of the chart is from the aircraft.
 */
export function drawMinimap(ctx, cx, cy, r, view, metres = 2600) {
  const scale = r / metres, land = view.landSize;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = '#0b2f47'; ctx.fill();
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-view.heading);
  ctx.translate(-view.position[0] * scale, -view.position[2] * scale);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(chartImage(view.chart), (-land / 2) * scale, (-land / 2) * scale, land * scale, land * scale);
  for (const field of AIRFIELDS) {
    const a = runwayPoint(field, -field.length / 2, 0), b = runwayPoint(field, field.length / 2, 0);
    ctx.beginPath(); ctx.moveTo(a[0] * scale, a[2] * scale); ctx.lineTo(b[0] * scale, b[2] * scale);
    ctx.lineWidth = 5; ctx.strokeStyle = '#101418'; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#f6f0e0'; ctx.stroke();
  }
  for (const ring of view.rings) {
    if (ring.state !== 'next' && ring.state !== 'waiting') continue;
    const next = ring.state === 'next';
    ctx.beginPath(); ctx.arc(ring.position[0] * scale, ring.position[2] * scale, next ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = ring.kind === 'fuel' ? GREEN : next ? AMBER : 'rgba(155, 233, 255, 0.9)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#101418'; ctx.stroke();
  }
  for (const zone of view.zones) {
    ctx.beginPath(); ctx.arc(zone.x * scale, zone.z * scale, 6, 0, Math.PI * 2);
    ctx.lineWidth = 3; ctx.strokeStyle = zone.delivered ? GREEN : AMBER; ctx.stroke();
  }
  ctx.restore();
  // Rim, north mark and the aircraft.
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8, 16, 24, 0.85)'; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255, 214, 140, 0.7)'; ctx.stroke();
  const nx = cx + Math.sin(-view.heading) * (r - 2), ny = cy - Math.cos(-view.heading) * (r - 2);
  ctx.beginPath(); ctx.arc(nx, ny, 10, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8, 16, 24, 0.9)'; ctx.fill();
  label(ctx, 'N', nx, ny + 1, { size: 13, weight: 800, align: 'center', colour: AMBER, edge: false });
  ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx - 8, cy + 8); ctx.lineTo(cx, cy + 3); ctx.lineTo(cx + 8, cy + 8); ctx.closePath();
  ctx.fillStyle = '#fff6dc'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#101418'; ctx.stroke();
}
