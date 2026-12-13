import { readFile } from 'node:fs/promises'
import { expect, test as base, type Page } from '@playwright/test'

/** Sunday 13 December 2026, just after midnight in India, when it is still the 12th in UTC. */
const NOW = new Date('2026-12-13T00:30:00+05:30')

/** Opens the app on a fixed date, and fails any test that logs a problem or contacts another server. */
const test = base.extend<{ app: Page }>({
  app: async ({ page, baseURL }, run) => {
    const problems: string[] = []
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) problems.push(message.text())
    })
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('request', (request) => {
      const url = request.url()
      if (!url.startsWith(baseURL!) && !/^(blob|data):/.test(url)) problems.push(`External request: ${url}`)
    })
    await page.clock.setFixedTime(NOW)
    await page.goto('/')
    await run(page)
    expect(problems).toEqual([])
  },
})

const openTab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).filter({ visible: true }).getByRole('button', { name }).click()
const openAdd = (page: Page) =>
  page
    .getByRole('button', { name: /^(Add entry|Add)$/ })
    .filter({ visible: true })
    .first()
    .click()
const dialog = (page: Page) => page.getByRole('dialog')
const rows = (page: Page) => page.getByTestId('entry-row')
const alert = (page: Page, kind: string) => page.getByTestId(`alert-${kind}`)

interface Entry {
  type?: 'Money in' | 'Money out'
  amount: string
  category: string
  date?: string
  note?: string
}

let clockTicks = 0

async function addEntry(page: Page, { type = 'Money out', amount, category, date, note }: Entry) {
  // The clock is frozen, so move it on to give each entry its own creation time.
  clockTicks += 1
  await page.clock.setFixedTime(new Date(NOW.getTime() + clockTicks * 1000))
  await openAdd(page)
  await dialog(page).getByText(type, { exact: true }).click()
  await dialog(page).getByLabel('Amount (₹)').fill(amount)
  await dialog(page).getByText(category, { exact: true }).click()
  if (date) await dialog(page).getByLabel('Date').fill(date)
  if (note) await dialog(page).getByLabel('Note (optional)').fill(note)
  await dialog(page).getByRole('button', { name: 'Add entry' }).click()
  await expect(dialog(page)).toBeHidden()
}

async function showAllFilters(page: Page) {
  const toggle = page.getByRole('button', { name: 'Category and dates' })
  if (await toggle.isVisible()) await toggle.click()
}

async function clearAll(page: Page) {
  await page.getByRole('button', { name: 'Clear all data' }).click()
  await dialog(page).getByRole('button', { name: 'Clear all' }).click()
}

test.describe('F1: add entries with validation', () => {
  test('adds money out and money in', async ({ app }) => {
    await addEntry(app, { amount: '51.50', category: 'Travel', note: 'Bus to class' })
    await expect(app.getByTestId('balance')).toHaveText('₹999.50')
    await addEntry(app, { type: 'Money in', amount: '1,00,000', category: 'Side Hustle' })
    await expect(app.getByTestId('balance')).toHaveText('₹1,00,999.50')
  })

  test('blocks blank, zero, negative and non-numeric values', async ({ app }) => {
    await openAdd(app)
    const save = dialog(app).getByRole('button', { name: 'Add entry' })
    await dialog(app).getByLabel('Date').fill('')
    await save.click()
    for (const message of ['Enter an amount.', 'Choose a category.', 'Pick a date.']) {
      await expect(dialog(app).getByText(message)).toBeVisible()
    }
    const amount = dialog(app).getByLabel('Amount (₹)')
    await expect(amount).toBeFocused()
    for (const bad of ['0', '-50', 'abc', '1e3', '9.999']) {
      await amount.fill(bad)
      await save.click()
      await expect(amount).toHaveAttribute('aria-invalid', 'true')
    }
    await app.keyboard.press('Escape')
    await expect(dialog(app)).toBeHidden()
    await expect(app.getByTestId('balance')).toHaveText('₹1,051')
  })

  test('blocks impossible and future dates', async ({ app }) => {
    await openAdd(app)
    await dialog(app).getByLabel('Amount (₹)').fill('10')
    await dialog(app).getByText('Travel', { exact: true }).click()
    const date = dialog(app).getByLabel('Date')
    await date.focus()
    await app.keyboard.type('30022026')
    await dialog(app).getByRole('button', { name: 'Add entry' }).click()
    await expect(dialog(app).getByText("That date doesn't exist.")).toBeVisible()
    await date.fill('2026-12-14')
    await dialog(app).getByRole('button', { name: 'Add entry' }).click()
    await expect(dialog(app).getByText("Date can't be in the future.")).toBeVisible()
  })
})

test('F2: history is newest first and survives a reload', async ({ app }) => {
  await addEntry(app, { amount: '30', category: 'Other', date: '2026-12-05', note: 'Older entry' })
  await addEntry(app, { amount: '20', category: 'Travel', note: 'First today' })
  await addEntry(app, { amount: '25', category: 'Travel', note: 'Second today' })
  await openTab(app, 'History')
  await app.reload()
  await expect(rows(app)).toHaveCount(15)
  await expect(rows(app).nth(0)).toContainText('Second today')
  await expect(rows(app).nth(1)).toContainText('First today')
  await expect(rows(app).nth(2)).toContainText('Canteen lunch')
  await expect(rows(app).nth(8)).toContainText('Older entry')
  await expect(rows(app).last()).toContainText('Monthly pocket money')
})

test.describe('F3: edit and delete', () => {
  test('editing updates everything at once', async ({ app }) => {
    await openTab(app, 'History')
    await app.getByRole('button', { name: 'Edit Canteen lunch' }).click()
    await expect(dialog(app).getByLabel('Amount (₹)')).toHaveValue('110')
    await dialog(app).getByLabel('Amount (₹)').fill('1110')
    await dialog(app).getByRole('button', { name: 'Save changes' }).click()
    await openTab(app, 'Dashboard')
    await expect(app.getByTestId('balance')).toHaveText('₹51')
    await expect(app.getByTestId('week-spent')).toHaveText('₹1,414')
    await expect(app.getByTestId('goal-pct')).toHaveText('2%')
    await expect(alert(app, 'goal')).toContainText('Save ₹40 a day')
    await expect(alert(app, 'category')).toContainText('Food & Snacks are 68% of your spending.')
    await expect(app.getByRole('button', { name: /Food & Snacks\s*68%\s*₹1,350/ })).toBeVisible()
    await app.reload()
    await expect(app.getByTestId('balance')).toHaveText('₹51')
  })

  test('deleting updates totals and can be undone', async ({ app }) => {
    await openTab(app, 'History')
    await app.getByRole('button', { name: 'Delete Canteen lunch' }).click()
    await expect(rows(app)).toHaveCount(11)
    await app.getByRole('button', { name: 'Undo' }).click()
    await expect(rows(app)).toHaveCount(12)
    await app.getByRole('button', { name: 'Delete Canteen lunch' }).click()
    await openTab(app, 'Dashboard')
    await app.reload()
    await expect(app.getByTestId('balance')).toHaveText('₹1,161')
    await expect(alert(app, 'goal')).toContainText('Save ₹18 a day')
  })
})

test.describe('F4: filters and search', () => {
  test('filters by type, category, date and text', async ({ app }) => {
    await openTab(app, 'History')
    const count = app.getByTestId('result-count')
    await app.getByRole('button', { name: 'Money in' }).click()
    await expect(count).toHaveText('3 entries')
    await app.getByRole('button', { name: 'All', exact: true }).click()

    await app.getByLabel('Search').fill('COFFEE')
    await expect(count).toHaveText('1 entry')
    await app.getByLabel('Search').fill('')

    await showAllFilters(app)
    await app.getByLabel('Category').selectOption('Food & Snacks')
    await expect(count).toHaveText('4 entries')
    await app.getByRole('button', { name: 'This week' }).click()
    await expect(count).toHaveText('2 entries')
    await app.getByRole('button', { name: 'Clear filters' }).click()
    await expect(count).toHaveText('12 entries')

    await app.getByRole('button', { name: 'This month' }).click()
    await expect(count).toHaveText('11 entries')
    await app.getByLabel('From', { exact: true }).fill('2026-12-05')
    await app.getByLabel('To', { exact: true }).fill('2026-12-07')
    await expect(count).toHaveText('3 entries')
    await app.getByLabel('From', { exact: true }).fill('2026-12-09')
    await expect(app.getByText('The From date is after the To date.')).toBeVisible()
  })

  test('opens from a chart category', async ({ app }) => {
    await app.getByRole('button', { name: /^Travel\s*18%\s*₹180/ }).click()
    await expect(app.getByTestId('result-count')).toHaveText('2 entries')
  })
})

test('F5: dashboard shows totals, chart and goal', async ({ app }) => {
  await expect(app.getByTestId('balance')).toHaveText('₹1,051')
  await expect(app.getByTestId('total-received')).toHaveText('₹2,050')
  await expect(app.getByTestId('total-spent')).toHaveText('₹999')
  await expect(app.getByTestId('week-spent')).toHaveText('₹414')
  await expect(app.getByTestId('category-chart').locator('.recharts-sector')).toHaveCount(5)
  await expect(app.getByTestId('goal-saved')).toHaveText('₹1,051')
  await expect(app.getByRole('progressbar', { name: /Wireless Headphones/ })).toHaveAttribute('aria-valuenow', '52')
})

test.describe('F6: smart alerts', () => {
  test('shows the daily amount and the top category', async ({ app }) => {
    await expect(alert(app, 'goal')).toHaveText('Save ₹20 a day to reach your goal in 49 days.')
    await expect(alert(app, 'category')).toHaveText('Food & Snacks are 35% of your spending.')
  })

  test('follows every change to the goal', async ({ app }) => {
    const setGoal = async (amount: string, date: string) => {
      await app.getByRole('button', { name: 'Edit goal' }).click()
      await dialog(app).getByLabel('Target amount (₹)').fill(amount)
      await dialog(app).getByLabel('Target date').fill(date)
      await dialog(app).getByRole('button', { name: 'Save goal' }).click()
    }
    await setGoal('2051', '2026-12-14')
    await expect(alert(app, 'goal')).toHaveText('Save ₹1,000 a day to reach your goal in 1 day.')
    await setGoal('2051', '2026-12-13')
    await expect(alert(app, 'goal')).toHaveText('Goal target date is today — you still need ₹1,000.')
    await setGoal('2051', '2026-12-11')
    await expect(alert(app, 'goal')).toHaveText('Target date passed 2 days ago — ₹1,000 left. Update your target date!')
    await setGoal('1000', '2026-12-31')
    await expect(alert(app, 'goal')).toContainText('Goal achieved!')
  })
})

test.describe('bonus features', () => {
  test('quick add previews, then fills the form', async ({ app }) => {
    await app.getByLabel('Quick add').fill('85 momos snacks yesterday')
    const preview = app.getByTestId('quick-preview')
    for (const chip of ['Money out', '₹85', 'Food & Snacks', 'Yesterday', '“momos”']) {
      await expect(preview.getByText(chip, { exact: true })).toBeVisible()
    }
    await app.keyboard.press('Enter')
    await expect(dialog(app).getByLabel('Amount (₹)')).toHaveValue('85')
    await expect(dialog(app).getByLabel('Date')).toHaveValue('2026-12-12')
    await dialog(app).getByRole('button', { name: 'Add entry' }).click()
    await expect(app.getByTestId('balance')).toHaveText('₹966')
  })

  test('quick add works inside the add form', async ({ app }) => {
    await openAdd(app)
    await dialog(app).getByLabel('Quick add').fill('+500 pocket money today')
    await dialog(app).getByRole('button', { name: 'Fill form' }).click()
    await dialog(app).getByRole('button', { name: 'Add entry' }).click()
    await expect(app.getByTestId('balance')).toHaveText('₹1,551')
  })

  test('the simulator reacts to its sliders', async ({ app }) => {
    await openTab(app, 'Goal')
    await app.getByLabel('Trim Food & Snacks').fill('0')
    await app.getByLabel('Save extra every day').fill('0')
    await expect(app.getByTestId('days-saved')).toHaveText('Move a slider to get there sooner.')
    await expect(app.getByTestId('simulated-date')).toHaveText('10 Jan 2027')
    await app.getByLabel('Save extra every day').fill('100')
    await expect(app.getByTestId('simulated-date')).toHaveText('21 Dec 2026')
    await expect(app.getByTestId('days-saved')).toHaveText('You get there 20 days sooner.')
  })

  test('the budget warns at 80% and over 100%', async ({ app }) => {
    const setBudget = async (amount: string) => {
      await app.getByRole('button', { name: 'Edit budget' }).click()
      await dialog(app)
        .getByLabel(/Most you want to spend/)
        .fill(amount)
      await dialog(app).getByRole('button', { name: 'Save budget' }).click()
    }
    await expect(app.getByTestId('budget-status')).toHaveText('On track')
    await setBudget('1200')
    await expect(app.getByTestId('budget-status')).toHaveText('Caution')
    await setBudget('900')
    await expect(app.getByTestId('budget-status')).toHaveText('Over budget')
    await expect(alert(app, 'budget')).toHaveText('You are ₹99 over your ₹900 monthly budget.')
  })

  test('badges follow progress', async ({ app }) => {
    await addEntry(app, { type: 'Money in', amount: '1000', category: 'Gift/Allowance' })
    await openTab(app, 'Goal')
    await expect(app.getByTestId('badge-goal-100')).toHaveAttribute('data-unlocked', 'true')
    await expect(app.getByTestId('badge-no-spend-3')).toHaveAttribute('data-unlocked', 'false')
  })

  test('the offline coach answers from the entries', async ({ app }) => {
    await openTab(app, 'Coach')
    await expect(app.getByTestId('coach-mode')).toContainText('works offline')
    await expect(app.getByTestId('coach-insights').getByRole('listitem')).toHaveCount(5)
    await app.getByRole('button', { name: 'Where is my money leaking?' }).click()
    await expect(app.getByTestId('coach-message').last()).toContainText('₹350 in the last 30 days')
    await app.getByLabel('Your question').fill('Can I afford ₹5,000 shoes?')
    await app.keyboard.press('Enter')
    await expect(app.getByTestId('coach-message').last()).toContainText('you are ₹3,949 short')
  })

  test('the coach uses an on-device model when there is one, and falls back when it fails', async ({ app }) => {
    await app.addInitScript(() => {
      const create = async () => ({
        prompt: async (question: string) => {
          if (question.includes('break')) throw new Error('model failed')
          return `Model says: ${question}`
        },
      })
      Object.assign(window, { LanguageModel: { availability: async () => 'available', create } })
    })
    await app.reload()
    await openTab(app, 'Coach')
    await expect(app.getByTestId('coach-mode')).toHaveText('On-device AI active')
    const question = app.getByLabel('Your question')
    await question.fill('Hello')
    await question.press('Enter')
    await expect(app.getByTestId('coach-message').last()).toContainText('Model says: Hello')
    await question.fill('break my balance')
    await question.press('Enter')
    await expect(app.getByTestId('coach-message').last()).toContainText('which leaves ₹1,051')
  })

  test('exports, clears and imports', async ({ app }) => {
    const exportFile = async (name: string) => {
      const [file] = await Promise.all([
        app.waitForEvent('download'),
        dialog(app).getByRole('button', { name }).click(),
      ])
      return file.path()
    }
    await app.getByRole('button', { name: 'Your data' }).filter({ visible: true }).click()
    expect(await readFile(await exportFile('Export CSV'), 'utf8')).toContain(
      '2026-12-11,Money out,Food & Snacks,110.00',
    )
    const backup = await exportFile('Export JSON backup')
    await app.keyboard.press('Escape')

    await clearAll(app)
    await expect(app.getByTestId('balance')).toHaveText('₹0')

    await app.getByRole('button', { name: 'Your data' }).filter({ visible: true }).click()
    const picker = dialog(app).getByLabel('Backup file')
    await picker.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
    await expect(dialog(app).getByText("This file isn't a MoneyWise backup.")).toBeVisible()
    await picker.setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: await readFile(backup) })
    await dialog(app).getByRole('button', { name: 'Import' }).click()
    await expect(app.getByTestId('balance')).toHaveText('₹1,051')
  })
})

test.describe('resilience', () => {
  test('stays empty after clearing, and can bring the demo back', async ({ app }) => {
    await clearAll(app)
    await app.reload()
    await expect(app.getByTestId('balance')).toHaveText('₹0')
    for (const tab of ['History', 'Goal', 'Coach', 'Dashboard']) await openTab(app, tab)
    await app.getByRole('button', { name: 'Load demo data' }).click()
    await expect(app.getByTestId('balance')).toHaveText('₹1,051')
  })

  test('recovers from unreadable saved data', async ({ app }) => {
    await app.evaluate(() => localStorage.setItem('moneywise', '{broken'))
    await app.reload()
    await expect(app.getByText(/could not be read/)).toBeVisible()
    await expect(app.getByTestId('balance')).toHaveText('₹1,051')
  })

  test('handles a negative balance', async ({ app }) => {
    await addEntry(app, { amount: '2000', category: 'Shopping' })
    await expect(app.getByTestId('balance')).toHaveText('-₹949')
    await expect(app.getByTestId('goal-pct')).toHaveText('0%')
    await openTab(app, 'Goal')
    await expect(app.getByTestId('current-date')).toHaveText('Never at this pace')
  })
})

test.describe('layout', () => {
  test('the hero headline follows the goal', async ({ app }) => {
    await expect(app.getByRole('heading', { level: 1 })).toHaveText('₹949 away from Wireless Headphones.')
    await clearAll(app)
    await expect(app.getByRole('heading', { level: 1 })).toHaveText('Small savings, big plans.')
  })

  const overflow = (page: Page) =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

  test('never scrolls sideways, even with long text and large amounts', async ({ app }) => {
    await addEntry(app, {
      type: 'Money in',
      amount: '9999999.99',
      category: 'Side Hustle',
      note: 'W'.repeat(120),
    })
    for (const tab of ['Dashboard', 'History', 'Goal', 'Coach']) {
      await openTab(app, tab)
      expect(await overflow(app), tab).toBeLessThanOrEqual(0)
    }
    await openAdd(app)
    expect(await dialog(app).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  })

  test('every button is at least 44px tall and wide', async ({ app }) => {
    for (const tab of ['Dashboard', 'History', 'Goal', 'Coach']) {
      await openTab(app, tab)
      const small = await app.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('button, select, input')]
          .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
          .map((el) => ({ name: el.ariaLabel ?? el.textContent, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.height < 44 || box.width < 44)
          .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
      )
      expect(small, tab).toEqual([])
    }
  })
})
