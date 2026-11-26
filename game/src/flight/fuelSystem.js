// Fuel: the tank drains with throttle, so a heavy hand on the lever shortens every sortie.

const IDLE_FLOW = 0.045;
const FULL_FLOW = 0.3;

/** Litres per second the engine drinks at a throttle setting (0 to 1). */
export function fuelFlow(throttle) {
  return IDLE_FLOW + FULL_FLOW * Math.pow(throttle, 1.6);
}

/** Drain the tank for one step; the engine quits when it runs dry. Returns true while it runs. */
export function burnFuel(aircraft, dt) {
  if (aircraft.fuel <= 0) return false;
  aircraft.fuel = Math.max(0, aircraft.fuel - fuelFlow(aircraft.throttle) * dt);
  return aircraft.fuel > 0;
}

/** Seconds of flight left at the present throttle. */
export function enduranceSeconds(aircraft) {
  return aircraft.fuel / fuelFlow(aircraft.throttle);
}

/** Tank level as a fraction of full. */
export function fuelFraction(aircraft) {
  return aircraft.fuel / aircraft.spec.tankLitres;
}

/** Pour litres into the tank, never past full. */
export function addFuel(aircraft, litres) {
  aircraft.fuel = Math.min(aircraft.spec.tankLitres, aircraft.fuel + litres);
}
