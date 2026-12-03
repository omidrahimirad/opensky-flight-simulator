import type { AirportDefinition } from '../types';

export function terrainHeight(x: number, z: number, airports: AirportDefinition[]): number {
  let clearance = 1;
  for (const airport of airports) {
    if (airport.climate === 'coast' && x > airport.x + 1600 && Math.abs(z - airport.z) < 2600) return 0;
    const distance = Math.hypot(x - airport.x, z - airport.z);
    const t = Math.max(0, Math.min(1, (distance - 1700) / 1300));
    clearance = Math.min(clearance, t * t * (3 - 2 * t));
  }
  const hill = .5 + .5 * Math.sin(x * .0011 + z * .0005) * Math.cos(z * .0013);
  return clearance * (12 + hill * hill * 72 + 8 * Math.sin(x * .0025 - z * .0017));
}
