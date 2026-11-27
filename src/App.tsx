import { useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  Car,
  CheckCircle,
  Circle,
  CookingPot,
  Drop,
  Fan,
  Fire,
  House,
  Leaf,
  Lightbulb,
  Lightning,
  Plug,
  Snowflake,
  Sun,
  Television,
  WashingMachine,
  WifiHigh,
} from '@phosphor-icons/react'
import { detectLang, useDict, type Lang } from './i18n.ts'

/* ------------------------------------------------------------------ types */

type RoomId = 'living' | 'kitchen' | 'bedroom' | 'bathroom' | 'garage'

interface Device {
  id: string
  room: RoomId
  watts: number // full-power draw in watts
  ecoWatts: number // draw with eco mode on
  hoursPerDay: number // typical hours running per day (demo assumption)
  on: boolean
  eco: boolean
}

interface Automation {
  id: string
  on: boolean
}

interface Tip {
  id: string
  savingUsdPerMonth: number
  done: boolean
}

interface EnergyState {
  devices: Device[]
  automations: Automation[]
  tips: Tip[]
}

const STATE_KEY = 'smart-home-energy-state-v1'
const RATE_USD_PER_KWH = 0.16

const DEFAULT_STATE: EnergyState = {
  devices: [
    { id: 'hvac', room: 'bedroom', watts: 1800, ecoWatts: 1200, hoursPerDay: 8, on: true, eco: false },
    { id: 'waterHeater', room: 'bathroom', watts: 1500, ecoWatts: 900, hoursPerDay: 3, on: true, eco: false },
    { id: 'evCharger', room: 'garage', watts: 2200, ecoWatts: 1100, hoursPerDay: 4, on: true, eco: true },
    { id: 'fridge', room: 'kitchen', watts: 150, ecoWatts: 150, hoursPerDay: 24, on: true, eco: false },
    { id: 'dishwasher', room: 'kitchen', watts: 1050, ecoWatts: 800, hoursPerDay: 1.5, on: true, eco: false },
    { id: 'washer', room: 'garage', watts: 500, ecoWatts: 350, hoursPerDay: 1, on: false, eco: false },
    { id: 'oven', room: 'kitchen', watts: 2000, ecoWatts: 1600, hoursPerDay: 1, on: false, eco: false },
    { id: 'lights', room: 'living', watts: 240, ecoWatts: 140, hoursPerDay: 6, on: true, eco: false },
    { id: 'tv', room: 'living', watts: 130, ecoWatts: 130, hoursPerDay: 4, on: true, eco: false },
    { id: 'router', room: 'living', watts: 60, ecoWatts: 60, hoursPerDay: 24, on: true, eco: false },
  ],
  automations: [
    { id: 'acAway', on: true },
    { id: 'evSolar', on: true },
    { id: 'dwOffPeak', on: false },
    { id: 'lightsNight', on: true },
  ],
  tips: [
    { id: 'lowerAc', savingUsdPerMonth: 9, done: false },
    { id: 'offPeakDish', savingUsdPerMonth: 6, done: false },
    { id: 'ledBulbs', savingUsdPerMonth: 4, done: false },
    { id: 'standby', savingUsdPerMonth: 3, done: true },
    { id: 'coldWash', savingUsdPerMonth: 5, done: false },
  ],
}

function loadState(): EnergyState {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return DEFAULT_STATE
    const parsed = JSON.parse(raw) as EnergyState
    if (!parsed.devices || !parsed.automations || !parsed.tips) return DEFAULT_STATE
    return parsed
  } catch {
    return DEFAULT_STATE
  }
}

const DEVICE_ICONS: Record<string, typeof Fan> = {
  hvac: Fan,
  waterHeater: Drop,
  evCharger: Car,
  fridge: Snowflake,
  dishwasher: CookingPot,
  washer: WashingMachine,
  oven: Fire,
  lights: Lightbulb,
  tv: Television,
  router: WifiHigh,
}

const ROOMS: RoomId[] = ['living', 'kitchen', 'bedroom', 'bathroom', 'garage']

/* Demo hourly usage profile (kW) — sums to ~32 kWh, matching the seeded
   device totals. The chart scales live with the current total draw. */
const HOURLY_KW = [
  0.4, 0.3, 0.3, 0.3, 0.3, 0.5, 1.1, 1.8, 2.2, 1.6, 1.4, 1.2,
  1.3, 1.1, 1.0, 1.3, 1.7, 2.4, 2.7, 2.9, 2.6, 2.0, 1.1, 0.5,
]
/* Demo solar production profile, 06:00–18:00 (kW). Sums to 21.5 kWh. */
const SOLAR_KW = [0, 0.3, 0.8, 1.7, 2.5, 3.1, 3.5, 3.3, 2.7, 1.9, 1.1, 0.5, 0.1]

const SEED_LIVE_KW = 6.03

function deviceDrawW(device: Device): number {
  if (!device.on) return 0
  return device.eco ? device.ecoWatts : device.watts
}

function deviceDailyKwh(device: Device): number {
  return (deviceDrawW(device) / 1000) * device.hoursPerDay
}

/* --------------------------------------------------------------- small UI */

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${
        on ? 'bg-emerald-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all duration-200 ${
          on ? 'start-5' : 'start-0.5'
        }`}
      />
    </button>
  )
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {children}
    </section>
  )
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-extrabold tracking-tight text-slate-900">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------- app */

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang())
  const { t } = useDict(lang)
  const [state, setState] = useState<EnergyState>(() => loadState())
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem('smart-home-energy-lang', lang)
    } catch {
      // storage unavailable
    }
  }, [lang])

  useEffect(() => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state))
    } catch {
      // storage unavailable
    }
  }, [state])

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const updateDevice = (id: string, patch: Partial<Device>) =>
    setState((s) => ({ ...s, devices: s.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)) }))

  const liveKw = useMemo(
    () => state.devices.reduce((sum, d) => sum + deviceDrawW(d), 0) / 1000,
    [state.devices],
  )
  const dailyKwh = useMemo(
    () => state.devices.reduce((sum, d) => sum + deviceDailyKwh(d), 0),
    [state.devices],
  )
  const solarKwh = useMemo(() => SOLAR_KW.reduce((a, b) => a + b, 0), [])
  const gridImportKwh = Math.max(0, dailyKwh - solarKwh)
  const solarShare = dailyKwh > 0 ? Math.min(100, (solarKwh / dailyKwh) * 100) : 0
  const billUsd = dailyKwh * 30 * RATE_USD_PER_KWH

  const roomKwh = useMemo(() => {
    const map = new Map<RoomId, number>()
    for (const room of ROOMS) map.set(room, 0)
    for (const d of state.devices) map.set(d.room, (map.get(d.room) ?? 0) + deviceDailyKwh(d))
    return map
  }, [state.devices])
  const maxRoomKwh = Math.max(...ROOMS.map((r) => roomKwh.get(r) ?? 0), 0.01)

  const chartFactor = liveKw / SEED_LIVE_KW
  const maxHourly = Math.max(...HOURLY_KW)
  const maxSolar = Math.max(...SOLAR_KW)
  const currentHour = now.getHours()

  const tipsDone = state.tips.filter((tip) => tip.done).length
  const tipsSaving = state.tips.filter((tip) => tip.done).reduce((sum, tip) => sum + tip.savingUsdPerMonth, 0)

  const timeStr = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now)
  const dateStr = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)

  const sortedConsumers = useMemo(
    () => [...state.devices].sort((a, b) => deviceDailyKwh(b) - deviceDailyKwh(a)),
    [state.devices],
  )

  return (
    <div className="min-h-screen bg-[#eef3f1] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* ---------------------------------------------------------- header */}
        <header className="mb-6 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 shadow-lg shadow-emerald-500/30">
              <Lightning size={24} weight="fill" className="text-white" />
            </span>
            <div>
              <p className="text-xl font-extrabold tracking-tight">Voltia</p>
              <p className="text-xs text-slate-500">{t('header.subtitle')}</p>
            </div>
          </div>
          <div className="ms-auto flex items-center gap-4">
            <div className="text-end">
              <p className="text-lg font-bold leading-none tabular-nums">{timeStr}</p>
              <p className="mt-1 text-xs text-slate-500">{dateStr}</p>
            </div>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              aria-label={t('header.languageLabel')}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold shadow-sm transition hover:border-emerald-500/60 hover:text-emerald-600"
            >
              {t('header.language')}
            </button>
            <button
              type="button"
              onClick={() => setState(DEFAULT_STATE)}
              aria-label={t('common.reset')}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-bold shadow-sm transition hover:border-emerald-500/60 hover:text-emerald-600"
            >
              <ArrowClockwise size={16} /> {t('common.reset')}
            </button>
          </div>
        </header>

        <h1 className="mb-5 text-3xl font-extrabold tracking-tight sm:text-4xl">{t('header.title')}</h1>

        {/* ------------------------------------------------------- stat cards */}
        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-emerald-200 bg-emerald-50/60">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Plug size={15} className="text-emerald-600" /> {t('stats.liveUsage')}
            </p>
            <p className="mt-2 text-4xl font-extrabold tabular-nums">
              {liveKw.toFixed(2)} <span className="text-lg font-semibold text-emerald-600">kW</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {t('stats.liveUsageHint')} · {dailyKwh.toFixed(1)} kWh {t('common.today')}
            </p>
          </Card>
          <Card>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sun size={15} className="text-amber-500" /> {t('stats.solarToday')}
            </p>
            <p className="mt-2 text-4xl font-extrabold tabular-nums">
              {solarKwh.toFixed(1)} <span className="text-lg font-semibold text-amber-500">kWh</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('stats.solarTodayHint')}</p>
          </Card>
          <Card>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <House size={15} className="text-sky-600" /> {t('stats.gridImport')}
            </p>
            <p className="mt-2 text-4xl font-extrabold tabular-nums">
              {gridImportKwh.toFixed(1)} <span className="text-lg font-semibold text-sky-600">kWh</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('stats.gridImportHint')}</p>
          </Card>
          <Card>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Leaf size={15} className="text-emerald-600" /> {t('stats.bill')}
            </p>
            <p className="mt-2 text-4xl font-extrabold tabular-nums">
              ${billUsd.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('stats.billHint')}</p>
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-5">
          {/* -------------------------------------------------- left column */}
          <div className="space-y-5 lg:col-span-3">
            {/* hourly usage chart */}
            <Card>
              <SectionTitle title={t('chart.usageTitle')} hint={t('chart.usageHint')} />
              <div className="flex h-32 items-end gap-1" role="img" aria-label={t('chart.usageTitle')}>
                {HOURLY_KW.map((v, i) => {
                  const scaled = v * chartFactor
                  return (
                    <div
                      key={i}
                      title={`${String(i).padStart(2, '0')}:00 — ${scaled.toFixed(2)} kW`}
                      className={`flex-1 rounded-t-md transition-all ${
                        i === currentHour ? 'bg-emerald-500' : 'bg-emerald-400/60 hover:bg-emerald-400'
                      }`}
                      style={{ height: `${Math.max(2, (scaled / maxHourly) * 100)}%` }}
                    />
                  )
                })}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:00</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {t('chart.now')}: {String(currentHour).padStart(2, '0')}:00 —{' '}
                <span className="font-bold text-slate-700 tabular-nums">
                  {(HOURLY_KW[currentHour] * chartFactor).toFixed(2)} kW
                </span>
              </p>
            </Card>

            {/* per-room consumption */}
            <Card>
              <SectionTitle title={t('rooms.title')} hint={t('rooms.hint')} />
              <ul className="space-y-3">
                {ROOMS.map((room) => {
                  const kwh = roomKwh.get(room) ?? 0
                  const pct = dailyKwh > 0 ? (kwh / dailyKwh) * 100 : 0
                  return (
                    <li key={room}>
                      <div className="mb-1 flex items-baseline justify-between text-sm">
                        <span className="font-bold">{t(`roomNames.${room}`)}</span>
                        <span className="text-slate-500">
                          <span className="font-bold text-slate-800 tabular-nums">{kwh.toFixed(1)} kWh</span>
                          {' · '}
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${(kwh / maxRoomKwh) * 100}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Card>

            {/* solar vs consumption */}
            <Card>
              <SectionTitle title={t('solar.title')} hint={t('solar.hint')} />
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-amber-50 p-4 text-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-700">{t('solar.generated')}</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600">
                    {solarKwh.toFixed(1)} kWh
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50 p-4 text-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{t('solar.consumed')}</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600">
                    {dailyKwh.toFixed(1)} kWh
                  </p>
                </div>
                <div className="rounded-2xl bg-sky-50 p-4 text-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-700">{t('solar.share')}</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-sky-600">
                    {solarShare.toFixed(0)}%
                  </p>
                </div>
              </div>
              <p className="mb-2 mt-5 text-xs font-semibold text-slate-500">{t('chart.solarTitle')}</p>
              <div className="flex h-24 items-end gap-1" role="img" aria-label={t('chart.solarTitle')}>
                {SOLAR_KW.map((v, i) => (
                  <div
                    key={i}
                    title={`${String(6 + i).padStart(2, '0')}:00 — ${v.toFixed(1)} kW`}
                    className="flex-1 rounded-t-md bg-amber-400/80 hover:bg-amber-400"
                    style={{ height: `${Math.max(2, (v / maxSolar) * 100)}%` }}
                  />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>06:00</span>
                <span>09:00</span>
                <span>12:00</span>
                <span>15:00</span>
                <span>18:00</span>
              </div>
            </Card>
          </div>

          {/* ------------------------------------------------- right column */}
          <div className="space-y-5 lg:col-span-2">
            {/* biggest consumers */}
            <Card>
              <SectionTitle title={t('consumers.title')} hint={t('consumers.hint')} />
              <ul className="space-y-3">
                {sortedConsumers.map((device) => {
                  const Icon = DEVICE_ICONS[device.id] ?? Plug
                  const draw = deviceDrawW(device)
                  const hasEco = device.watts !== device.ecoWatts
                  return (
                    <li
                      key={device.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        device.on ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                              device.on ? 'bg-emerald-500/15 text-emerald-600' : 'bg-slate-200/70 text-slate-400'
                            }`}
                          >
                            <Icon size={22} />
                          </span>
                          <div>
                            <h3 className="text-sm font-bold">{t(`deviceNames.${device.id}`)}</h3>
                            <p className="text-xs text-slate-500">
                              {t(`roomNames.${device.room}`)} ·{' '}
                              <span className="font-bold text-slate-700 tabular-nums">{Math.round(draw)} W</span>
                              {' · '}
                              <span className="tabular-nums">{deviceDailyKwh(device).toFixed(1)} kWh/day</span>
                            </p>
                          </div>
                        </div>
                        <Toggle
                          on={device.on}
                          onChange={(v) => updateDevice(device.id, { on: v })}
                          label={t(`deviceNames.${device.id}`)}
                        />
                      </div>
                      {hasEco && (
                        <button
                          type="button"
                          disabled={!device.on}
                          onClick={() => updateDevice(device.id, { eco: !device.eco })}
                          className={`mt-3 flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                            device.eco
                              ? 'bg-emerald-500 text-white'
                              : 'bg-white text-emerald-700 ring-1 ring-emerald-500/40 hover:bg-emerald-50'
                          } ${!device.on ? 'cursor-not-allowed opacity-40' : ''}`}
                        >
                          <span className="flex items-center gap-1.5">
                            <Leaf size={15} weight="fill" /> {t('consumers.ecoMode')}
                          </span>
                          <span>
                            {device.eco ? t('consumers.ecoOn') : t('consumers.ecoOff')} ·{' '}
                            {device.ecoWatts} W
                          </span>
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Card>

            {/* automations */}
            <Card>
              <SectionTitle title={t('automations.title')} hint={t('automations.hint')} />
              <ul className="space-y-2.5">
                {state.automations.map((rule) => (
                  <li key={rule.id} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-3">
                    <div>
                      <p className="text-sm font-bold">{t(`automations.${rule.id}Title`)}</p>
                      <p className="text-xs text-slate-500">{t(`automations.${rule.id}Desc`)}</p>
                    </div>
                    <Toggle
                      on={rule.on}
                      onChange={(v) =>
                        setState((s) => ({
                          ...s,
                          automations: s.automations.map((a) => (a.id === rule.id ? { ...a, on: v } : a)),
                        }))
                      }
                      label={t(`automations.${rule.id}Title`)}
                    />
                  </li>
                ))}
              </ul>
            </Card>

            {/* tips */}
            <Card>
              <SectionTitle title={t('tips.title')} hint={t('tips.hint')} />
              <p className="mb-3 text-xs font-semibold text-slate-500">
                {t('tips.checked')}: {tipsDone}/{state.tips.length} · {t('tips.potential')}:{' '}
                <span className="font-bold text-emerald-600 tabular-nums">${tipsSaving}/mo</span>
              </p>
              <ul className="space-y-2.5">
                {state.tips.map((tip) => (
                  <li key={tip.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setState((s) => ({
                          ...s,
                          tips: s.tips.map((tp) => (tp.id === tip.id ? { ...tp, done: !tp.done } : tp)),
                        }))
                      }
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-start transition ${
                        tip.done ? 'bg-emerald-50 ring-1 ring-emerald-500/30' : 'bg-slate-50 hover:bg-slate-100'
                      }`}
                    >
                      {tip.done ? (
                        <CheckCircle size={20} weight="fill" className="shrink-0 text-emerald-500" />
                      ) : (
                        <Circle size={20} className="shrink-0 text-slate-400" />
                      )}
                      <span className={`flex-1 text-sm font-semibold ${tip.done ? 'text-slate-400 line-through' : ''}`}>
                        {t(`tips.${tip.id}Title`)}
                      </span>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-500/30 tabular-nums">
                        ${tip.savingUsdPerMonth}/mo
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-5 text-xs text-slate-500">
          <p>{t('footer.tagline')}</p>
          <p className="rounded-full bg-white px-3 py-1 font-semibold text-slate-500 ring-1 ring-slate-200">
            {t('footer.demo')}
          </p>
        </footer>
      </div>
    </div>
  )
}
