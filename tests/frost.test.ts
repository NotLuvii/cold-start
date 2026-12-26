import { describe, expect, it } from 'vitest'
import { bare, before, chill, glass, holds, hour, jobs, morning, type Hour, type Plan } from '../src/frost'

const H = (o: Partial<Hour> = {}): Hour => ({ time: '', temp: -5, dew: -6, cloud: 0, wind: 4, rain: 0, snow: 0, code: 0, sun: 0, ...o })
const night = (o: Partial<Hour>, spot: 'open' | 'carport' | 'garage' = 'open', n = 11) => { let c = bare(); for (let i = 0; i < n; i++) c = hour(c, H(o), spot); return c }
/** Two days of made-up hours, with one stretch changed. */
const days = (f: (t: string, i: number) => Partial<Hour> = () => ({})) => Array.from({ length: 48 }, (_, i) => { const time = `2026-12-${26 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`; return H({ time, ...f(time, i) }) })
const plan: Plan = { leave: '07:30', parked: '18:00', spot: 'open', remote: false, heater: true }

describe('the glass', () => {
  it('drops several degrees below the air on a clear, still night, and hardly at all under cloud or wind', () => { const clear = -5 - glass(H({ wind: 0 }), 'open'); expect(clear).toBeGreaterThan(3); expect(-5 - glass(H({ wind: 0, dew: -30 }), 'open')).toBeGreaterThan(clear + 2); expect(clear).toBeLessThan(14); expect(-5 - glass(H({ wind: 0, cloud: 100 }), 'open')).toBeLessThan(2); expect(-5 - glass(H({ wind: 40 }), 'open')).toBeLessThan(3.5); expect(-5 - glass(H({ wind: 0 }), 'carport')).toBeLessThan(2.1) })
  it('can freeze when the air is a little above zero', () => { expect(glass(H({ temp: 2, wind: 2 }), 'open')).toBeLessThan(0) })
})
it('knows how much water air holds', () => { expect(holds(0)).toBeCloseTo(4.85, 1); expect(holds(20)).toBeCloseTo(17.3, 0); expect(holds(-20)).toBeCloseTo(0.88, 1) })
describe('frost', () => {
  it('forms on a clear, still, damp night', () => { const f = night({}).frost; expect(f).toBeGreaterThan(25); expect(f).toBeLessThan(250) })
  it('needs damp air, clear sky and cold glass', () => { expect(night({ dew: -20 }).frost).toBe(0); expect(night({ cloud: 100, dew: -7 }).frost).toBeLessThan(4); expect(night({ temp: 12, dew: 11 }).frost).toBe(0) })
  it('is mostly kept off by a carport and entirely by a garage', () => { expect(night({}, 'carport').frost).toBeLessThan(night({}).frost * 0.4); expect(night({ snow: 2 }, 'garage')).toMatchObject({ snow: 0, frost: 0, ice: 0 }) })
  it('forms on a chilly night that never drops below zero', () => { expect(night({ temp: 2, dew: 1, wind: 2 }).frost).toBeGreaterThan(4) })
  it('goes when the sun gets on it', () => { let c = night({}); for (let i = 0; i < 4; i++) c = hour(c, H({ temp: 2, dew: -3, sun: 300 }), 'open'); expect(c.frost).toBe(0) })
})
describe('snow and ice', () => {
  it('snow piles up, less a bit of settling, and melts in a thaw', () => { const c = night({ snow: 1, cloud: 100 }, 'open', 10); expect(c.snow).toBeGreaterThan(9); expect(c.snow).toBeLessThan(10); let m = c; for (let i = 0; i < 12; i++) m = hour(m, H({ temp: 5, cloud: 100 }), 'open'); expect(m.snow).toBe(0) })
  it('freezing rain sticks, ordinary rain washes off', () => { expect(night({ rain: 1, code: 66, temp: -1, cloud: 100 }, 'open', 3).ice).toBeCloseTo(2.1, 5); expect(night({ rain: 1, code: 61, temp: 6, cloud: 100 }, 'open', 3).ice).toBe(0) })
  it('sticky snow takes longer to clear than powder', () => { const dry = jobs({ ...bare(), snow: 10 }, false), wet = jobs({ ...bare(), snow: 10, wet: true }, false); expect(wet[0].min).toBeGreaterThan(dry[0].min + 1) })
  it('more of anything never takes less time', () => { const t = (o: object) => jobs({ ...bare(), ...o }, false).reduce((a, j) => a + j.min, 0); for (const k of ['snow', 'ice', 'frost']) { let last = 0; for (let v = 0; v < (k === 'frost' ? 300 : 40); v += k === 'frost' ? 5 : 0.5) { const n = t({ [k]: v }); expect(n, `${k} ${v}`).toBeGreaterThanOrEqual(last - 1e-9); last = n } } })
})
describe('the morning', () => {
  it('counts back from when you leave', () => { const m = morning(days(), '2026-12-27', plan)!; expect(m.total).toBeGreaterThan(2); const [h, n] = m.out.split(':').map(Number); expect(h * 60 + n).toBe(450 - m.total); expect(m.jobs.map((j) => j.what)).toContain('Scrape the frost') })
  it('only counts weather after the car was parked', () => { expect(morning(days((_, i) => (i === 12 ? { snow: 20 } : { cloud: 100, dew: -15 })), '2026-12-27', plan)!.coat.snow).toBe(0); expect(morning(days((_, i) => (i === 22 ? { snow: 20 } : { cloud: 100, dew: -15 })), '2026-12-27', plan)!.coat.snow).toBeGreaterThan(15) })
  it('asks for nothing on a mild morning or in a garage', () => { expect(morning(days(() => ({ temp: 14, dew: 5 })), '2026-12-27', plan)!).toMatchObject({ total: 0, out: '07:30' }); expect(morning(days(() => ({ snow: 3 })), '2026-12-27', { ...plan, spot: 'garage' })!.total).toBe(0) })
  it('plugs in two hours ahead when it’s bitter, and not otherwise', () => { const m = morning(days(() => ({ temp: -24, dew: -27 })), '2026-12-27', plan)!, [h, n] = m.out.split(':').map(Number); expect(m.plug).toBe(`${String(h - 2).padStart(2, '0')}:${String(n).padStart(2, '0')}`); expect(morning(days(), '2026-12-27', plan)!.plug).toBeNull(); expect(morning(days(() => ({ temp: -24 })), '2026-12-27', { ...plan, heater: false })!.plug).toBeNull() })
  it('handles leaving after midnight from a car parked the same day', () => { expect(morning(days(), '2026-12-27', { ...plan, parked: '08:00', leave: '22:00' })!.hours.length).toBe(15) })
  it('says when the forecast doesn’t reach', () => { expect(morning(days(), '2026-12-28', plan)).toBeNull(); expect(morning(days(), '2026-12-26', plan)).toBeNull() })
})
it('matches Environment Canada’s wind chill table', () => { expect(Math.round(chill(-20, 30))).toBe(-33); expect(Math.round(chill(-10, 20))).toBe(-18); expect(Math.round(chill(-30, 50))).toBe(-49) })
it('steps back over a new year', () => { expect(before('2027-01-01')).toBe('2026-12-31') })
