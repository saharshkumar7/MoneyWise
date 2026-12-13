import type { TransactionType } from '../types/finance.ts'
import { addDays, isValidISODate, makeISO, parseISODate, weekdayOf } from './dates.ts'
import { MAX_NOTE_LENGTH, parseAmount, validateTransaction, type TransactionInput } from './validation.ts'

export interface QuickAddResult {
  /** Ready for the entry form. Anything that could not be read is left blank. */
  input: TransactionInput
  amount: number | null
  /** What still needs fixing before this can be saved. */
  problem: string | undefined
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTH =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DAY = '(0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?'

interface CategoryRule {
  type: TransactionType
  category: string
  /** Words that only name the category. They are dropped from the note. */
  names: RegExp
  /** Words that describe the thing itself. They stay in the note. */
  items: RegExp | null
}

const RULES: CategoryRule[] = [
  { type: 'in', category: 'Pocket Money', names: /\bpocket ?money\b/i, items: null },
  {
    type: 'in',
    category: 'Gift/Allowance',
    names: /\b(gift|allowance)\b/i,
    items: /\b(birthday|diwali|eid|shagun)\b/i,
  },
  {
    type: 'in',
    category: 'Side Hustle',
    names: /\bside ?hustle\b/i,
    items: /\b(freelanc\w*|tutoring|tutored|salary|job|work|gig|sold|designed|internship|commission)\b/i,
  },
  {
    type: 'out',
    category: 'Food & Snacks',
    names: /\b(food|snacks?)\b/i,
    items:
      /\b(momos?|samosas?|pizza|burgers?|chai|tea|coffee|lunch|dinner|breakfast|canteen|maggi|noodles|juice|ice ?cream|chips|dosa|biryani|rolls?|sandwich|chocolates?|cake|thali|cafe|restaurant|swiggy|zomato|golgappa|pani ?puri|lassi|shake)\b/i,
  },
  {
    type: 'out',
    category: 'Travel',
    names: /\b(travel|transport)\b/i,
    items: /\b(bus|metro|auto|rickshaw|cab|taxi|uber|ola|rapido|train|petrol|fuel|fare|ticket to|parking|cycle)\b/i,
  },
  {
    type: 'out',
    category: 'Books & Study',
    names: /\b(study|stationery)\b/i,
    items:
      /\b(books?|notebooks?|textbooks?|pens?|pencils?|geometry|tuition|course|exam|fees?|photocopy|print\w*|xerox|project|calculator)\b/i,
  },
  {
    type: 'out',
    category: 'Entertainment',
    names: /\bentertainment\b/i,
    items: /\b(movies?|cinema|games?|gaming|netflix|spotify|concert|cricket|arcade|bowling|party|show)\b/i,
  },
  {
    type: 'out',
    category: 'Shopping',
    names: /\bshopping\b/i,
    items:
      /\b(clothes|shirt|t-?shirt|jeans|shoes|sneakers|bag|cover|case|charger|earphones|headphones|watch|amazon|flipkart|myntra|cosmetics|gift for)\b/i,
  },
]

const SPENT = /\b(spent|paid|bought|gave|gift for)\b/i
const RECEIVED = /\b(got|received|earned|from (?:mom|mum|dad|papa|mummy|nani|nana|dadi|dada|uncle|aunty|aunt))\b/i
const EDGE_WORDS =
  /^(?:(?:on|for|from|at|in|the|a|an|of|spent|paid|bought|got|received|earned|last|rs|rupees)\b|[-–,.:;+]|\s)+/i
const TRAILING_WORDS = /(?:\s(?:on|for|from|at|in|the|a|an|of|last)|[-–,.:;+]|\s)+$/i

/** A date typed without a year means its latest occurrence, so "28 Dec" typed in January is last year's. */
function resolveDate(day: number, month: number, year: number | null, today: string): string {
  const thisYear = parseISODate(today)!.year
  if (year !== null) return makeISO(year < 100 ? 2000 + year : year, month, day)
  const candidate = makeISO(thisYear, month, day)
  return candidate > today ? makeISO(thisYear - 1, month, day) : candidate
}

type DateReader = [
  pattern: RegExp,
  read: (match: RegExpExecArray, today: string) => string,
  /** Skip this reading when it would leave no number to be the amount. */
  option?: 'leaves-amount',
]

const monthOf = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1
const yearOf = (text: string | undefined) => (text ? Number(text) : null)

const DATE_READERS: DateReader[] = [
  [/\bday before yesterday\b/i, (_, today) => addDays(today, -2)],
  [/\byesterday\b/i, (_, today) => addDays(today, -1)],
  [/\btoday\b/i, (_, today) => today],
  [/\btomorrow\b/i, (_, today) => addDays(today, 1)],
  [/\b(\d{1,3}) days? ago\b/i, (m, today) => addDays(today, -Number(m[1]))],
  [/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, (m) => makeISO(Number(m[1]), Number(m[2]), Number(m[3]))],
  [
    /(?<![\d/-])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?(?![\d/-])/,
    (m, today) => resolveDate(Number(m[1]), Number(m[2]), yearOf(m[3]), today),
  ],
  [
    new RegExp(`\\b${DAY} ${MONTH},? (20\\d{2})\\b`, 'i'),
    (m, today) => resolveDate(Number(m[1]), monthOf(m[2]), yearOf(m[3]), today),
    'leaves-amount',
  ],
  [new RegExp(`\\b${DAY} ${MONTH}\\b`, 'i'), (m, today) => resolveDate(Number(m[1]), monthOf(m[2]), null, today)],
  [new RegExp(`\\b${MONTH} ${DAY}\\b`, 'i'), (m, today) => resolveDate(Number(m[2]), monthOf(m[1]), null, today)],
  [
    new RegExp(`\\b(last )?(${WEEKDAYS.join('|')})\\b`, 'i'),
    (m, today) => {
      const back = (weekdayOf(today) - WEEKDAYS.indexOf(m[2].toLowerCase()) + 7) % 7
      return addDays(today, -(back === 0 && m[1] ? 7 : back))
    },
  ],
]

const cut = (text: string, match: RegExpExecArray) =>
  `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`

function takeDate(text: string, today: string): { date: string; rest: string } {
  for (const [pattern, read, option] of DATE_READERS) {
    const match = pattern.exec(text)
    if (!match) continue
    const rest = cut(text, match)
    if (option !== 'leaves-amount' || /\d/.test(rest)) return { date: read(match, today), rest }
  }
  return { date: today, rest: text }
}

const AMOUNT =
  /(?:^|\s)([+\-−])?\s?(₹|rs\.?|inr)?\s?(\d[\d,]*(?:\.\d+)?|\.\d+)(k)?(?:\s?(₹|rs\.?|rupees|inr|\/-))?(?=[\s,.!]|$)/gi

function takeAmount(text: string): { amount: string; sign: string; rest: string } {
  const found = [...text.matchAll(AMOUNT)].map((match) => {
    const digits = match[3].replace(/,+$/, '')
    return {
      match,
      amount: match[4] ? String(Math.round(Number(digits.replaceAll(',', '')) * 100_000) / 100) : digits,
      sign: match[1] ?? '',
      marked: Boolean(match[1] || match[2] || match[5]),
    }
  })
  const size = (candidate: (typeof found)[number]) => Number(candidate.amount.replaceAll(',', ''))
  // "2 coffees 60": without a ₹ or a sign to go by, the larger number is the price.
  const best = found.sort((a, b) => Number(b.marked) - Number(a.marked) || size(b) - size(a))[0]
  if (!best) return { amount: '', sign: '', rest: text }
  return { amount: best.amount, sign: best.sign, rest: cut(text, best.match) }
}

function readType(text: string, sign: string): TransactionType {
  if (sign === '+') return 'in'
  if (sign !== '' || SPENT.test(text)) return 'out'
  if (RECEIVED.test(text)) return 'in'
  const first = firstRule(text, RULES)
  return first?.type ?? 'out'
}

/** The rule whose keyword comes earliest. */
function firstRule(text: string, rules: CategoryRule[]): CategoryRule | undefined {
  const position = (rule: CategoryRule) =>
    Math.min(...[rule.names, rule.items].map((words) => words?.exec(text)?.index ?? Infinity))
  return rules.filter((rule) => position(rule) < Infinity).sort((a, b) => position(a) - position(b))[0]
}

/** Turns `85 momos snacks yesterday` into a filled-in entry. Returns null for blank text. */
export function parseQuickAdd(text: string, today: string): QuickAddResult | null {
  const trimmed = text.trim()
  if (trimmed === '') return null

  const { date, rest: withoutDate } = takeDate(trimmed, today)
  const { amount, sign, rest: words } = takeAmount(withoutDate)
  const type = readType(words, sign)
  const rule = firstRule(
    words,
    RULES.filter((r) => r.type === type),
  )
  const note = (rule ? words.replace(rule.names, ' ') : words)
    .replace(/\s+/g, ' ')
    .replace(EDGE_WORDS, '')
    .replace(TRAILING_WORDS, '')
    .slice(0, MAX_NOTE_LENGTH)

  const input: TransactionInput = {
    date: isValidISODate(date) ? date : '',
    type,
    category: rule?.category ?? (type === 'in' ? 'Pocket Money' : 'Other'),
    amount,
    note,
  }
  const checked = validateTransaction({ ...input, date }, today)
  const parsed = parseAmount(amount)
  return {
    input,
    amount: parsed.ok ? parsed.value : null,
    problem: checked.ok ? undefined : (checked.errors.amount ?? checked.errors.date),
  }
}
