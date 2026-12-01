import { UNLINKED_PAIRS } from './unlinked'

/**
 * The Ledger page's seed data and vocabulary — ported from the "Advanced Ledger Module"
 * prototype (advanced_ledger_module.html), with its opening balance unchanged. The prototype's
 * entries are all here; the dollar ledger also carries a backlog of entries the bank has not
 * been linked to (unlinked.ts), so Manual Reconciliation has a realistic amount to work with.
 */

export type EntryDirection = 'CREDIT' | 'DEBIT'

/**
 * The ledger is kept per currency, and the page shows one of them at a time.
 *
 * Not a column and not a multi-select: every figure this page prints — a running balance, a
 * closing balance, the comparison's difference — is a sum, and a sum across currencies is
 * not a number. Scoping to one currency is what keeps those figures true, so the filter has
 * no "All" the way the merchant filter does.
 */
export type Currency = 'USD' | 'EUR' | 'GBP'

export const CURRENCIES: Currency[] = ['USD', 'EUR', 'GBP']

/** The currency a session opens on. */
export const DEFAULT_CURRENCY: Currency = 'USD'

export const CURRENCY_LABEL: Record<Currency, string> = {
  USD: 'USD · US Dollar',
  EUR: 'EUR · Euro',
  GBP: 'GBP · Pound Sterling',
}
export type EntryStatus = 'COMPLETED' | 'IN_PROGRESS' | 'FAILED'
export type EntryKind = 'Standard' | 'Pre-funding' | 'Reversal' | 'Adjustment' | 'Fee'

export type LedgerEntry = {
  id: string
  merchantId: string
  currency: Currency
  /** ISO timestamp. */
  date: string
  particulars: string
  amount: number
  type: EntryDirection
  entryType: EntryKind
  status: EntryStatus
  /** 0 when nothing is held. */
  holdAmount: number
  holdReason: string
  reconciled: boolean
  /** Set on an entry once a reversal has been recorded against it. */
  reversedByEntryId?: string
  /** Set on a reversal: the entry it reverses. */
  originalEntryId?: string
}

/** The New Entry form's values. */
export type EntryDraft = {
  merchantId: string
  currency: Currency
  particulars: string
  /** `null` until a number is typed — an empty field, not a zero. */
  amount: number | null
  type: EntryDirection
  entryType: EntryKind
  status: EntryStatus
  /** Set when this entry reverses another: the reference it reverses. */
  originalEntryId?: string
}

/** A new entry opens as a completed standard debit, with nothing typed. */
export const EMPTY_DRAFT: EntryDraft = {
  merchantId: '',
  currency: DEFAULT_CURRENCY,
  particulars: '',
  amount: null,
  type: 'DEBIT',
  entryType: 'Standard',
  status: 'COMPLETED',
}

/**
 * The platform's balance at the start of the period, per currency. A single merchant's view
 * starts at 0.
 *
 * One per currency because each is its own ledger: there is no rate here and nothing is
 * converted, so USD's opening balance has nothing to say about EUR's.
 */
export const OPENING_BALANCE: Record<Currency, number> = {
  USD: 50000,
  EUR: 18000,
  GBP: 9000,
}

export const STATUS_LABEL: Record<EntryStatus, string> = {
  COMPLETED: 'Completed',
  IN_PROGRESS: 'In Progress',
  FAILED: 'Failed',
}

export const DIRECTION_LABEL: Record<EntryDirection, string> = {
  CREDIT: 'Credit',
  DEBIT: 'Debit',
}

/** What the Entry Type select offers, in the prototype's order and wording. */
export const ENTRY_KINDS: { value: EntryKind; label: string }[] = [
  { value: 'Standard', label: 'Standard' },
  { value: 'Pre-funding', label: 'Pre-funding' },
  { value: 'Reversal', label: 'Reversal' },
  { value: 'Adjustment', label: 'Adjustment' },
  { value: 'Fee', label: 'Fee / Charge' },
]

export const INITIAL_ENTRIES: LedgerEntry[] = [
  { currency: 'USD', id: 'TXN-847291', merchantId: 'MERCH-001', date: '2026-10-07T14:30:00Z', particulars: 'Client Invoice #INV-001', amount: 15000, type: 'CREDIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'USD', id: 'TXN-293847', merchantId: 'MERCH-002', date: '2026-10-06T09:15:00Z', particulars: 'AWS Cloud Hosting', amount: 1200, type: 'DEBIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'USD', id: 'TXN-556102', merchantId: 'MERCH-001', date: '2026-10-05T16:45:00Z', particulars: 'Stripe Payout Pre-funding', amount: 5000, type: 'CREDIT', entryType: 'Pre-funding', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'USD', id: 'TXN-992012', merchantId: 'MERCH-003', date: '2026-10-04T11:20:00Z', particulars: 'Suspicious Vendor Payment', amount: 3500, type: 'DEBIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 3500, holdReason: 'Pending AML Check', reconciled: false },
  { currency: 'USD', id: 'TXN-110293', merchantId: 'MERCH-002', date: '2026-10-08T10:00:00Z', particulars: 'International Wire Transfer', amount: 8500, type: 'DEBIT', entryType: 'Standard', status: 'IN_PROGRESS', holdAmount: 0, holdReason: '', reconciled: false },
  { currency: 'USD', id: 'TXN-449302', merchantId: 'MERCH-001', date: '2026-09-15T08:00:00Z', particulars: 'Refund to Customer A', amount: 450, type: 'DEBIT', entryType: 'Reversal', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'USD', id: 'TXN-773821', merchantId: 'MERCH-003', date: '2026-08-22T13:10:00Z', particulars: 'Q3 Partner Settlement', amount: 22000, type: 'CREDIT', entryType: 'Adjustment', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },

  // The backlog's ledger halves: posted, cleared at the bank, never linked.
  ...UNLINKED_PAIRS.map(
    (pair): LedgerEntry => ({ currency: 'USD', id: pair.entryId, merchantId: pair.merchantId, date: pair.date, particulars: pair.particulars, amount: pair.amount, type: pair.type, entryType: 'Standard', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: false }),
  ),

  // Entries with no bank line to find: two still in flight, and two book-only adjustments
  // that will never appear on a statement.
  { currency: 'USD', id: 'TXN-310590', merchantId: 'MERCH-001', date: '2026-11-27T09:20:00Z', particulars: 'Vendor Payment, Acme Supplies', amount: 2300, type: 'DEBIT', entryType: 'Standard', status: 'IN_PROGRESS', holdAmount: 0, holdReason: '', reconciled: false },
  { currency: 'USD', id: 'TXN-310561', merchantId: 'MERCH-003', date: '2026-11-26T15:05:00Z', particulars: 'Client Invoice #INV-027', amount: 4750, type: 'CREDIT', entryType: 'Standard', status: 'IN_PROGRESS', holdAmount: 0, holdReason: '', reconciled: false },
  { currency: 'USD', id: 'TXN-309388', merchantId: 'MERCH-002', date: '2026-11-02T18:00:00Z', particulars: 'Accrued Bank Charges', amount: 60, type: 'DEBIT', entryType: 'Fee', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: false },
  { currency: 'USD', id: 'TXN-308702', merchantId: 'MERCH-001', date: '2026-10-19T12:30:00Z', particulars: 'Write-off Adjustment', amount: 120, type: 'DEBIT', entryType: 'Adjustment', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: false },

  // The euro ledger. Fewer rows than the dollar one on purpose — switching currency should
  // visibly change the page, not just restate it.
  { currency: 'EUR', id: 'TXN-EU-4410', merchantId: 'MERCH-001', date: '2026-10-06T09:40:00Z', particulars: 'Adyen Settlement EU', amount: 9400, type: 'CREDIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'EUR', id: 'TXN-EU-4418', merchantId: 'MERCH-002', date: '2026-09-30T11:05:00Z', particulars: 'Frankfurt DC Lease', amount: 2750, type: 'DEBIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'EUR', id: 'TXN-EU-4423', merchantId: 'MERCH-002', date: '2026-10-02T15:20:00Z', particulars: 'VAT Remittance DE', amount: 1180, type: 'DEBIT', entryType: 'Standard', status: 'IN_PROGRESS', holdAmount: 0, holdReason: '', reconciled: false },

  // The sterling ledger.
  { currency: 'GBP', id: 'TXN-GB-7701', merchantId: 'MERCH-003', date: '2026-10-05T10:15:00Z', particulars: 'Worldpay Settlement UK', amount: 6300, type: 'CREDIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 0, holdReason: '', reconciled: true },
  { currency: 'GBP', id: 'TXN-GB-7705', merchantId: 'MERCH-001', date: '2026-09-22T08:50:00Z', particulars: 'London Office Rent', amount: 1950, type: 'DEBIT', entryType: 'Standard', status: 'COMPLETED', holdAmount: 1950, holdReason: 'Supplier dispute', reconciled: false },
]
