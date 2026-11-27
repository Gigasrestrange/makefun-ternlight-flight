// The chart: a round, heading-up map of the isles with the Tern at its centre, the runways,
// the beacons still to fly and the drop zones still to serve.
import { AMBER, GREEN, disc, shape, text } from './drawing.js';
import { AIRFIELDS, runwayPoint } from '../world/airfields.js';

let chartCanvas = null;

// Draw the chart at (cx, cy) with radius r. `view`: { pixels, landSize, position, heading, rings,
// zones }; `metres` is how far the edge of the chart is from the aircraft.
export function drawMinimap(ctx, cx, cy, r, view, metres = 2600) {
  if (!chartCanvas) {
    chartCanvas = document.createElement('canvas');
    const size = Math.sqrt(view.pixels.length / 4);
    chartCanvas.width = chartCanvas.height = size;
    chartCanvas.getContext('2d').putImageData(new ImageData(view.pixels, size, size), 0, 0);
  }
  const scale = r / metres, land = view.landSize * scale, north = -view.heading;
  ctx.save();
  disc(ctx, cx, cy, r, '#0b2f47');
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(north);
  ctx.translate(-view.position[0] * scale, -view.position[2] * scale);
  ctx.drawImage(chartCanvas, -land / 2, -land / 2, land, land);
  for (const field of AIRFIELDS) {
    const ends = [-1, 1].map((way) => runwayPoint(field, (way * field.length) / 2, 0)).map((p) => [p[0] * scale, p[2] * scale]);
    shape(ctx, ends, null, '#101418', 5);
    shape(ctx, ends, null, '#f6f0e0', 2.5);
  }
  for (const ring of view.rings) {
    const next = ring.state === 'next';
    if (next || ring.state === 'waiting') disc(ctx, ring.position[0] * scale, ring.position[2] * scale, next ? 5.5 : 3.5, ring.kind === 'fuel' ? GREEN : next ? AMBER : '#9be9ff', '#101418');
  }
  for (const zone of view.zones) disc(ctx, zone.x * scale, zone.z * scale, 6, null, zone.delivered ? GREEN : AMBER, 3);
  ctx.restore();
  // Rim, north mark and the aircraft.
  disc(ctx, cx, cy, r, null, 'rgba(8, 16, 24, 0.85)', 4);
  disc(ctx, cx, cy, r, null, 'rgba(255, 214, 140, 0.7)');
  const nx = cx + Math.sin(north) * (r - 2), ny = cy - Math.cos(north) * (r - 2);
  disc(ctx, nx, ny, 10, 'rgba(8, 16, 24, 0.9)');
  text(ctx, 'N', nx, ny + 1, 13, AMBER, 'center', false, 800);
  shape(ctx, [[cx, cy - 11], [cx - 8, cy + 8], [cx, cy + 3], [cx + 8, cy + 8]], '#fff6dc', '#101418', 1.5);
}
