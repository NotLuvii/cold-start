export interface Hour { /** Local time where the car is, such as 2026-12-26T07:00. */ time: string; temp: number; dew: number; /** Percent. */ cloud: number; /** km/h. */ wind: number; /** mm. */ rain: number; /** cm. */ snow: number; code: number; /** W/m². */ sun: number }
export type Spot = 'open' | 'carport' | 'garage'
/** What's on the car: snow in cm, frost in grams per square metre of glass, ice in mm. */
export interface Coat { snow: number; wet: boolean; frost: number; ice: number; glass: number }

/** Grams of water a cubic metre of air can hold, over ice when it's below freezing. */
export const holds = (t: number) => { const [a, b] = t < 0 ? [22.587, 273.86] : [17.625, 243.04]; return (216.7 * 6.1121 * Math.exp((a * t) / (b + t))) / (t + 273.15) }
/** How readily air swaps heat with the glass, in W/m² per degree. The standard rule for a flat surface, with wind at car height taken as 60% of the forecast's. */
const swap = (wind: number) => 5.7 + 3.8 * 0.6 * (wind / 3.6)
/** Grams of frost an hour on a square metre of glass this cold. Minus means it's drying off. */
const grows = (h: Hour, g: number) => (swap(h.wind) / 1250) * 3600 * (holds(h.dew) - holds(g))
/**
 * How cold the windscreen gets. On a clear night it loses heat to the sky and drops below the air around it.
 * Frost gives off heat as it forms, which holds the glass back, so the two are worked out together.
 */
export function glass(h: Hour, spot: Spot): number {
  const sky = spot === 'open' ? 1 : 0.15, lost = 55 * sky * (1 - 0.88 * (h.cloud / 100) ** 2), won = 0.35 * h.sun * sky; let cold = h.temp - 30, hot = h.temp + 40
  for (let i = 0; i < 24; i++) { const g = (cold + hot) / 2, heat = Math.max(0, g < 0 ? grows(h, g) : 0) * (2834 / 3600); if (h.temp + (won - lost + heat) / swap(h.wind) > g) cold = g; else hot = g } return (cold + hot) / 2
}
/** One hour of weather landing on the car. */
export function hour(c: Coat, h: Hour, spot: Spot): Coat {
  if (spot === 'garage') return { snow: 0, wet: false, frost: 0, ice: 0, glass: Math.max(h.temp, 2) }
  const g = c.snow > 0.5 ? h.temp : glass(h, spot), roof = spot === 'carport' ? 0.1 : 1, freezing = [56, 57, 66, 67].includes(h.code); let { snow, wet, frost, ice } = c
  snow = snow * 0.985 + h.snow * roof; if (h.snow > 0) wet = h.temp > -1.5; if (snow < 0.1) wet = false
  // Rain freezes if it falls as freezing rain, or lands on glass that's below zero. Otherwise it runs off and washes frost away.
  const rain = h.rain * roof; if (rain > 0) { if (freezing || g < -0.5) ice += rain * (freezing ? 0.7 : 0.35); else { frost = 0; ice = Math.max(0, ice - rain * 0.3) } snow = Math.max(0, snow - rain * 0.12) }
  // Frost: moisture moves from the air to the glass whenever the glass is colder than the dew point. Snow on top keeps it off.
  if (snow < 0.5) { const grams = grows(h, g); if (g < 0) frost = Math.max(0, frost + grams * (grams < 0 ? 0.6 : 1)); else frost = Math.max(0, frost - 40 * g) }
  const warm = Math.max(0, h.temp) + h.sun / 150; if (warm > 0 && h.temp > -4) { snow = Math.max(0, snow - 0.22 * warm); ice = Math.max(0, ice - 0.15 * warm); frost = Math.max(0, frost - 12 * warm) }
  return { snow, wet, frost, ice, glass: g }
}
export const bare = (t = 0): Coat => ({ snow: 0, wet: false, frost: 0, ice: 0, glass: t })

export interface Job { what: string; why: string; min: number }
/** The jobs before you can drive off, with how long each takes one person with a brush and a scraper. */
export function jobs(c: Coat, remote: boolean): Job[] {
  const j: Job[] = []
  if (c.snow >= 0.3) j.push({ what: 'Brush off the snow', why: `${c.snow < 1 ? 'A dusting' : `About ${Math.round(c.snow)} cm`}${c.wet && c.snow >= 1 ? ', wet and heavy' : ''}`, min: 1 + Math.min(20, c.snow * 0.38 * (c.wet ? 1.4 : 1)) })
  if (c.snow > 12) j.push({ what: 'Dig out the wheels', why: 'Deep enough to get stuck in', min: Math.min(20, (c.snow - 12) * 0.7 + 3) })
  if (c.ice >= 0.15) j.push({ what: 'Chip off the ice', why: c.ice < 0.6 ? 'A thin glaze' : `About ${c.ice.toFixed(c.ice < 3 ? 1 : 0)} mm`, min: (3 + Math.min(17, c.ice * 3.5)) * (remote ? 0.6 : 1) })
  else if (c.frost >= 4) j.push({ what: 'Scrape the frost', why: c.frost < 25 ? 'A light coating' : c.frost < 70 ? 'A proper coating' : 'Thick frost', min: (1 + Math.min(5, c.frost / 22)) * (remote ? 0.5 : 1) })
  if (j.length || c.glass < -10) j.push({ what: 'Start up and settle in', why: remote ? 'Remote start has already warmed it' : 'Let the glass stop fogging, then drive gently', min: remote ? 0.5 : c.glass < -20 ? 3 : 2 })
  return j
}
export interface Morning { day: string; leave: string; out: string; total: number; jobs: Job[]; coat: Coat; temp: number; feels: number; plug: string | null; hours: { h: Hour; coat: Coat }[] }
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), clock = (m: number) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}` }
/** How cold it feels on bare skin, by Environment Canada's wind chill formula. */
export const chill = (t: number, w: number) => (t > 10 || w < 5 ? t : 13.12 + 0.6215 * t - 11.37 * w ** 0.16 + 0.3965 * t * w ** 0.16)
export const before = (day: string, n = 1) => { const d = new Date(`${day}T12:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10) }
export interface Plan { leave: string; parked: string; spot: Spot; remote: boolean; heater: boolean }
/** Follows the car from when it was parked the evening before until it's time to leave. Null if the forecast doesn't reach. */
export function morning(all: Hour[], day: string, p: Plan): Morning | null {
  // Parked after midnight, or home during the day before a night shift: either way, start from the last such time before leaving.
  const from = `${mins(p.parked) < mins(p.leave) ? day : before(day)}T${p.parked}`, to = `${day}T${p.leave}`, run = all.filter((h) => h.time.slice(0, 13) >= from.slice(0, 13) && h.time <= to); if (!run.length || run[run.length - 1].time.slice(0, 13) < to.slice(0, 13) || run[0].time.slice(0, 13) > from.slice(0, 13)) return null
  let c = bare(run[0].temp); const hours = run.map((h) => ({ h, coat: (c = hour(c, h, p.spot)) })), last = run[run.length - 1], list = jobs(c, p.remote).map((j) => ({ ...j, min: Math.ceil(j.min) })), total = list.reduce((a, j) => a + j.min, 0), low = Math.min(...run.slice(-4).map((h) => h.temp)), out = clock(mins(p.leave) - total)
  return { day, leave: p.leave, out, total, jobs: list, coat: c, temp: last.temp, feels: chill(last.temp, last.wind), plug: p.heater && p.spot !== 'garage' && low <= -15 ? clock(mins(p.leave) - total - 120) : null, hours }
}
