// The Tern Mk II built part by part: hull, high wing on struts, tail, tricycle gear, and the
// moving parts (ailerons, flaps, elevator, rudder, propeller) as separate meshes on their hinges.
// Local axes: +x right, +y up, -z forward. The wheels touch at y = -1.32.
import { rotationY, rotationZ } from '../math/mat4.js';
import { MeshBuilder } from './meshBuilder.js';

const CREAM = [0.95, 0.9, 0.78];
const VERMILION = [0.84, 0.22, 0.11];
const TEAL = [0.09, 0.3, 0.34];
const GLASS = [0.2, 0.34, 0.44, 0.22];
const TYRE = [0.07, 0.07, 0.08];
const STEEL = [0.62, 0.64, 0.66];
const DARK = [0.16, 0.15, 0.15];

/** Where the wing's trailing edge runs, so the flaps and ailerons hinge on it. */
const WING = { rootChord: 1.62, tipChord: 1.12, leading: -1.22, height: 1.1, halfSpan: 5.5, dihedral: 0.035 };

function wingStation(x) {
  const t = Math.abs(x) / WING.halfSpan;
  return { x, y: WING.height + Math.abs(x) * WING.dihedral, z: WING.leading + t * 0.18, chord: WING.rootChord + (WING.tipChord - WING.rootChord) * t, thick: 0.26 - 0.1 * t };
}

/** Hinge of a trailing-edge surface between spanwise x0 and x1: its midpoint and its sweep. */
function trailingHinge(x0, x1) {
  const a = wingStation(x0), b = wingStation(x1);
  return { position: [(x0 + x1) / 2, (a.y + b.y) / 2 + 0.01, (a.z + a.chord + b.z + b.chord) / 2 - 0.02], span: Math.abs(x1 - x0) };
}

function buildHull() {
  const m = new MeshBuilder();
  const sections = [
    { z: -3.05, y: -0.05, rx: 0.34, ry: 0.36 }, { z: -2.72, y: -0.03, rx: 0.5, ry: 0.52 }, { z: -1.85, y: 0, rx: 0.58, ry: 0.6 },
    { z: -1.3, y: 0.17, rx: 0.61, ry: 0.79 }, { z: -0.8, y: 0.24, rx: 0.62, ry: 0.88 }, { z: 0.55, y: 0.22, rx: 0.6, ry: 0.84 },
    { z: 1.6, y: 0.16, rx: 0.44, ry: 0.56 }, { z: 3.0, y: 0.18, rx: 0.24, ry: 0.32 }, { z: 4.35, y: 0.27, rx: 0.07, ry: 0.15 },
  ];
  m.loft(sections, 12, (section, side, sine) => {
    if (section < 2) return sine < -0.6 ? VERMILION : TEAL;
    if (section === 2) return sine > 0.2 ? GLASS : sine < -0.4 ? VERMILION : CREAM;
    if (section === 3 || section === 4) return sine > 0.15 && sine < 0.9 ? GLASS : sine < -0.4 ? VERMILION : CREAM;
    if (section === 7) return VERMILION;
    return sine < -0.4 ? VERMILION : CREAM;
  });
  // The firewall: a bulkhead behind the engine, which closes the cowl when seen from the cockpit.
  m.loft([{ z: -1.93, y: 0, rx: 0.565, ry: 0.585 }, { z: -1.9, y: 0, rx: 0.565, ry: 0.585 }], 12, () => [0.11, 0.33, 0.37]);
  // Spinner, exhaust stubs and the air intake under the cowl.
  m.loft([{ z: -3.5, y: -0.05, rx: 0.03, ry: 0.03 }, { z: -3.3, y: -0.05, rx: 0.16, ry: 0.16 }, { z: -3.05, y: -0.05, rx: 0.23, ry: 0.23 }], 10, () => VERMILION);
  m.beam([0.42, -0.42, -2.5], [0.5, -0.62, -1.9], 0.09, DARK);
  m.box(0, -0.52, -2.6, 0.34, 0.16, 0.5, DARK);

  // Wing: one piece from tip to tip, vermilion tips, on four struts.
  const spans = [-5.5, -4.5, -0.62, 0.62, 4.5, 5.5];
  m.wing(spans.map(wingStation), (panel) => (panel === 0 || panel === 4 ? VERMILION : CREAM));
  for (const side of [-1, 1]) {
    const mount = wingStation(side * 2.7);
    m.beam([side * 0.56, -0.28, -0.72], [side * 2.7, mount.y - 0.02, mount.z + 0.35], 0.075, CREAM);
    m.beam([side * 0.56, -0.28, 0.12], [side * 2.7, mount.y - 0.02, mount.z + 1.0], 0.065, CREAM);
    // Navigation lights: red to port, green to starboard.
    const tip = wingStation(side * 5.5);
    m.box(side * 5.54, tip.y + 0.03, tip.z + 0.3, 0.09, 0.09, 0.2, side < 0 ? [1, 0.12, 0.08, 1] : [0.1, 1, 0.3, 1]);
  }
  m.box(-2.2, WING.height + 0.05, WING.leading + 0.02, 0.3, 0.1, 0.06, [1, 0.96, 0.8, 1]);

  // Tailplane and fin.
  const tail = (x) => ({ x, y: 0.32, z: 3.42 + Math.abs(x) * 0.12, chord: 0.86 - Math.abs(x) * 0.15, thick: 0.1 });
  m.wing([-1.95, -0.08, 0.08, 1.95].map(tail), () => CREAM);
  m.push(rotationZ(Math.PI / 2));
  m.wing([{ x: 0.3, y: 0, z: 3.05, chord: 1.28, thick: 0.1 }, { x: 1.0, y: 0, z: 3.5, chord: 0.86, thick: 0.08 }, { x: 1.78, y: 0, z: 3.86, chord: 0.52, thick: 0.06 }], (panel) => (panel === 1 ? CREAM : VERMILION));
  m.pop();
  m.box(0, 1.84, 4.2, 0.07, 0.07, 0.12, [1, 1, 1, 1]);
  m.beam([0, 1.1, 0.9], [0, 1.62, 1.15], 0.035, DARK);

  // Tricycle gear: a nose wheel and two main wheels on sprung legs.
  const wheel = (x, y, z, radius, width) => {
    m.push(rotationY(Math.PI / 2));
    m.loft([{ z: x - width / 2, x: -z, y, rx: radius, ry: radius }, { z: x + width / 2, x: -z, y, rx: radius, ry: radius }], 10, () => TYRE);
    m.loft([{ z: x - width / 2 - 0.02, x: -z, y, rx: radius * 0.5, ry: radius * 0.5 }, { z: x + width / 2 + 0.02, x: -z, y, rx: radius * 0.5, ry: radius * 0.5 }], 8, () => STEEL);
    m.pop();
  };
  m.beam([0, -0.4, -2.2], [0, -1.04, -2.3], 0.08, STEEL);
  wheel(0, -1.07, -2.3, 0.25, 0.14);
  for (const side of [-1, 1]) {
    m.beam([side * 0.46, -0.42, -0.06], [side * 1.14, -0.98, 0.04], 0.11, CREAM);
    wheel(side * 1.2, -1.02, 0.04, 0.3, 0.18);
    m.loft([{ z: -0.38, x: side * 1.2, y: -0.9, rx: 0.02, ry: 0.02 }, { z: -0.1, x: side * 1.2, y: -0.88, rx: 0.15, ry: 0.2 }, { z: 0.3, x: side * 1.2, y: -0.86, rx: 0.14, ry: 0.17 }, { z: 0.62, x: side * 1.2, y: -0.84, rx: 0.02, ry: 0.03 }], 6, () => VERMILION, Math.PI);
  }
  return m.build();
}

/** A control surface as a thin slab trailing back from its hinge line (the local x axis). */
function buildSurface(span, chord, colour) {
  const m = new MeshBuilder();
  m.wing([{ x: -span / 2, y: 0, z: 0, chord, thick: 0.07 }, { x: span / 2, y: 0, z: 0, chord, thick: 0.07 }], () => colour);
  return m.build();
}

function buildPropeller() {
  const m = new MeshBuilder();
  for (const turn of [0, Math.PI]) {
    // The blade is lofted along its own length, laid out radially, then twisted to its pitch.
    m.push(rotationZ(turn));
    m.push(rotationY(Math.PI / 2));
    m.push(rotationZ(0.5));
    m.loft([{ z: 0.12, y: 0, rx: 0.035, ry: 0.05 }, { z: 0.55, y: 0, rx: 0.02, ry: 0.1 }, { z: 1.02, y: 0, rx: 0.012, ry: 0.07 }, { z: 1.08, y: 0, rx: 0.008, ry: 0.02 }], 6, (section) => (section === 2 ? [0.95, 0.8, 0.2] : DARK));
    m.pop();
    m.pop();
    m.pop();
  }
  return m.build();
}

/** The blur of a spinning propeller: a disc whose spokes carry more or less shadow. */
function buildPropellerDisc() {
  const m = new MeshBuilder();
  const spokes = 36, radii = [0.16, 0.5, 0.92, 1.1], shade = [0.0, 0.42, 0.24, 0.0];
  for (let i = 0; i < spokes; i += 1) {
    const a0 = (i / spokes) * Math.PI * 2, a1 = ((i + 1) / spokes) * Math.PI * 2;
    const streak = 0.55 + 0.45 * Math.cos(i * (Math.PI * 2 / spokes) * 2);
    for (let k = 0; k < radii.length - 1; k += 1) {
      const p = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
      const tint = k === 2 ? [0.9, 0.78, 0.3] : [0.2, 0.2, 0.2];
      m.quad(p(a0, radii[k]), p(a1, radii[k]), p(a1, radii[k + 1]), p(a0, radii[k + 1]), [0, 0, 1], [tint[0], tint[1], tint[2], Math.max(shade[k], shade[k + 1]) * streak]);
    }
  }
  return m.build();
}

/**
 * All the Tern's meshes and where its moving parts hinge. Surfaces list their hinge position,
 * which axis they turn about ('x' for wing and tail surfaces, 'y' for the rudder) and their throw.
 */
export function buildTern() {
  const flapLeft = trailingHinge(-2.75, -0.75), flapRight = trailingHinge(0.75, 2.75);
  const aileronLeft = trailingHinge(-5.25, -2.85), aileronRight = trailingHinge(2.85, 5.25);
  return {
    hull: buildHull(),
    propeller: buildPropeller(),
    propellerDisc: buildPropellerDisc(),
    hub: [0, -0.05, -3.22],
    surfaces: [
      // A positive turn about a hinge lowers the trailing edge; the rudder's swings it to starboard.
      { name: 'aileronLeft', mesh: buildSurface(aileronLeft.span, 0.34, VERMILION), hinge: aileronLeft.position, axis: 'x', sweep: -0.058, bank: -WING.dihedral, drive: 'aileron', gain: 0.38 },
      { name: 'aileronRight', mesh: buildSurface(aileronRight.span, 0.34, VERMILION), hinge: aileronRight.position, axis: 'x', sweep: 0.058, bank: WING.dihedral, drive: 'aileron', gain: -0.38 },
      { name: 'flapLeft', mesh: buildSurface(flapLeft.span, 0.4, CREAM), hinge: flapLeft.position, axis: 'x', sweep: -0.058, bank: -WING.dihedral, drive: 'flaps', gain: 0.6 },
      { name: 'flapRight', mesh: buildSurface(flapRight.span, 0.4, CREAM), hinge: flapRight.position, axis: 'x', sweep: 0.058, bank: WING.dihedral, drive: 'flaps', gain: 0.6 },
      { name: 'elevator', mesh: buildSurface(3.7, 0.36, VERMILION), hinge: [0, 0.33, 4.2], axis: 'x', sweep: 0, bank: 0, drive: 'elevator', gain: -0.42 },
      { name: 'rudder', mesh: buildSurface(1.45, 0.42, CREAM), hinge: [0, 1.08, 4.3], axis: 'y', sweep: 0, bank: 0, drive: 'rudder', gain: 0.45 },
    ],
  };
}
