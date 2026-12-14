# MoneyWise

A pocket money and savings tracker for students. Log what comes in and what goes out, set a savings goal, and see how much to put aside each day to reach it on time.

It runs entirely in the browser. There is no login, no server and no API key, and your entries never leave your device.

- **Live app:** https://saharshkumar7.github.io/MoneyWise/
- **Demo video:** _add your video link here_

![MoneyWise dashboard on desktop](docs/desktop-dashboard.png)

<p>
  <img src="docs/mobile-dashboard.png" alt="Dashboard on a phone" width="260" />
</p>

## Try it

The app opens with demo data for Kabir, a fictional student saving ₹2,000 for headphones by 31 January. **Reset demo data** brings that back at any time, and **Clear all data** gives you an empty app.

Three things to try first:

1. Type `85 momos snacks yesterday` in the quick-add bar and press Enter.
2. Delete an entry in **History**, then check the balance, chart, goal and alerts on the dashboard. Undo works too.
3. Move the sliders in **Goal** to see how many days sooner you could finish.

## Features

### Required

| | Feature | Where it lives |
|---|---|---|
| F1 | Add money in or out, with an error message on each invalid field | [EntryForm.tsx](src/components/EntryForm.tsx), [validation.ts](src/lib/validation.ts) |
| F2 | History, newest first, kept after a refresh | [History.tsx](src/views/History.tsx), [storage.ts](src/lib/storage.ts) |
| F3 | Edit and delete, with undo | [EntryRow.tsx](src/components/EntryRow.tsx), [useMoney.ts](src/state/useMoney.ts) |
| F4 | Filter by type, category and dates, and search | [History.tsx](src/views/History.tsx), [finance.ts](src/lib/finance.ts) |
| F5 | Dashboard with totals, category chart and goal progress | [Dashboard.tsx](src/views/Dashboard.tsx), [CategoryChart.tsx](src/components/CategoryChart.tsx), [GoalCard.tsx](src/components/GoalCard.tsx) |
| F6 | Smart alerts: daily savings needed and top spending category | [AlertsPanel.tsx](src/components/AlertsPanel.tsx), [finance.ts](src/lib/finance.ts) |

### Bonus

| Feature | Where it lives |
|---|---|
| Quick add in plain words, with a live preview | [QuickAdd.tsx](src/components/QuickAdd.tsx), [quickAddParser.ts](src/lib/quickAddParser.ts) |
| What-if savings simulator | [Simulator.tsx](src/components/Simulator.tsx), [simulator.ts](src/lib/simulator.ts) |
| Monthly budget with On track, Caution and Over budget | [BudgetCard.tsx](src/components/BudgetCard.tsx), [finance.ts](src/lib/finance.ts) |
| No-spend streak and milestone badges | [Badges.tsx](src/components/Badges.tsx), [finance.ts](src/lib/finance.ts) |
| Money coach that works offline | [Coach.tsx](src/views/Coach.tsx), [coach.ts](src/lib/coach.ts) |
| On-device AI answers, in browsers that have a built-in model | [onDeviceAI.ts](src/lib/onDeviceAI.ts), [useCoach.ts](src/state/useCoach.ts) |
| CSV export, JSON backup and checked import | [DataModal.tsx](src/components/DataModal.tsx), [portability.ts](src/lib/portability.ts) |

![What-if simulator](docs/goal-simulator.png)

![Money coach](docs/ai-coach.png)

## How it works

- **This week** means today and the 6 days before it, in your own timezone.
- **Dates** are stored as `YYYY-MM-DD` text and never parsed as UTC. JavaScript reads `new Date('2026-12-13')` as midnight in London, which can land on the wrong day elsewhere. See [dates.ts](src/lib/dates.ts).
- **Money** is added up in paise, so totals do not drift.
- **Category shares** count money out only.
- **Current pace** in the simulator is the average of your last 30 days.
- **The coach is rule-based.** It answers from your entries using fixed calculations. If your browser has a built-in AI model ready, typed questions go to that model on your device, and the built-in coach takes over if it fails.
- **Saved data is checked on load.** Entries that cannot be read are left out and a backup copy is kept.

## Run it

You need Node.js 22.12 or later.

```bash
npm install
npm run dev
```

### Test

```bash
npm run test              # unit tests
npm run test:coverage     # unit tests, must cover 100% of src/lib
npx playwright install chromium
npx playwright test       # browser tests on desktop (1440px) and mobile (375px)
```

### Build

```bash
npm run build             # static site in dist/
npm run preview
```

Every push to `main` is tested, built and published to GitHub Pages by [pages.yml](.github/workflows/pages.yml). The same build also runs on any static host, such as Vercel, with no environment variables.

## Tools, AI and libraries used

| Tool | Used for |
|---|---|
| Claude Code (Anthropic) | AI coding assistant: wrote the code, tests and documentation from my specification |
| React | User interface |
| TypeScript | Type-safe code |
| Vite | Development server and build |
| Tailwind CSS | Styling |
| Recharts | Category and simulator charts |
| Lucide React | Icons |
| clsx, tailwind-merge | Combining CSS classes |
| Figtree, via Fontsource | Typeface, served with the app |
| Vitest | Unit tests |
| Playwright | Browser tests and the screenshots above |
| Oxlint, Prettier | Code checks and formatting |
| GitHub Pages and GitHub Actions | Hosting and publishing |
| Dribbble, v0 | Browsed for visual inspiration. No artwork or code was copied |
