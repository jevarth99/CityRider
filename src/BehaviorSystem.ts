import type { Point } from './TerrainSystem'

export type NpcState = 'commute' | 'working' | 'dining' | 'leisure' | 'resting'
export type AnimalState = 'idle' | 'roam' | 'sit' | 'sleep' | 'flee' | 'fly' | 'perch'
export type VehicleState = 'cruise' | 'brake_signal' | 'brake_obstacle' | 'parked'

export function resolveNpcSchedule(
  role: string,
  hour: number,
  seed: number,
): { state: NpcState; active: boolean; speedScale: number } {
  const h = ((hour % 24) + 24) % 24
  const nightShift = ['guard', 'police', 'doctor', 'nurse', 'restaurant', 'cleaner'].includes(role)
  if (h >= 21 || h < 6) {
    return nightShift
      ? { state: 'working', active: true, speedScale: 0.9 }
      : { state: 'resting', active: seed % 4 < 0.7, speedScale: 0.75 }
  }
  if (h >= 6 && h < 11) {
    return { state: 'commute', active: true, speedScale: 1.12 }
  }
  if (h >= 11 && h < 17) {
    if (role === 'pedestrian' || (seed % 5 < 1 && role !== 'guard')) {
      return { state: 'dining', active: true, speedScale: 0.95 }
    }
    return { state: 'working', active: true, speedScale: 1.0 }
  }
  return { state: 'leisure', active: true, speedScale: 0.92 }
}

export function resolveAnimalBehavior(
  species: 'dog' | 'cat' | 'bird',
  playerDist: number,
  nearestRoadDist: number,
  phase: number,
): AnimalState {
  if (species === 'bird') {
    return playerDist < 22 || Math.sin(phase * 0.4) > 0.15 ? 'fly' : 'perch'
  }
  if (species === 'cat') {
    if (playerDist < 5 || nearestRoadDist < 3) return 'flee'
    return Math.sin(phase * 0.25) > 0.3 ? 'sit' : 'roam'
  }
  // Dog
  if (nearestRoadDist < 3.2) return 'flee'
  if (Math.sin(phase * 0.2) > 0.65) return 'sleep'
  return 'roam'
}

export function resolveVehicleState(
  atRedSignal: boolean,
  obstacleDist: number,
  _pos: Point,
): VehicleState {
  if (atRedSignal) return 'brake_signal'
  if (obstacleDist < 12) return 'brake_obstacle'
  return 'cruise'
}
