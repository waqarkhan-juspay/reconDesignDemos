import { OPENING_BALANCE, type Currency, type LedgerEntry } from './data'

/** The merchant filter's "everything" value. */
export const ALL = 'ALL'

export type LedgerRow = LedgerEntry & {
  /** The ledger balance straight after this entry, in the current merchant view. */
  runningBalance: number
}

export type LedgerSummary = {
  openingBalance: number
  /** Completed credits less completed debits, on top of the opening balance. */
  ledgerBalance: number
  /** The ledger balance less funds on hold and in-progress debits — what can be spent. */
  availableBalance: number
  totalHeld: number
  pendingDebits: number
  /** How many entries the two figures above are made of. */
  heldCount: number
  pendingCount: number
  rows: LedgerRow[]
}

/**
 * Money, in the currency it is held in — never converted.
 *
 * `currency` is required rather than defaulted to USD: a default here is a silent $ in
 * front of a euro figure, which is the one mistake this page cannot afford. Making it
 * explicit means the compiler names every place that prints money the moment the ledger
 * stops being single-currency.
 *
 * The formatters are cached per currency because Intl.NumberFormat is expensive to build
 * and the tables call this once per cell.
 */
const MONEY = new Map<Currency, Intl.NumberFormat>()
export const formatCurrency = (amount: number, currency: Currency) => {
  let format = MONEY.get(currency)
  if (!format) {
    format = new Intl.NumberFormat('en-US', { style: 'currency', currency })
    MONEY.set(currency, format)
  }
  return format.format(amount)
}

/** "$", "€", "£" — for an input's unit slot, where the figure is typed rather than shown. */
export const currencySymbol = (currency: Currency) =>
  formatCurrency(0, currency).replace(/[\d.,\s]/g, '')

/**
 * "6 Oct, 2026". No locale writes it this way, so it is assembled from parts — en-US's parts,
 * because en-GB drops the comma and spells September "Sept".
 */
const DATE = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
export const formatDate = (iso: string) => {
  const part = Object.fromEntries(
    DATE.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
  )
  return `${part.day} ${part.month}, ${part.year}`
}

const byDateAscending = (a: LedgerEntry, b: LedgerEntry) =>
  new Date(a.date).getTime() - new Date(b.date).getTime()

/**
 * Every balance on the page, for one merchant or for the whole platform — the prototype's
 * arithmetic, unchanged.
 *
 * Walks the entries oldest-first so each row can carry the balance as it stood after it.
 * Only COMPLETED entries move the ledger balance; an in-progress debit is already spoken for,
 * so it comes off the available balance straight away. A held amount comes off it too,
 * whatever the entry's status.
 *
 * The platform view starts from OPENING_BALANCE. A single merchant's starts from 0, so the
 * figures read as that merchant's own net position.
 */
export function summariseLedger(
  entries: LedgerEntry[],
  merchant: string,
  currency: Currency,
): LedgerSummary {
  // One currency at a time — see data.ts's Currency. Everything below sums, and a sum
  // across currencies is not a number.
  entries = entries.filter((entry) => entry.currency === currency)
  const openingBalance = merchant === ALL ? OPENING_BALANCE[currency] : 0
  let ledgerBalance = openingBalance
  let totalHeld = 0
  let pendingDebits = 0
  let heldCount = 0
  let pendingCount = 0

  const rows = [...entries]
    .sort(byDateAscending)
    .filter((entry) => merchant === ALL || entry.merchantId === merchant)
    .map((entry) => {
      if (entry.holdAmount > 0) {
        totalHeld += entry.holdAmount
        heldCount += 1
      }
      if (entry.status === 'IN_PROGRESS' && entry.type === 'DEBIT') {
        pendingDebits += entry.amount
        pendingCount += 1
      }
      if (entry.status === 'COMPLETED') {
        ledgerBalance += entry.type === 'CREDIT' ? entry.amount : -entry.amount
      }
      return { ...entry, runningBalance: ledgerBalance }
    })
    // Newest first for reading, once every balance has been counted forward.
    .reverse()

  return {
    openingBalance,
    ledgerBalance,
    availableBalance: ledgerBalance - totalHeld - pendingDebits,
    totalHeld,
    pendingDebits,
    heldCount,
    pendingCount,
    rows,
  }
}

/** The search box matches the particulars or the reference, as the prototype did. */
export const matchesQuery = (entry: LedgerEntry, needle: string) =>
  needle === '' ||
  entry.particulars.toLowerCase().includes(needle) ||
  entry.id.toLowerCase().includes(needle)

/** A fresh `TXN-` reference that is not already in the ledger. */
export function newEntryId(existing: LedgerEntry[]) {
  const taken = new Set(existing.map((entry) => entry.id))
  let id: string
  do {
    id = `TXN-${Math.floor(100000 + Math.random() * 900000)}`
  } while (taken.has(id))
  return id
}
