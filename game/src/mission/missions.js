// The three sorties of Ternlight. Each has its own goal: thread a ring course, drop mail on three
// villages, or nurse a nearly dry aircraft home.
import { DEG } from '../math/scalar.js';
import { airfieldById, runwayPoint } from '../world/airfields.js';
import { hangRing, layRingCourse } from './ringCourse.js';
import { markDropZone } from './mailDrop.js';

/** Walk east from a village until open ground just outside it: where its drop zone is painted. */
function openGroundBeside(terrain, place, reach) {
  for (let k = 0; k < 12; k += 1) {
    const angle = -0.6 + k * 0.5236;
    const x = place.x + Math.cos(angle) * reach, z = place.z + Math.sin(angle) * reach;
    if (terrain.heightAt(x, z) > 3 && terrain.normalAt(x, z)[1] > 0.985) return [x, z];
  }
  return [place.x, place.z];
}

export const MISSIONS = [
  {
    id: 'beacon-run',
    name: 'Beacon Run',
    goal: 'Thread nine beacon rings around Marrow, then land back at Gullhaven.',
    tips: ['Rings must be flown in order; the gold one is next.', 'Ease the throttle in the turns: fuel in the tank is points.'],
    fuel: 92, parSeconds: 380, medals: [3200, 4200, 4900],
    plan(world) {
      const home = airfieldById('gullhaven');
      const waypoints = [
        // East off the runway, north-west up to Whistle Sound and across its head under the
        // mountains, then west along their foot and home round the south-west fields.
        [980, 1900, 95], [2200, 1500, 90], [2450, 750, 85], [1500, 250, 80], [850, -300, 110],
        [-200, 250, 80], [-2000, 350, 110], [-3000, 1750, 80], [-1880, 2880, 100],
      ];
      return {
        start: { field: home },
        destination: home,
        rings: layRingCourse(world.terrain, waypoints, runwayPoint(home, 0, 0, 40)),
        zones: [], sacks: 0,
      };
    },
  },
  {
    id: 'mail-drop',
    name: 'Mail Drop',
    goal: 'Drop a mail sack on each of three drop zones, then land at Cinder Strand.',
    tips: ['Fly low and slow over a zone and press SPACE to release.', 'Four sacks for three zones: one spare. Any order.'],
    fuel: 84, parSeconds: 400, medals: [2200, 3100, 3900],
    plan(world) {
      const { villages, lighthouse } = world.scenery;
      const spots = [
        ['Marrow Light', openGroundBeside(world.terrain, { x: lighthouse.x - 60, z: lighthouse.z - 150 }, 60)],
        ['Pennywhistle', openGroundBeside(world.terrain, villages[1], villages[1].radius + 70)],
        ['Emberfoot', openGroundBeside(world.terrain, villages[4], villages[4].radius + 70)],
      ];
      return {
        start: { field: airfieldById('gullhaven') },
        destination: airfieldById('cinder'),
        rings: [],
        zones: spots.map(([name, [x, z]]) => markDropZone(world.terrain, name, x, z)),
        sacks: 4,
      };
    },
  },
  {
    id: 'on-fumes',
    name: 'Home on Fumes',
    goal: 'Seven litres left over The Thimble. Glide and nurse the engine home to Gullhaven.',
    tips: ['Best glide is near 70 knots. Every burst of throttle costs fuel.', 'Green rings hold a fuel drum each, but they hang low and off your line.'],
    fuel: 7, parSeconds: 260, medals: [1500, 2300, 3000],
    plan(world) {
      const home = airfieldById('gullhaven');
      const toward = [home.x, 0, home.z];
      return {
        start: { airborne: { position: [3700, 760, -3900], heading: 214 * DEG, speed: 44 } },
        destination: home,
        rings: [
          hangRing(world.terrain, 3250, -1500, 150, toward, 'fuel'),
          hangRing(world.terrain, 900, 250, 120, toward, 'fuel'),
          hangRing(world.terrain, 1900, 1650, 90, toward, 'fuel'),
        ],
        zones: [], sacks: 0,
      };
    },
  },
];

export function missionById(id) {
  return MISSIONS.find((mission) => mission.id === id) || MISSIONS[0];
}
