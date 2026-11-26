// Scoring: what a sortie was worth, line by line, and the medal it earned.
import { SINK_FIRM, SINK_HARD } from '../flight/landingGear.js';

export const MEDALS = ['Bronze Feather', 'Silver Wing', 'Gold Tern'];

/** Name and points for a touchdown: sink rate first, then how near the centreline it was. */
export function gradeLanding(touchdown) {
  if (!touchdown) return { name: 'No landing', points: 0, detail: '' };
  if (!touchdown.field) return { name: 'Off-field landing', points: 120, detail: 'down safe, but not on a runway' };
  const sink = touchdown.sink;
  const name = sink < 0.9 ? 'Feather-soft landing' : sink < SINK_FIRM ? 'Smooth landing' : sink < SINK_HARD ? 'Firm landing' : 'Hard landing';
  const base = sink < 0.9 ? 650 : sink < SINK_FIRM ? 500 : sink < SINK_HARD ? 320 : 120;
  const line = Math.round(Math.max(0, 250 - touchdown.centreline * 16));
  return { name, points: base + line, detail: `${sink.toFixed(1)} m/s sink, ${touchdown.centreline.toFixed(0)} m off centreline` };
}

/** Index of the medal a total earns against [bronze, silver, gold] thresholds, or -1 for none. */
export function medalFor(total, thresholds) {
  let medal = -1;
  for (let i = 0; i < thresholds.length; i += 1) if (total >= thresholds[i]) medal = i;
  return medal;
}

/**
 * Add up a finished sortie. `run` is the mission run; returns the lines of the debrief, the
 * total and the medal index. A crash keeps what was earned in the air but nothing for arriving.
 */
export function tallyScore(run, aircraft) {
  const lines = [];
  const beacons = run.rings.filter((ring) => ring.kind === 'beacon');
  if (beacons.length) {
    const threaded = beacons.filter((ring) => ring.state === 'threaded');
    lines.push({ label: 'Beacon rings', detail: `${threaded.length} of ${beacons.length} threaded`, points: threaded.reduce((sum, ring) => sum + ring.points, 0) });
  }
  if (run.zones.length) {
    const delivered = run.zones.filter((zone) => zone.delivered);
    const nearest = delivered.length ? Math.min(...delivered.map((zone) => zone.miss)) : 0;
    lines.push({ label: 'Mail delivered', detail: delivered.length ? `${delivered.length} of ${run.zones.length} zones, best ${nearest.toFixed(0)} m from centre` : 'no sack found its zone', points: delivered.reduce((sum, zone) => sum + zone.points, 0) });
  }
  const fuelRings = run.rings.filter((ring) => ring.kind === 'fuel' && ring.state === 'threaded').length;
  if (fuelRings) lines.push({ label: 'Fuel drums caught', detail: `${fuelRings} green ring${fuelRings > 1 ? 's' : ''}`, points: fuelRings * 150 });
  const crashed = aircraft.crashed;
  if (crashed) {
    lines.push({ label: 'Aircraft lost', detail: aircraft.crashCause, points: 0 });
  } else {
    const home = run.touchdown && run.touchdown.field && run.touchdown.field.id === run.destination.id;
    const landing = gradeLanding(run.touchdown);
    lines.push({ label: home || !run.touchdown || !run.touchdown.field ? landing.name : 'Landed at the wrong strip', detail: landing.detail, points: home ? landing.points : Math.min(landing.points, 120) });
    if (run.complete) {
      const spare = Math.max(0, run.def.parSeconds - run.time);
      lines.push({ label: 'Time', detail: `${formatClock(run.time)} against a par of ${formatClock(run.def.parSeconds)}`, points: Math.round(spare * 6) });
      lines.push({ label: 'Fuel in the tank', detail: `${aircraft.fuel.toFixed(1)} litres saved`, points: Math.round(aircraft.fuel * 14) });
      lines.push({ label: 'Airframe', detail: `${Math.round(aircraft.hull)}% sound`, points: Math.round(aircraft.hull * 5) });
    }
  }
  const total = lines.reduce((sum, line) => sum + line.points, 0);
  return { lines, total, medal: crashed || !run.complete ? -1 : medalFor(total, run.def.medals) };
}

/** Seconds as m:ss. */
export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
