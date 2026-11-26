// Lays out the whole 2D overlay for one frame: which screen is up, and in flight where the tapes,
// gauges, chart and cockpit frame go for the chase view and for the cockpit view.
import { plate } from './drawing.js';
import { drawFlightHud } from './flightHud.js';
import { drawGauges } from './instruments.js';
import { drawCockpitFrame, panelTop } from './cockpitFrame.js';
import { drawMinimap } from './minimap.js';
import { drawLensFlare, drawVignette } from './lensFlare.js';
import { drawBriefing, drawControlsCard, drawDebrief, drawLoading, drawTitle } from './screens.js';

/** The overlay is designed on a 1280 by 800 sheet and scaled to fit the window. */
const SHEET_WIDTH = 1280;
const SHEET_HEIGHT = 800;

export function createHud(canvas, pixelRatioLimit = 2) {
  const ctx = canvas.getContext('2d');

  /** Match the canvas to the window and return the sheet size in design units. */
  function fitSheet() {
    const ratio = Math.min(globalThis.devicePixelRatio || 1, pixelRatioLimit);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio)), height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const scale = Math.min(width / SHEET_WIDTH, height / SHEET_HEIGHT);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width / scale, height / scale);
    return { w: width / scale, h: height / scale };
  }

  /** Tapes, gauges, chart and frame for the chase view. */
  function chaseLayout(w, h, view) {
    drawFlightHud(ctx, w, h, view.readings, view.time);
    plate(ctx, w / 2 - 316, h - 116, 632, 108, 14, 'rgba(255, 196, 110, 0.5)', 'rgba(14, 20, 26, 0.78)');
    drawGauges(ctx, w / 2, h - 62, 44, 102, view.readings);
    drawMinimap(ctx, w - 114, h - 114, 90, view.chart);
  }

  /** The same instruments set into the cockpit's panel. */
  function cockpitLayout(w, h, view) {
    drawCockpitFrame(ctx, w, h, view.time, view.readings.stickX, view.readings.stickY);
    drawGauges(ctx, w / 2 + 158, panelTop(h) + (h - panelTop(h)) / 2 + 30, 58, 132, view.readings);
    drawFlightHud(ctx, w, h, view.readings, view.time);
    drawMinimap(ctx, w - 119, 138, 52, view.chart, 2200);
  }

  return {
    /**
     * Draw the overlay. `view`: { mode: 'loading' | 'title' | 'flight' | 'debrief', time, frame,
     * sunStrength, cockpit, readings, chart, briefing, paused, help, menu, debrief, loadingText }.
     */
    draw(view) {
      const { w, h } = fitSheet();
      if (view.mode === 'loading') { drawLoading(ctx, w, h, view.loadingText); return; }
      drawLensFlare(ctx, w, h, view.frame, view.sunStrength);
      drawVignette(ctx, w, h);
      if (view.mode === 'title') {
        drawTitle(ctx, w, h, view.menu);
        if (view.help) drawControlsCard(ctx, w, h, 'CONTROLS', 'H  close');
        return;
      }
      if (view.mode === 'flight') {
        if (view.cockpit) cockpitLayout(w, h, view);
        else chaseLayout(w, h, view);
        if (view.briefing) drawBriefing(ctx, w, h, view.briefing.mission, view.briefing.fade);
        if (view.paused) drawControlsCard(ctx, w, h, 'PAUSED', 'P  resume        R  restart        ESC  back to the hangar');
        return;
      }
      if (view.mode === 'debrief') drawDebrief(ctx, w, h, view.debrief);
    },
  };
}
