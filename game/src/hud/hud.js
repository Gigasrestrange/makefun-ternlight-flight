// Lays out the whole 2D overlay for one frame: which screen is up, and in flight where the tapes,
// gauges, chart and cockpit frame go for the chase view and for the cockpit view.
import { plate } from './drawing.js';
import { drawFlightHud } from './flightHud.js';
import { drawGauges } from './instruments.js';
import { drawCockpitFrame, panelTop } from './cockpitFrame.js';
import { drawMinimap } from './minimap.js';
import { drawControlsCard, drawDebrief, drawLoading, drawTitle } from './screens.js';

// The overlay is designed on a 1280 by 800 sheet and scaled to fit the window.
const SHEET_WIDTH = 1280, SHEET_HEIGHT = 800;

export function createHud(canvas, pixelRatioLimit = 2) {
  const ctx = canvas.getContext('2d');

  // Match the canvas to the window and return the sheet's size in design units.
  function fitSheet() {
    const ratio = Math.min(globalThis.devicePixelRatio || 1, pixelRatioLimit);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio)), height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const scale = Math.min(width / SHEET_WIDTH, height / SHEET_HEIGHT);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width / scale, height / scale);
    return [width / scale, height / scale];
  }

  // A soft darkening toward the corners that frames the view.
  function vignette(w, h) {
    const shade = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(10, 8, 24, 0.5)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  }

  return {
    // Draw the overlay. `view`: { mode: 'loading' | 'title' | 'flight' | 'debrief', time, cockpit,
    // readings, chart, paused, help, menu, debrief }.
    draw(view) {
      const [w, h] = fitSheet();
      if (view.mode === 'loading') return drawLoading(ctx, w, h);
      vignette(w, h);
      if (view.mode === 'title') {
        drawTitle(ctx, w, h, view.menu, view.time);
        if (view.help) drawControlsCard(ctx, w, h, 'CONTROLS', 'H  close');
      } else if (view.mode === 'debrief') drawDebrief(ctx, w, h, view.debrief);
      else {
        if (view.cockpit) {
          // The gauges sit in the cockpit's panel; the chart moves up under the score.
          drawCockpitFrame(ctx, w, h, view.readings.stickX, view.readings.stickY);
          drawGauges(ctx, w / 2 + 158, panelTop(h) + (h - panelTop(h)) / 2 + 30, 60, 132, view.readings);
          drawMinimap(ctx, w - 119, 138, 52, view.chart, 2200);
        } else {
          plate(ctx, w / 2 - 316, h - 124, 652, 116, 'rgba(255, 196, 110, 0.55)', 'rgba(14, 20, 26, 0.8)');
          drawGauges(ctx, w / 2 + 10, h - 66, 48, 108, view.readings);
          drawMinimap(ctx, w - 114, h - 114, 90, view.chart);
        }
        drawFlightHud(ctx, w, h, view.readings, view.time);
        if (view.paused) drawControlsCard(ctx, w, h, 'PAUSED', 'P  resume        R  restart        ESC  back to the hangar');
      }
      return undefined;
    },
  };
}
