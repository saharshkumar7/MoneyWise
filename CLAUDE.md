# MoneyWise — IAIB 2026 Engineering Contract

## Project Goal
Build a browser-based pocket money and savings tracker for students that runs 100% client-side (no backend, no login/sign-up, no API keys or secrets). Must work seamlessly on desktop (1440px) and small mobile screens (375px) and persist all data in `localStorage`.

## Tech Stack
- React 19 + TypeScript (strict mode) + Vite
- Tailwind CSS v4 + `lucide-react` + `recharts`
- Testing: `vitest` (unit tests for pure logic) + `@playwright/test` (E2E desktop + mobile tests)
- Deployment target: Static build on GitHub Pages at `/MoneyWise/` (case-sensitive, must match the repo name) (`npm run build`, published by `.github/workflows/pages.yml`). Keep asset paths relative.

## Hard Competition Rules (Never Violate)
1. **Zero Auth / Zero Backend / Zero Secrets:** App opens directly into working UI in an Incognito window. Never call external paid APIs or store keys.
2. **Fictional Data Only:** Default demo seed uses fictional student data (e.g., Kabir saving ₹2,000 for headphones by 31 January) with one-click "Reset Demo" and "Clear All" actions.
3. **"This Week" Definition:** Strictly the last 7 calendar days including today and the 6 days before it (local timezone).
4. **Timezone-Safe Dates:** Store dates as `YYYY-MM-DD` strings. Never parse `YYYY-MM-DD` via `new Date(str)` UTC conversion; always parse `(year, month - 1, day)` in local time.
5. **Strict Validation (F1):**
   - Reject blank required fields (`date`, `type`, `category`, `amount`).
   - Reject zero, negative, NaN, or non-numeric amounts.
   - Reject impossible dates (e.g., `2026-02-30`, `2026-13-01`, malformed strings) and dates outside reasonable bounds.
   - Show clear, inline field-level error messages without breaking layout.

## Exact Data Schema
### Transaction
- `id: string`
- `date: string` (`YYYY-MM-DD`)
- `type: 'in' | 'out'` (Money in / Money out)
- `category: string` (Presets: Pocket Money, Gift/Allowance, Side Hustle for `in`; Food & Snacks, Travel, Books & Study, Entertainment, Shopping, Other for `out`)
- `amount: number` (positive INR value, max 2 decimal places)
- `note: string` (optional short description, max 120 chars)
- `createdAt: number` (timestamp for tie-breaking newest-first sorting)

### SavingsGoal
- `title: string` (e.g., "Wireless Headphones")
- `targetAmount: number` (positive INR)
- `targetDate: string` (`YYYY-MM-DD`)

### Settings
- `monthlyBudget: number` (optional monthly spending cap in INR)

## Exact Financial Formulas (Must Be Pure Functions in `src/lib/finance.ts`)
- `totalReceived` = sum of `amount` where `type === 'in'`
- `totalSpent` = sum of `amount` where `type === 'out'`
- `currentBalance` = `totalReceived - totalSpent`
- `goalProgressPct` = `clamp((Math.max(0, currentBalance) / targetAmount) * 100, 0, 100)`
- `amountRemaining` = `Math.max(0, targetAmount - Math.max(0, currentBalance))`
- `daysRemaining` = local calendar days from `today` to `goal.targetDate`
- **Smart Alert 1 (Date-based Goal Pace):**
  - If `amountRemaining === 0`: celebrate goal achieved.
  - If `daysRemaining > 0`: `"Save ₹{Math.ceil(amountRemaining / daysRemaining)} a day to reach your goal in {daysRemaining} day(s)."`
  - If `daysRemaining === 0`: `"Goal target date is today — you still need ₹{amountRemaining}."`
  - If `daysRemaining < 0`: `"Target date passed {Math.abs(daysRemaining)} day(s) ago — ₹{amountRemaining} left. Update your target date!"`
- **Smart Alert 2 (Category Share — Expenses ONLY):**
  - Compute shares exclusively over `type === 'out'` transactions (NEVER include `type === 'in'`).
  - Top category message: `"{Category} is {Math.round(sharePct)}% of your spending."` (handle plural grammar like `"Food & Snacks are 45% of your spending."`).
- **Smart Alert 3+ (Dynamic Bonus Insights):**
  - Weekly spending summary (strictly last 7 days including today).
  - Monthly budget pace warning if `monthlyBudget > 0`.
  - No-spend streak alert (consecutive days up to today with zero `out` transactions).
- **Sorting (F2):** Always sort history newest-first by `date` descending, then `createdAt` descending.

## UI & Mobile Design Standards
- Aesthetic: one soft mint gradient hero with a live phone graphic, borderless grey tiles (`#F3F6F4`) on white, near-black pill buttons (`#0B1512`), one dark card with a green glow per page, Figtree at medium weight with large headings. Emerald `#059669` for inflows/savings, rose `#E11D48` for outflows. No indigo, no outlined boxes, nothing cropped or covered in the graphics.
- Use `tabular-nums` (`font-variant-numeric: tabular-nums`) on EVERY currency figure, percentage, and date.
- Format currency using Indian numbering (`Intl.NumberFormat('en-IN')`) with `₹` prefix.
- Mobile (`375×812`): Sticky bottom navigation bar (`Dashboard`, `History`, `+ Add`, `Goal`, `Coach`), minimum 44px touch targets, zero horizontal overflow (`scrollWidth <= innerWidth`), stacked cards, readable chart labels.
- Desktop (`1440×900`): Top nav inside the hero + clean bento dashboard grid.

## Code Hygiene
- Keep all business math, date parsing, NLP quick-add parsing, validation, and coach heuristics in pure TypeScript modules under `src/lib/` with 100% unit test coverage.
- Run `npm run test` and `npm run build` after every major change before declaring a task complete.
