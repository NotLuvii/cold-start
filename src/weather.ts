import type { Hour } from './frost'
export interface Place { name: string; region: string; lat: number; lon: number }
const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); return r.json() }
export async function find(q: string): Promise<Place[]> { const d = (await get(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=${encodeURIComponent(q)}`)) as { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }[] }; return (d.results ?? []).map((r) => ({ name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude })) }
/** The last day and the next week, hour by hour, in the place's own time. `now` is the time there. */
export async function forecast(p: Place): Promise<{ hours: Hour[]; now: string }> {
  const d = (await get(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(3)}&longitude=${p.lon.toFixed(3)}&hourly=temperature_2m,dew_point_2m,cloud_cover,wind_speed_10m,rain,showers,snowfall,weather_code,shortwave_radiation&timezone=auto&past_days=1&forecast_days=7`)) as { utc_offset_seconds: number; hourly: Record<string, (number | null)[]> & { time: string[] } }, h = d.hourly, n = (k: string, i: number) => h[k][i] ?? 0
  return { hours: h.time.map((time, i) => ({ time, temp: n('temperature_2m', i), dew: n('dew_point_2m', i), cloud: n('cloud_cover', i), wind: n('wind_speed_10m', i), rain: n('rain', i) + n('showers', i), snow: n('snowfall', i), code: n('weather_code', i), sun: n('shortwave_radiation', i) })).filter((_, i) => h.temperature_2m[i] !== null), now: new Date(Date.now() + d.utc_offset_seconds * 1000).toISOString().slice(0, 16) }
}
