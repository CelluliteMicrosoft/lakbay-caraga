import { usePersisted } from '~/composables/usePersisted'

export interface Stop { destId: string; day: number; time: string; duration: string }

export function useTrip() {
  const favorites = usePersisted<string[]>('lc2:favs', () => [])
  const stops = usePersisted<Stop[]>('lc2:trip', () => [])

  function toggleFav(id: string) {
    const i = favorites.value.indexOf(id)
    if (i < 0) favorites.value.push(id)
    else favorites.value.splice(i, 1)
  }
  function addStop(destId: string, day = 1) {
    if (!stops.value.some(s => s.destId === destId)) stops.value.push({ destId, day, time: '9:00 AM', duration: 'Half day' })
  }
  // Move a stop up or down within its day
  function move(stop: Stop, dir: -1 | 1) {
    const same = stops.value.filter(s => s.day === stop.day)
    const target = same[same.indexOf(stop) + dir]
    if (!target) return
    const a = stops.value.indexOf(stop)
    const b = stops.value.indexOf(target)
    ;[stops.value[a], stops.value[b]] = [stops.value[b], stops.value[a]]
  }
  function removeStop(stop: Stop) {
    stops.value.splice(stops.value.indexOf(stop), 1)
  }

  return { favorites, stops, toggleFav, addStop, move, removeStop }
}
