import type { EntryDirection } from './data'

/**
 * Money both sides recorded but nothing linked — the backlog Manual Reconciliation exists for.
 *
 * Each pair is BNK-5515 / TXN-992012 again, at scale: one merchant, one figure (or a card
 * charge the bank settled at a slightly different FX rate), a day or two apart, and a bank
 * narration that names neither our reference nor our particulars. So no `matchedEntryId`,
 * and both halves reach the comparison as rows one side has alone.
 *
 * One list rather than a half in data.ts and a half in bank.ts, so a pair cannot drift: the
 * entry and the line are both derived from the same row.
 */
type UnlinkedPair = {
  entryId: string
  bankId: string
  merchantId: string
  /** When we posted it. The bank's value date is `settledAfterDays` later. */
  date: string
  settledAfterDays: number
  particulars: string
  narration: string
  amount: number
  /** Set only where the bank's figure is not ours. */
  bankAmount?: number
  type: EntryDirection
}

export const UNLINKED_PAIRS: UnlinkedPair[] = [
  { entryId: 'TXN-310482', bankId: 'BNK-5541', merchantId: 'MERCH-001', date: '2026-11-24T10:05:00Z', settledAfterDays: 1, particulars: 'Client Invoice #INV-014', narration: 'NEFT CR INV014 GLOBEX', amount: 7800, type: 'CREDIT' },
  { entryId: 'TXN-310377', bankId: 'BNK-5539', merchantId: 'MERCH-002', date: '2026-11-21T08:30:00Z', settledAfterDays: 0, particulars: 'Google Workspace Annual', narration: 'GOOGLE*WORKSPACE CARD 4421', amount: 2400, type: 'DEBIT' },
  { entryId: 'TXN-310215', bankId: 'BNK-5537', merchantId: 'MERCH-003', date: '2026-11-19T12:00:00Z', settledAfterDays: 1, particulars: 'Partner Payout Batch 47', narration: 'RTGS DR BATCH 47 PAYOUT', amount: 12500, type: 'DEBIT' },
  { entryId: 'TXN-310108', bankId: 'BNK-5536', merchantId: 'MERCH-001', date: '2026-11-17T16:20:00Z', settledAfterDays: 2, particulars: 'Stripe Settlement Nov W2', narration: 'STRIPE PAYMENTS UK SETTLE', amount: 9150, type: 'CREDIT' },
  { entryId: 'TXN-309964', bankId: 'BNK-5534', merchantId: 'MERCH-002', date: '2026-11-14T07:45:00Z', settledAfterDays: 0, particulars: 'Office Lease November', narration: 'SI DR LEASE 0098 NOV', amount: 4200, type: 'DEBIT' },
  { entryId: 'TXN-309851', bankId: 'BNK-5532', merchantId: 'MERCH-003', date: '2026-11-12T11:10:00Z', settledAfterDays: 1, particulars: 'Customer Deposit #DEP-311', narration: 'IMPS CR 311 DEPOSIT', amount: 3000, type: 'CREDIT' },
  { entryId: 'TXN-309730', bankId: 'BNK-5531', merchantId: 'MERCH-001', date: '2026-11-10T14:00:00Z', settledAfterDays: 0, particulars: 'Contractor Payment, Design', narration: 'UPI DR STUDIO NORTH', amount: 1750, type: 'DEBIT' },
  { entryId: 'TXN-309522', bankId: 'BNK-5528', merchantId: 'MERCH-002', date: '2026-11-06T09:00:00Z', settledAfterDays: 2, particulars: 'Datadog Monitoring', narration: 'DATADOG INC CARD 4421', amount: 612.4, bankAmount: 618.9, type: 'DEBIT' },
  { entryId: 'TXN-309417', bankId: 'BNK-5527', merchantId: 'MERCH-003', date: '2026-11-04T15:30:00Z', settledAfterDays: 1, particulars: 'Client Invoice #INV-022', narration: 'NEFT CR INV022 INITECH', amount: 11200, type: 'CREDIT' },
  { entryId: 'TXN-309106', bankId: 'BNK-5525', merchantId: 'MERCH-001', date: '2026-10-30T06:00:00Z', settledAfterDays: 0, particulars: 'Payroll Top-up October', narration: 'NEFT DR PAYROLL OCT', amount: 6400, type: 'DEBIT' },
  { entryId: 'TXN-308973', bankId: 'BNK-5523', merchantId: 'MERCH-002', date: '2026-10-27T13:15:00Z', settledAfterDays: 1, particulars: 'Refund to Customer B', narration: 'REFUND CUST B UPI', amount: 325, type: 'DEBIT' },
  { entryId: 'TXN-308640', bankId: 'BNK-5521', merchantId: 'MERCH-003', date: '2026-10-22T10:40:00Z', settledAfterDays: 2, particulars: 'Twilio Messaging', narration: 'TWILIO SENDGRID CARD 7710', amount: 489.2, bankAmount: 497.6, type: 'DEBIT' },
  { entryId: 'TXN-308214', bankId: 'BNK-5519', merchantId: 'MERCH-001', date: '2026-10-15T17:00:00Z', settledAfterDays: 1, particulars: 'Marketplace Payout Oct', narration: 'AMAZON PAY SETTLEMENT', amount: 5600, type: 'CREDIT' },
]

const DAY_MS = 24 * 60 * 60 * 1000

/** The bank's value date for a pair: ours, moved on by the days it took to settle. */
export const settledDate = (pair: UnlinkedPair) =>
  new Date(new Date(pair.date).getTime() + pair.settledAfterDays * DAY_MS).toISOString()
