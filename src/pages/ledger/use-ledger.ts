import type { DateRange } from '@juspay/blend-design-system'
import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router'
import { BANK_LINES, pairLines, type BankLine } from './bank'
import {
  DEFAULT_CURRENCY,
  EMPTY_DRAFT,
  INITIAL_ENTRIES,
  type Currency,
  type EntryDraft,
  type EntryStatus,
  type LedgerEntry,
} from './data'
import { ALL, newEntryId } from './ledger'
import { openingRange } from './period'
import type { Spacing } from './table'

/** What a row, a toolbar or a bulk bar can do to the ledger. Stable for the page's life. */
export type LedgerActions = {
  setStatus: (id: string, status: EntryStatus) => void
  toggleReconciled: (id: string) => void
  setReconciled: (ids: string[], reconciled: boolean) => void
  openNewEntry: () => void
  /** The reversing entry: same merchant and amount, the other direction, linked back. */
  startReversal: (entry: LedgerEntry) => void
  openHold: (entry: LedgerEntry) => void
  /**
   * Manual Reconciliation: the bank line becomes the record of the entry, and the entry is
   * marked reconciled — the same flag the Reconciled Ledger's bulk action sets, so both views
   * agree that it is done.
   */
  reconcilePair: (bankLineId: string, entryId: string) => void
  /** Puts the statement's links back as they were — the undo for `reconcilePair`. */
  restoreBankLines: (lines: BankLine[]) => void
}

/**
 * The ledger's entries and everything that changes them, held once for the page.
 *
 * Held by the Ledger layout route, above both versions rather than inside either, so moving
 * between Ledger v1 and Ledger v2 keeps the entries you have recorded, held and reversed —
 * the two designs are compared on the same ledger, not each on a fresh copy of the seed.
 *
 * `actions` is built once from state setters only, which React keeps stable. That matters:
 * DataTable keeps the first `renderCell` it is given for a REACT_ELEMENT column (see the note
 * on `columns` in Configurator.tsx), so the cells hold on to whatever they first close over.
 */
export function useLedger() {
  const [entries, setEntries] = useState<LedgerEntry[]>(INITIAL_ENTRIES)
  /**
   * The statement itself never changes, but which entry each line is the record of does, once
   * someone pairs lines by hand — so the lines are state, held here beside the entries they
   * point at.
   */
  const [bankLines, setBankLines] = useState<BankLine[]>(BANK_LINES)
  /** The New Entry form's starting values while it is open; `null` when it is closed. */
  const [entryDraft, setEntryDraft] = useState<EntryDraft | null>(null)
  /** The row whose hold is being managed; `null` when the hold dialog is closed. */
  const [holdTarget, setHoldTarget] = useState<LedgerEntry | null>(null)

  const actions = useMemo<LedgerActions>(() => {
    const update = (ids: string[], patch: (entry: LedgerEntry) => Partial<LedgerEntry>) =>
      setEntries((previous) =>
        previous.map((entry) => (ids.includes(entry.id) ? { ...entry, ...patch(entry) } : entry)),
      )

    return {
      setStatus: (id, status) => update([id], () => ({ status })),
      toggleReconciled: (id) => update([id], (entry) => ({ reconciled: !entry.reconciled })),
      setReconciled: (ids, reconciled) => update(ids, () => ({ reconciled })),
      openNewEntry: () => setEntryDraft({ ...EMPTY_DRAFT }),
      startReversal: (entry) =>
        setEntryDraft({
          ...EMPTY_DRAFT,
          merchantId: entry.merchantId,
          particulars: `Reversal of ${entry.particulars}`,
          amount: entry.amount,
          type: entry.type === 'CREDIT' ? 'DEBIT' : 'CREDIT',
          entryType: 'Reversal',
          status: 'COMPLETED',
          originalEntryId: entry.id,
        }),
      openHold: setHoldTarget,
      reconcilePair: (bankLineId, entryId) => {
        setBankLines((previous) => pairLines(previous, bankLineId, entryId))
        update([entryId], () => ({ reconciled: true }))
      },
      restoreBankLines: setBankLines,
    }
  }, [])

  const recordEntry = (draft: EntryDraft & { amount: number }) => {
    setEntries((previous) => {
      const id = newEntryId(previous)
      const entry: LedgerEntry = {
        id,
        merchantId: draft.merchantId,
        currency: draft.currency,
        date: new Date().toISOString(),
        particulars: draft.particulars,
        amount: draft.amount,
        type: draft.type,
        entryType: draft.entryType,
        status: draft.status,
        holdAmount: 0,
        holdReason: '',
        reconciled: false,
        originalEntryId: draft.originalEntryId,
      }
      // A reversal marks the entry it reverses, so that row stops offering a second one.
      const updated = draft.originalEntryId
        ? previous.map((row) =>
            row.id === draft.originalEntryId ? { ...row, reversedByEntryId: id } : row,
          )
        : previous
      return [entry, ...updated]
    })
    setEntryDraft(null)
  }

  const applyHold = (id: string, hold: { amount: number; reason: string }) => {
    setEntries((previous) =>
      previous.map((row) =>
        row.id === id ? { ...row, holdAmount: hold.amount, holdReason: hold.reason } : row,
      ),
    )
    setHoldTarget(null)
  }

  const releaseHold = (id: string) => {
    setEntries((previous) =>
      previous.map((row) => (row.id === id ? { ...row, holdAmount: 0, holdReason: '' } : row)),
    )
    setHoldTarget(null)
  }

  return {
    entries,
    bankLines,
    actions,
    entryDraft,
    holdTarget,
    recordEntry,
    applyHold,
    releaseHold,
    closeEntry: () => setEntryDraft(null),
    closeHold: () => setHoldTarget(null),
  }
}

/** Which of the three ledgers Ledger v2 is showing. */
export type LedgerSource = 'BANK' | 'RECONCILED' | 'COMPARE'

/**
 * What the ledger is scoped to: which ledger, in which currency, for which merchant, over
 * which period.
 *
 * Held by the Ledger layout rather than by a page, because two pages read it: Ledger v2, and
 * Manual Reconciliation, which is a page of its own. Opening Manual Reconciliation shows the
 * same currency, merchant and period you were looking at, and Back lands on the comparison
 * you left — with anything you changed while pairing still applied.
 */
export type LedgerScope = {
  source: LedgerSource
  setSource: (source: LedgerSource) => void
  currency: Currency
  setCurrency: (currency: Currency) => void
  merchant: string
  setMerchant: (merchant: string) => void
  period: DateRange
  setPeriod: (period: DateRange) => void
}

export function useLedgerScope(): LedgerScope {
  const [source, setSource] = useState<LedgerSource>('RECONCILED')
  /**
   * Single, with no "All" — every figure on the ledger is a sum, and a sum across currencies
   * is not a number (data.ts's Currency says why).
   */
  const [currency, setCurrency] = useState<Currency>(DEFAULT_CURRENCY)
  const [merchant, setMerchant] = useState(ALL)
  /**
   * Seeded once, from the seed data rather than from the clock — see `openingRange`. The
   * initialiser runs on the first render only, so the range does not move under the user when
   * an entry is added mid-session.
   */
  const [period, setPeriod] = useState(() => openingRange(INITIAL_ENTRIES, BANK_LINES))
  return { source, setSource, currency, setCurrency, merchant, setMerchant, period, setPeriod }
}

/** What the Ledger layout hands each page through its Outlet. */
export type LedgerOutletContext = {
  entries: LedgerEntry[]
  bankLines: BankLine[]
  actions: LedgerActions
  scope: LedgerScope
  spacing: Spacing
}

/** The ledger, for a version rendered inside the Ledger layout route. */
export const useLedgerOutlet = () => useOutletContext<LedgerOutletContext>()
