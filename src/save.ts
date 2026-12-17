import { specs, Kind } from './vehicle'
export const saveKey = 'astra-vi.solara'
export type Sample = [number, number, number, number, number]
export function defaults() {
  return {
    version: 2,
    money: 0,
    owned: ['coupe'] as Kind[],
    selected: 'coupe' as Kind,
    paint: '#ffb300',
    unlocks: [] as string[],
    paid: [] as string[],
    visits: [] as string[],
    records: {} as Record<string, number>,
    ghosts: {} as Record<string, Sample[]>,
    settings: {
      thai: false,
      km: false,
      cruise: false,
      calm: false,
      fixed: false,
      quiet: false,
      flash: false,
      captions: true,
      ghost: true,
      quality: 'Medium',
      cycle: 24,
      volume: 65,
      music: 42,
      radio: false,
    },
  }
}
export type Save = ReturnType<typeof defaults>
export function migrate(raw: string | null): Save {
  const s = defaults()
  if (!raw) return s
  const p = JSON.parse(raw)
  if (![1, 2].includes(p?.version)) throw Error('Unknown save format')
  if (p.version === 1) p.money ??= p.cash
  if (!Number.isSafeInteger(p.money) || p.money < 0) throw Error('Invalid wallet')
  const next = { ...s, ...p, settings: { ...s.settings, ...p.settings }, version: 2 }
  for (const arr of [next.owned, next.paid, next.visits, next.unlocks])
    if (!Array.isArray(arr) || arr.some((v) => typeof v !== 'string')) throw Error('Invalid collection')
  if (
    !next.owned.includes('coupe') ||
    !Object.hasOwn(specs, next.selected) ||
    !next.owned.includes(next.selected)
  )
    throw Error('Invalid vehicle')
  if (
    !/^#[a-f0-9]{6}$/i.test(next.paint) ||
    !next.ghosts ||
    !next.records ||
    typeof next.records !== 'object' ||
    typeof next.ghosts !== 'object'
  )
    throw Error('Invalid data')
  for (const [k, v] of Object.entries(s.settings))
    if (typeof next.settings[k] !== typeof v) throw Error('Invalid settings')
  if (
    !['Low', 'Medium', 'High'].includes(next.settings.quality) ||
    next.settings.cycle < 1 ||
    next.settings.cycle > 1440
  )
    throw Error('Invalid range')
  for (const v of [next.settings.music, next.settings.volume])
    if (v < 0 || v > 100) throw Error('Invalid audio level')
  for (const samples of Object.values(next.ghosts))
    if (
      !Array.isArray(samples) ||
      samples.some((row) => !Array.isArray(row) || row.length !== 5 || !row.every(Number.isFinite))
    )
      throw Error('Invalid replay')
  return next
}
export class Wallet {
  data = defaults()
  temporary = false
  constructor() {
    try {
      this.data = migrate(localStorage.getItem(saveKey))
    } catch {
      this.temporary = true
    }
  }
  store() {
    if (!this.temporary)
      try {
        localStorage.setItem(saveKey, JSON.stringify(this.data))
      } catch {
        this.temporary = true
      }
  }
  reward(id: string, cash: number, unlock = '', key = '', seconds = 0, samples?: Sample[]) {
    const s = this.data
    if (s.paid.includes(id)) return false
    s.paid.push(id)
    s.money += cash
    if (unlock && !s.unlocks.includes(unlock)) s.unlocks.push(unlock)
    if (key && (!s.records[key] || s.records[key] > seconds)) {
      s.records[key] = seconds
      if (samples) s.ghosts[key] = samples
    }
    this.store()
    return true
  }
  buy(k: Kind, paint: string) {
    const s = this.data,
      cost = s.owned.includes(k) ? 0 : specs[k].price
    if (cost > s.money) return false
    s.money -= cost
    if (!s.owned.includes(k)) s.owned.push(k)
    s.selected = k
    s.paint = paint
    this.store()
    return true
  }
}
