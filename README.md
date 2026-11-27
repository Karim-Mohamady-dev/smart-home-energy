# Voltia — Home Energy Dashboard

An original whole-home energy dashboard, written from scratch in React 19 +
TypeScript + Vite + Tailwind CSS v4. All code, copy, and demo content in
this project is original. It is deliberately distinct from the other
smart-home builds in this collection: batch 1's **Hovira** is a dark,
glassmorphism, device/climate-first control panel, while **Voltia** is a
**light-themed, energy-first** dashboard — live power, rooms, solar and the
bill are the whole point, not device control.

## Honest note on the source

This project was inspired by a Code & Chill Facebook reel titled
"Smart Home Dashboard" (123k views, row 3 of the page's reels grid). Only
the title was visible — Facebook's login wall blocked watching the video
itself — so this is **not a frame-by-frame copy**. It is a faithful
interpretation of that kind of dashboard (a smart-home energy dashboard)
rebuilt in a clean light house style under the original brand name
"Voltia".

## What it does

- **Live usage** — total draw in kW computed live from the state of all
  10 devices. Seed: **6.03 kW** (HVAC 1,800 W + water heater 1,500 W +
  EV charger 1,100 W in eco + fridge 150 W + dishwasher 1,050 W + lights
  240 W + TV 130 W + router 60 W; washer and oven off).
- **Hourly usage chart** — 24 bars for today (demo profile summing to
  ~32 kWh, matching the seeded device totals). The bars **scale live**
  with the current total draw: toggle a device or switch eco mode and
  the whole chart moves. The current hour is highlighted.
- **Per-room consumption** — daily kWh per room, computed live from the
  devices in that room: Bedroom 14.4, Bathroom 4.5, Garage 4.4,
  Kitchen 5.2, Living room 3.4 kWh (seed). Bars and percentages update
  with every toggle.
- **Biggest consumers** — all 10 devices sorted by daily kWh, each with
  a working on/off toggle, a live watt draw and a daily kWh figure.
  Devices with an eco mode (HVAC, water heater, EV charger,
  dishwasher, washer, oven, lights) have a working **eco-mode button**:
  eco lowers the draw (e.g. EV charger 2,200 → 1,100 W, HVAC
  1,800 → 1,200 W) and the live total, room bars, solar share and bill
  all update immediately.
- **Solar vs consumption** — today's solar production **21.5 kWh**
  (computed from the 06:00–18:00 demo profile), consumption
  **31.9 kWh** at seed, solar share **67%**, grid import
  **10.4 kWh** — all recomputed live as devices change. Includes an
  hourly solar-production bar chart.
- **Monthly bill estimate** — computed live as
  `daily kWh × 30 days × $0.16/kWh`: **$153.00** at seed. Switching
  the EV charger out of eco mode raises it to about $174; turning
  everything off drops it toward $0.
- **Automation rules** — 4 rules with working toggles (turn off AC when
  nobody is home, charge EV on solar surplus only, run dishwasher at
  off-peak hours, dim lights after 23:00). State persists.
- **Energy-saving tips** — 5 tips with a monthly saving each
  ($9 + $6 + $4 + $3 + $5 = $27/mo total). Tap to check off; the
  checked count and the running saving total update live. State
  persists.
- **Bilingual EN / عربي** — full language toggle (saved in
  `localStorage` under `smart-home-energy-lang`); switches the whole
  UI to Arabic with RTL layout.
- **Reset demo data** — restores the original demo state.

Device, automation and tip states persist in `localStorage`
(`smart-home-energy-state-v1`); changes are stored only in the
visitor's own browser — nothing is sent anywhere.

## Demo data

All devices, rooms, solar figures and prices are **fictional sample
data** for a made-up home ("Voltia"). The footer labels the page as
demo data.

## Run it

```bash
npm run build   # tsc + vite build -> dist/
npm run dev     # local dev server
npm run preview # serve the production build
```

## Tech

- React 19, TypeScript (strict), Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Phosphor icons (`@phosphor-icons/react`)
- Hand-rolled JSON i18n (`src/i18n.ts`, `locales/en/common.json`,
  `locales/ar/common.json`) — no i18n library
