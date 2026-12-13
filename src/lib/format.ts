const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const paise = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** `₹1,23,456`, `₹99.50`, `-₹40`. Paise appear only when there are any. */
export function formatINR(amount: number): string {
  const rounded = roundMoney(amount)
  const abs = Math.abs(rounded)
  const text = Number.isInteger(abs) ? whole.format(abs) : paise.format(abs)
  return `${rounded < 0 ? '-' : ''}₹${text}`
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100
}

/** Rounds down so 99.7% never reads as a finished 100%. */
export function formatProgress(pct: number): string {
  return `${Math.floor(pct)}%`
}

export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
