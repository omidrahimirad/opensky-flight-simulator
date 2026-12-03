export type MissionId = 'regional' | 'crosswind' | 'precision';
export const MISSIONS = {
  regional: { name: 'Regional service', detail: 'Clear skies · standard arrival', wind: 0, multiplier: 1 },
  crosswind: { name: 'Crosswind challenge', detail: 'Overcast · gusting crosswind', wind: 7, multiplier: 1.5 },
  precision: { name: 'Golden hour precision', detail: 'Sunset · touchdown within 18 m of center', wind: 2, multiplier: 2 },
};
export function missionId(value: unknown): MissionId {
  return value === 'crosswind' || value === 'precision' ? value : 'regional';
}
export function pilotProgress(): { xp: number; flights: number; best: number } {
  try {
    const p = JSON.parse(localStorage.getItem('opensky-pilot-v2') || '{}');
    return { xp: Math.max(0, Number(p.xp) || 0), flights: Math.max(0, Number(p.flights) || 0), best: Math.max(0, Number(p.best) || 0) };
  } catch { return { xp: 0, flights: 0, best: 0 }; }
}
export function awardFlight(score: number, mission: MissionId): number {
  const p = pilotProgress();
  const xp = Math.round(score * MISSIONS[mission].multiplier);
  try { localStorage.setItem('opensky-pilot-v2', JSON.stringify({ xp: p.xp + xp, flights: p.flights + 1, best: Math.max(p.best, score) })); } catch { /* private storage unavailable */ }
  return xp;
}
export function landingScore(sink: number, alignment: number, center: number, speed: number, stallSpeed: number): number {
  return Math.max(0, Math.round(100 - Math.max(0, sink - 0.8) * 9 - alignment * 1.4 - center * 0.7 - Math.max(0, speed / stallSpeed - 1.4) * 25));
}
