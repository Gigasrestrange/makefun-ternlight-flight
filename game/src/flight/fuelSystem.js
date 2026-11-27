// Fuel: the tank drains with throttle, so a heavy hand on the lever shortens every sortie.

const IDLE_FLOW = 0.045;
const FULL_FLOW = 0.3;

export function fuelFlow(throttle) {
  return IDLE_FLOW + FULL_FLOW * Math.pow(throttle, 1.6);
}

export function burnFuel(aircraft, dt) {
  if (aircraft.fuel <= 0) return false;
  aircraft.fuel = Math.max(0, aircraft.fuel - fuelFlow(aircraft.throttle) * dt);
  return aircraft.fuel > 0;
}



export function addFuel(aircraft, litres) {
  aircraft.fuel = Math.min(aircraft.spec.tankLitres, aircraft.fuel + litres);
}
