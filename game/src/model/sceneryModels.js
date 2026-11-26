// Low-poly models for everything on the isles: trees, cottages, church, hangar, control tower,
// lighthouse, windmill and its sails, boats, haystacks, cloud puffs, beacon hoops and mail sacks.
// A face coloured pure white takes its instance's own tint (roofs, sails).
import { MeshBuilder } from './meshBuilder.js';

const TINTED = [1, 1, 1];
const TRUNK = [0.36, 0.25, 0.16];
const STONE = [0.82, 0.78, 0.7];
const SLATE = [0.3, 0.33, 0.4];
const CONCRETE = [0.74, 0.73, 0.7];

function pine() {
  const m = new MeshBuilder();
  m.spire(0, 0, 0, 3.4, 0.45, 0.35, 5, TRUNK);
  m.spire(0, 0, 2.6, 9.5, 3.7, 0.9, 6, [0.11, 0.27, 0.17]);
  m.spire(0, 0, 7.4, 15.5, 2.7, 0, 6, [0.16, 0.35, 0.2]);
  return m.build();
}

function oak() {
  const m = new MeshBuilder();
  m.spire(0, 0, 0, 5, 0.55, 0.4, 5, TRUNK);
  m.ball(0, 7.6, 0, 4.6, 3.9, 4.6, 0, (height) => [0.24 + height * 0.07, 0.42 + height * 0.1, 0.16 + height * 0.03]);
  return m.build();
}

/** A gabled roof over a (width x depth) footprint: eaves at y0, ridge along x at y1. */
function gable(m, width, depth, y0, y1, colour, wall) {
  const w = width / 2 + 0.4, d = depth / 2 + 0.4, inside = [0, y0, 0];
  m.quad([-w, y0, -d], [w, y0, -d], [w, y1, 0], [-w, y1, 0], inside, colour);
  m.quad([-w, y0, d], [w, y0, d], [w, y1, 0], [-w, y1, 0], inside, colour);
  m.triangle([-w + 0.4, y0, -d + 0.4], [-w + 0.4, y0, d - 0.4], [-w + 0.4, y1, 0], inside, wall);
  m.triangle([w - 0.4, y0, -d + 0.4], [w - 0.4, y0, d - 0.4], [w - 0.4, y1, 0], inside, wall);
}

function house() {
  const m = new MeshBuilder(), wall = [0.94, 0.9, 0.8];
  m.box(0, 2.3, 0, 10, 5.6, 7, wall);
  gable(m, 10, 7, 4.9, 8.4, TINTED, wall);
  m.box(2.8, 7.6, 1.2, 1, 3, 1, [0.5, 0.36, 0.3]);
  m.box(0, 1.4, 3.52, 1.3, 2.6, 0.1, [0.3, 0.22, 0.18]);
  for (const x of [-3, 3]) m.box(x, 2.8, 3.52, 1.4, 1.3, 0.1, [1, 0.82, 0.45, 0.75]);
  return m.build();
}

function church() {
  const m = new MeshBuilder();
  m.box(0, 4, 4, 9, 9, 18, STONE);
  const inside = [0, 8, 4];
  m.quad([-5, 8, -5.4], [-5, 8, 13.4], [0, 12.5, 13.4], [0, 12.5, -5.4], inside, SLATE);
  m.quad([5, 8, -5.4], [5, 8, 13.4], [0, 12.5, 13.4], [0, 12.5, -5.4], inside, SLATE);
  m.triangle([-4.5, 8, 13], [4.5, 8, 13], [0, 12.5, 13], inside, STONE);
  m.box(0, 10, -7, 6.4, 21, 6.4, STONE);
  m.spire(0, -7, 20.4, 31, 4.2, 0, 4, SLATE);
  m.box(0, 15.5, -3.75, 1.6, 2.6, 0.1, [1, 0.8, 0.4, 0.8]);
  return m.build();
}

function hangar() {
  const m = new MeshBuilder(), skin = [0.6, 0.66, 0.64];
  const arch = (z) => ({ z, y: 0, rx: 13, ry: 10.5 });
  m.loft([arch(-15), arch(-5), arch(5), arch(15)], 9, (section, side) => (side === 4 ? [0.82, 0.26, 0.14] : section === 1 ? [0.55, 0.61, 0.59] : skin), Math.PI);
  m.box(0, 3.6, -15.05, 17, 7.2, 0.2, [0.13, 0.14, 0.16]);
  m.box(0, 7.9, -15.1, 5, 0.9, 0.2, [1, 0.85, 0.5, 0.9]);
  return m.build();
}

function controlTower() {
  const m = new MeshBuilder();
  m.box(0, 7.5, 0, 6, 15, 6, CONCRETE);
  m.box(0, 3, 6, 9, 6, 7, CONCRETE);
  m.box(0, 15.4, 0, 9.4, 0.8, 9.4, [0.5, 0.5, 0.52]);
  m.box(0, 17.4, 0, 8.2, 3.2, 8.2, [0.65, 0.92, 1, 0.7]);
  m.box(0, 19.3, 0, 9.6, 0.6, 9.6, [0.82, 0.26, 0.14]);
  m.beam([2.5, 19.6, 2.5], [2.5, 25, 2.5], 0.2, [0.3, 0.3, 0.32]);
  m.box(2.5, 25.2, 2.5, 0.6, 0.6, 0.6, [1, 0.15, 0.1, 1]);
  return m.build();
}

function lighthouse() {
  const m = new MeshBuilder(), red = [0.82, 0.2, 0.14], white = [0.96, 0.95, 0.9];
  const bands = 5, base = 5.2, top = 3.2, height = 33;
  for (let b = 0; b < bands; b += 1) {
    const y0 = (b / bands) * height, y1 = ((b + 1) / bands) * height;
    m.spire(0, 0, y0, y1, base + (top - base) * (b / bands), base + (top - base) * ((b + 1) / bands), 10, b % 2 ? red : white);
  }
  m.spire(0, 0, height, height + 1, 4.6, 4.6, 10, [0.2, 0.2, 0.22]);
  m.spire(0, 0, height + 1, height + 5.4, 2.6, 2.6, 8, [1, 0.93, 0.6, 1]);
  m.spire(0, 0, height + 5.4, height + 8.6, 3.3, 0, 8, red);
  m.box(7, 3, 2, 8, 6, 7, white);
  gable(m.push([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 7, 0, 2, 1]), 8, 7, 6, 8.6, red, white);
  m.pop();
  return m.build();
}

function windmill() {
  const m = new MeshBuilder();
  m.spire(0, 0, 0, 17, 4.4, 2.8, 8, [0.93, 0.9, 0.82]);
  m.spire(0, 0, 17, 21.5, 3.3, 0, 8, [0.42, 0.28, 0.2]);
  m.box(0, 2, 4.2, 1.6, 3.4, 0.4, [0.3, 0.22, 0.18]);
  m.beam([0, 18.2, 0], [0, 18.2, -4.2], 0.5, [0.3, 0.22, 0.18]);
  return m.build();
}

/** The four sails of a windmill, around the origin in the xy plane. */
function windmillSails() {
  const m = new MeshBuilder(), wood = [0.32, 0.23, 0.17], cloth = [0.95, 0.92, 0.82];
  for (let k = 0; k < 4; k += 1) {
    const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    m.push([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    m.beam([0, 0, 0], [0, 12.5, 0], 0.32, wood);
    m.box(1.25, 7.4, 0.1, 2.3, 9.4, 0.12, cloth);
    m.pop();
  }
  return m.build();
}

function boat() {
  const m = new MeshBuilder(), wood = [0.46, 0.3, 0.2];
  m.loft([{ z: -4.6, y: 0.9, rx: 0.1, ry: 0.5 }, { z: -2, y: 0.5, rx: 1.3, ry: 0.9 }, { z: 2.4, y: 0.5, rx: 1.4, ry: 0.9 }, { z: 3.8, y: 0.7, rx: 0.9, ry: 0.7 }], 6, (section, side, sine) => (sine > 0.3 ? [0.9, 0.86, 0.76] : wood));
  m.beam([0, 0.8, -0.6], [0, 9.6, -0.6], 0.16, wood);
  m.triangle([0, 1.8, -0.4], [0, 9.2, -0.5], [0.3, 1.8, 3.4], [-3, 4, 1], TINTED);
  m.triangle([0, 1.8, -0.4], [0, 9.2, -0.5], [0.3, 1.8, 3.4], [3, 4, 1], TINTED);
  m.triangle([0, 1.6, -0.9], [0, 8, -0.8], [0, 1.4, -4.2], [3, 4, -2], [0.97, 0.95, 0.9]);
  m.triangle([0, 1.6, -0.9], [0, 8, -0.8], [0, 1.4, -4.2], [-3, 4, -2], [0.97, 0.95, 0.9]);
  return m.build();
}

function haystack() {
  const m = new MeshBuilder();
  m.spire(0, 0, 0, 2.2, 2.2, 2, 7, [0.86, 0.72, 0.34]);
  m.spire(0, 0, 2.2, 3.8, 2.2, 0, 7, [0.8, 0.64, 0.28]);
  return m.build();
}

function cloudPuff() {
  const m = new MeshBuilder();
  m.ball(0, 0, 0, 1, 0.48, 0.9, 1, (height) => {
    // Warm white on top, a cool lilac underside, and enough glow that no face goes grey.
    const lit = 0.5 + 0.5 * height;
    return [0.86 + 0.14 * lit, 0.83 + 0.16 * lit, 0.9 + 0.08 * lit, 0.78];
  });
  return m.build();
}

function mailSack() {
  const m = new MeshBuilder();
  m.ball(0, 0, 0, 0.7, 0.9, 0.7, 0, () => [0.78, 0.62, 0.38]);
  m.box(0, 0.95, 0, 0.3, 0.3, 0.3, [0.84, 0.22, 0.11]);
  return m.build();
}

/** A bright hoop: `tube` is its thickness against a radius of 1. */
function hoop(tube, glow) {
  return new MeshBuilder().hoop(tube, 40, 6, [1, 1, 1, glow]).build();
}

/** A flat ring painted on the ground (inner to outer radius, radius 1 at the outside). */
function groundRing(inner) {
  const m = new MeshBuilder(), n = 48;
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    m.quad([Math.cos(a0) * inner, 0, Math.sin(a0) * inner], [Math.cos(a1) * inner, 0, Math.sin(a1) * inner], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [0, -1, 0], [1, 1, 1, 1]);
  }
  return m.build();
}

/** An open column of light, bright at the foot and fading with height (radius 1, height 1). */
function lightPillar() {
  const m = new MeshBuilder(), n = 12;
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const low0 = [Math.cos(a0), 0, Math.sin(a0)], low1 = [Math.cos(a1), 0, Math.sin(a1)];
    const top0 = [Math.cos(a0), 1, Math.sin(a0)], top1 = [Math.cos(a1), 1, Math.sin(a1)];
    const before = m.data.length;
    m.quad(low0, low1, top1, top0, [0, 0.5, 0], [1, 1, 1, 1]);
    for (let k = before; k < m.data.length; k += 10) m.data[k + 9] = 1 - m.data[k + 1];
  }
  return m.build();
}

/** Every scenery mesh by name. */
export function buildSceneryModels() {
  return {
    pine: pine(), oak: oak(), house: house(), church: church(), hangar: hangar(), tower: controlTower(),
    lighthouse: lighthouse(), windmill: windmill(), windmillSails: windmillSails(), boat: boat(), haystack: haystack(),
    cloud: cloudPuff(), mailSack: mailSack(), hoop: hoop(0.045, 1), hoopGlow: hoop(0.13, 1), groundRing: groundRing(0.88),
    groundDisc: groundRing(0.0), lightPillar: lightPillar(),
  };
}
