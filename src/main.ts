import '@fontsource-variable/figtree/index.css'
import './style.css'
import { before, morning, type Hour, type Morning, type Plan, type Spot } from './frost'
import { show } from './screen'
import { find, forecast, type Place } from './weather'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, val = (id: string) => $<HTMLInputElement>(id)
let place: Place = { name: 'Winnipeg', region: 'Manitoba, Canada', lat: 49.884, lon: -97.147 }, hours: Hour[] = [], now = '', day = ''
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), store = { get: () => { try { return JSON.parse(localStorage.getItem('cold-start') ?? 'null') } catch { return null } }, set: (v: object) => { try { localStorage.setItem('cold-start', JSON.stringify(v)) } catch { /* Private browsing. */ } } }
const h12 = (() => { try { return new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 } catch { return false } })()
const time = (t: string) => { if (!h12) return t.replace(/^0/, ''); const h = Number(t.slice(0, 2)); return `${h % 12 || 12}:${t.slice(3, 5)}` }, half = (t: string) => (h12 ? `${time(t)}\u00a0${Number(t.slice(0, 2)) < 12 ? 'am' : 'pm'}` : time(t)), deg = (t: number) => `${Math.round(t) < 0 ? '−' : ''}${Math.abs(Math.round(t))}°`
const plan = (): Plan => ({ leave: val('leave').value, parked: val('parked').value, spot: $<HTMLSelectElement>('spot').value as Spot, remote: val('remote').checked, heater: val('heater').checked })
const named = (d: string, long = true) => { const t = now.slice(0, 10); if (d === t) return long ? 'this morning' : 'Today'; if (d === before(t, -1)) return long ? 'tomorrow' : 'Tomorrow'; return new Date(`${d}T12:00Z`).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' }) }
/** Every morning the forecast covers that hasn't already gone. */
const ahead = (p: Plan) => [...new Set(hours.map((h) => h.time.slice(0, 10)))].filter((d) => `${d}T${p.leave}` > now).map((d) => morning(hours, d, p)).filter((m): m is Morning => !!m)

function draw() {
  const p = plan(); if (!hours.length || !p.leave || !p.parked) return; const all = ahead(p); if (!all.length) return; const m = all.find((x) => x.day === day) ?? all[0]; day = m.day; store.set({ place, plan: p })
  const j = m.jobs, main = j.find((x) => x.what !== 'Start up and settle in'); show(time(m.out), m.coat, m.hours[m.hours.length - 1].h.sun)
  $('big').textContent = m.total ? `Head out at ${half(m.out)} ${named(m.day)}` : `Nothing to clear ${named(m.day)}`
  $('more').textContent = `${m.total ? `${m.total} ${m.total === 1 ? 'minute' : 'minutes'} before you drive off. ` : `Leave at ${half(m.leave)} as normal. `}It’ll be ${deg(m.temp)}${m.feels < m.temp - 2 ? `, and feel like ${deg(m.feels)} in the wind` : ''}.${m.plug ? ` Set the block heater to come on at ${half(m.plug)}; two hours is plenty.` : ''}${main && p.spot === 'open' && m.coat.frost > 25 && m.coat.snow < 0.3 && m.coat.ice < 0.15 ? ' Covering the windscreen when you park would save you the scraping.' : ''}`
  $('jobs').innerHTML = j.map((x) => `<li><b>${x.min}<small> min</small></b><span>${x.what}</span><em>${esc(x.why)}</em></li>`).join('')
  $('nighthead').textContent = `The night before ${m.day === now.slice(0, 10) ? 'you leave' : named(m.day)}`; chart(m)
  $('days').innerHTML = all.map((x) => { const k = x.coat, what = !x.total ? 'Clear' : k.snow >= 0.3 ? (k.ice >= 0.15 ? 'Snow and ice' : 'Snow') : k.ice >= 0.15 ? 'Ice' : k.frost >= 4 ? 'Frost' : 'Just cold'; return `<button data-day="${x.day}" aria-pressed="${x.day === day}"><span>${named(x.day, false)}</span><b>${half(x.out)}</b><i style="--h:${Math.min(1, x.total / 25)}"></i><em>${what}, ${deg(x.temp)}</em></button>` }).join('')
}
/** The night, hour by hour: air and glass temperature on top, what's building up on the car below. */
function chart(m: Morning) {
  const box = $('chart'), W = box.clientWidth, H = 230, n = m.hours.length, L = 40, R = 14, pad = (W - L - R) / n / 2, x = (i: number) => L + pad + (i / Math.max(1, n - 1)) * (W - L - R - 2 * pad), ts = m.hours.flatMap((q) => [q.h.temp, q.coat.glass, q.h.dew]), hi = Math.ceil(Math.max(...ts) + 1), lo = Math.floor(Math.min(...ts) - 1), y = (t: number) => 14 + ((hi - t) / (hi - lo)) * 128, line = (f: (q: Morning['hours'][number]) => number) => m.hours.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(f(q)).toFixed(1)}`).join('')
  const min = m.hours.map((q) => q.coat), most = Math.max(4, ...min.map((c) => c.snow * 0.5 + c.frost / 22 + c.ice * 3.5)), bar = (v: number) => (Math.min(v, most) / most) * 42, w = Math.max(3, (W - L - R) / n - 3), base = 204, step = Math.ceil(n / Math.max(3, Math.floor(W / 80))), ticks = [...new Set([hi - 1, Math.round((hi + lo) / 2), lo + 1])]
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Temperature falls to ${deg(Math.min(...m.hours.map((q) => q.h.temp)))} overnight">${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="rule"/><text x="${L - 8}" y="${y(t) + 5}" text-anchor="end">${deg(t)}</text>`).join('')}${lo < 0 && hi > 0 ? `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : ''}
  <path d="${line((q) => q.h.temp)}" class="air"/><path d="${line((q) => q.coat.glass)}" class="pane"/>${min.map((c, i) => { let up = base; return ([['frost', c.frost / 22], ['ice', c.ice * 3.5], ['snow', c.snow * 0.5]] as const).map(([k, v]) => { const h = bar(v); if (h < 0.6) return ''; up -= h; return `<rect x="${x(i) - w / 2}" y="${up}" width="${w}" height="${h}" class="${k}"/>` }).join('') }).join('')}<line x1="${L}" x2="${W - R}" y1="${base}" y2="${base}" class="floor"/>${m.hours.map((q, i) => (i % step ? '' : `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${h12 ? half(q.h.time.slice(11)).replace(':00', '').replace('\u00a0', ' ') : q.h.time.slice(11)}</text>`)).join('')}<line id="cursor" y1="8" y2="${base}" class="cursor"/></svg>`
  const read = (i: number) => { const { h, coat: c } = m.hours[i], on = [c.snow >= 0.3 && `${c.snow.toFixed(c.snow < 3 ? 1 : 0)} cm of snow`, c.ice >= 0.15 && `${c.ice.toFixed(1)} mm of ice`, c.frost >= 4 && 'frost'].filter(Boolean).join(', '); $('read').innerHTML = `<b>${half(h.time.slice(11))}</b> <span class="k air">Air ${deg(h.temp)}</span> <span class="k pane">Glass ${deg(c.glass)}</span> <span>${on ? `On the car: ${on}` : 'Nothing on the car'}</span>`; const cur = document.getElementById('cursor')!; cur.setAttribute('x1', String(x(i))); cur.setAttribute('x2', String(x(i))) }
  read(n - 1); box.onpointermove = (e) => read(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - box.getBoundingClientRect().left - L - pad) / (W - L - R - 2 * pad)) * (n - 1))))); box.onpointerleave = () => read(n - 1)
}

/* Finding a place */
let typed = 0, found: Place[] = [], lit = -1; const list = $('spots'), box = val('place')
const shut = () => { list.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); lit = -1 }
const light = (i: number) => { lit = i; [...list.children].forEach((e, k) => e.setAttribute('aria-selected', String(k === i))); if (i >= 0) box.setAttribute('aria-activedescendant', `s${i}`) }
box.oninput = () => { clearTimeout(typed); const q = box.value.trim(); if (q.length < 2) { shut(); return } typed = window.setTimeout(async () => { try { found = await find(q) } catch { found = [] } if (box.value.trim() !== q) return; list.innerHTML = found.length ? found.map((p, i) => `<li id="s${i}" role="option" aria-selected="false" data-i="${i}">${esc(p.name)}<small>${esc(p.region)}</small></li>`).join('') : '<li class="none">No match. Try the nearest town.</li>'; list.hidden = false; box.setAttribute('aria-expanded', 'true'); lit = -1 }, 260) }
const go = (p?: Place) => { if (!p) return; place = p; shut(); box.blur(); void load() }
box.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.length) light((lit + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length) } if (e.key === 'Escape') { shut(); box.value = place.name } }
$('where').onsubmit = (e) => { e.preventDefault(); go(found[Math.max(0, lit)]) }; list.onpointerdown = (e) => { e.preventDefault(); const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (li) go(found[Number(li.dataset.i)]) }; box.onfocus = () => box.select(); box.onblur = () => { shut(); box.value = place.name }

let ask = 0
async function load() {
  const me = ++ask; box.value = place.name; $('big').textContent = 'Checking the forecast'; $('more').textContent = ''; $('jobs').innerHTML = ''
  try { const f = await forecast(place); if (me !== ask) return; hours = f.hours; now = f.now; day = ''; draw() } catch { if (me !== ask) return; hours = []; $('days').innerHTML = ''; $('chart').innerHTML = ''; $('read').textContent = ''; $('big').textContent = 'The forecast didn’t load'; $('more').innerHTML = 'Check your connection. <button id="again">Try again</button>'; $('again').onclick = () => void load() }
}
$('plan').oninput = () => draw(); $('plan').onsubmit = (e) => e.preventDefault(); $('days').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-day]'); if (b) { day = b.dataset.day!; draw(); document.querySelector<HTMLElement>(`[data-day="${day}"]`)?.focus({ preventScroll: true }) } }
let wide = 0; new ResizeObserver(() => { const w = $('chart').clientWidth; if (w !== wide) { wide = w; draw() } }).observe($('chart')); document.addEventListener('visibilitychange', () => { if (!document.hidden && hours.length && Date.now() - loaded > 36e5) { loaded = Date.now(); void load() } }); let loaded = Date.now()
const was = store.get(); if (was?.place?.lat !== undefined && was.plan) { place = was.place; for (const id of ['leave', 'parked', 'spot']) val(id).value = was.plan[id]; for (const id of ['heater', 'remote']) val(id).checked = !!was.plan[id] }
Object.assign(window, { cold: { fake: (f: (h: Hour) => Partial<Hour>) => { hours = hours.map((h) => ({ ...h, ...f(h) })); draw() } } }); void load()
