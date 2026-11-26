// Builds the Saltmarrow Isles once at start-up: the land, what stands on it, and its painted texture.
import { createTerrain } from './terrain.js';
import { placeScenery } from './scenery.js';
import { bakeGroundTexture } from './groundTexture.js';

export function buildWorld() {
  const terrain = createTerrain();
  const scenery = placeScenery(terrain);
  const groundTexture = bakeGroundTexture(terrain, scenery);
  return { terrain, scenery, groundTexture };
}
