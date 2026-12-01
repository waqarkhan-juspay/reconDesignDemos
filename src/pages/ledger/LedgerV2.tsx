import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2Type,
  ColumnType,
  DataTable,
  FOUNDATION_THEME,
  InputSizeV2,
  StatCardV2,
  StatCardV2Variant,
  TabsV2,
  TabsV2List,
  TabsV2Size,
  TabsV2Trigger,
  TabsV2Variant,
  TagV2,
  TagV2Color,
  TagV2Size,
  TagV2SubType,
  TagV2Type,
  TextInputV2,
  ThemeProvider,
  addSnackbarV2,
  SnackbarV2Variant,
  type ColumnDefinition,
} from '@juspay/blend-design-system'
import {
  ArrowLeftRight,
  BookCheck,
  CircleCheck,
  CircleDashed,
  Clock,
  Handshake,
  Landmark,
  Link,
  LockKeyhole,
  Scale,
  Search,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { PrimitiveText } from '../../primitives'
import { LEDGER_MANUAL_PATH } from '../../layout/navigation'
import { countTabsTokens } from '../../theme'
import {
  buildComparison,
  type ComparisonRow,
  type MatchState,
  matchesBankQuery,
  matchesComparisonQuery,
  needsAPerson,
  summariseBank,
} from './bank'
import { bankColumns, comparisonColumns, dateColumn } from './bank-columns'
import {
  EntryTag,
  HeaderActions,
  LedgerTitle,
  RowActions,
  StateTag,
  StatusTag,
  TagWithNote,
} from './cells'
import { ENTRY_KINDS } from './data'
import {
  ALL,
  formatCurrency,
  matchesQuery,
  summariseLedger,
  type LedgerRow,
} from './ledger'
import { LedgerFilters } from './filters'
import { PeriodFilter, withinRange } from './period'
import {
  CELL_TEXT,
  HUG,
  SLOT_ICON_SIZE,
  STAT_ICON_SIZE,
  entryOf,
  merchantItemsFor,
  usePagedRows,
  type TableRow,
} from './table'
import { useLedgerOutlet } from './use-ledger'

const { colors } = FOUNDATION_THEME

/**
 * Only a completed entry has moved money, so only a completed entry can be reconciled — an
 * in-progress debit has nothing on a statement to match yet, and a failed one never will.
 */
const isPosted = (row: LedgerRow) => row.status === 'COMPLETED'
const isUnreconciled = (row: LedgerRow) => isPosted(row) && !row.reconciled

/**
 * The three ledgers the page shows, in the order the switch lists them: what the bank says,
 * what we posted, and the two held against each other.
 *
 * RECONCILED is the default because it is the page as it stood before the switch existed —
 * adding a ledger should not change what /ledger opens on.
 */
const SOURCES = [
  { value: 'BANK', label: 'Bank Ledger' },
  { value: 'RECONCILED', label: 'Reconciled Ledger' },
  { value: 'COMPARE', label: 'Bank v/s Reconciled' },
] as const

type Source = (typeof SOURCES)[number]['value']

/**
 * The views over the table, reconciling first: the page lives under Reconciliation, and the
 * rows still to reconcile are the ones it is opened for. On Hold and In Progress are the
 * other two lists someone works down. They replace V1's status select — In Progress is the
 * status anyone filters for, and Completed is most of All.
 */
const VIEWS = [
  { label: 'All', matches: () => true },
  { label: 'Unreconciled', matches: isUnreconciled },
  { label: 'On Hold', matches: (row: LedgerRow) => row.holdAmount > 0 },
  { label: 'In Progress', matches: (row: LedgerRow) => row.status === 'IN_PROGRESS' },
] as const

/**
 * The Bank's views. A statement has no status and nothing on hold — those are things we do
 * to an entry, not things a bank records — so the only question worth filtering on is
 * whether our ledger has caught up with it.
 */
const BANK_VIEWS = [
  { label: 'All', matches: () => true },
  {
    label: 'Exceptions',
    matches: (row: { match: MatchState }) => row.match !== 'MATCHED',
  },
] as const

/**
 * Mismatch and Manual Reconciliation share one predicate, and that is not a mistake: they
 * are the same rows asked two different questions. Mismatch reads them — the comparison
 * table, both figures side by side, which is where you go to find out *what* disagrees.
 * Manual Reconciliation (its own page, ManualReconciliation.tsx) is where you go to *do*
 * something about it.
 */
const COMPARE_VIEWS = [
  { label: 'All', matches: () => true },
  { label: 'Matched', matches: (row: ComparisonRow) => row.match === 'MATCHED' },
  { label: 'Mismatch', matches: needsAPerson },
] as const

const KIND_LABEL = Object.fromEntries(ENTRY_KINDS.map(({ value, label }) => [value, label]))

const COLUMNS = [
  { field: 'id', header: 'Ref ID' },
  { field: 'date', header: 'Date' },
  { field: 'merchantId', header: 'Merchant' },
  { field: 'particulars', header: 'Particulars' },
  { field: 'entryType', header: 'Type' },
  { field: 'amount', header: 'Amount' },
  { field: 'runningBalance', header: 'Balance After' },
  { field: 'status', header: 'Status' },
  { field: 'reconciled', header: 'Recon Status' },
  { field: 'actions', header: 'Actions' },
] as const

/** A row as V2's table sees it. */
type V2Row = TableRow

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

/**
 * Version 2 — the prototype with the review's top changes applied:
 *
 * 1. The balances add up on screen. Available leads, and its help icon holds the sum that
 *    makes it; the in-progress debits that sum needs are a card of their own. Opening Balance
 *    is folded into the ledger card's help, where it is the starting point of the figure.
 *    No card carries a subtitle: a title and a figure, four across, and the row reads itself.
 * 2. Merchant scope sits in the header, above the cards it changes, not in the table toolbar
 *    under them. Scoped to one merchant, the rows stop repeating its name.
 * 3. Reconciling leads: views with counts, and rows selected in bulk to mark reconciled.
 * 4. Direction is said once — the sign on the amount, which stays ink either way. The Credit / Debit tag
 *    is gone, and the entry type is plain text, so the only tags left on a row are the
 *    exceptions: held, reversed, a reversal.
 * 5. Rows that never posted look it: their amount greyed (struck through when failed), no
 *    balance after them, nothing to reconcile.
 */
function LedgerV2() {
  const { entries, bankLines, actions, scope: ledgerScope, spacing } = useLedgerOutlet()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  // A string rather than one union: the three ledgers do not offer the same views, and the
  // switch resets this to 'All' — which every one of them has — whenever the ledger changes.
  const [view, setView] = useState<string>('All')
  // Held by the Ledger layout, so Manual Reconciliation opens on the same scope and Back
  // returns to it (use-ledger.ts, LedgerScope).
  const {
    source,
    setSource,
    currency,
    setCurrency,
    merchant: merchantFilter,
    setMerchant: setMerchantFilter,
    period,
    setPeriod,
  } = ledgerScope

  const merchantItems = useMemo(
    () => merchantItemsFor(Array.from(new Set(entries.map((entry) => entry.merchantId))).sort()),
    [entries],
  )

  const summary = useMemo(
    () => summariseLedger(entries, merchantFilter, currency),
    [entries, merchantFilter, currency],
  )

  /**
   * The other two ledgers, scoped by the same merchant select. Both are derived from the live
   * `entries`, so an entry recorded or reversed here moves the bank's match state and the
   * comparison's delta in the same breath — three views of one ledger, never three copies.
   */
  const bank = useMemo(
    () => summariseBank(bankLines, entries, merchantFilter, currency),
    [bankLines, entries, merchantFilter, currency],
  )
  const comparison = useMemo(
    () => buildComparison(entries, bankLines, merchantFilter, currency),
    [entries, bankLines, merchantFilter, currency],
  )

  /**
   * Merchant, period and search narrow everything, the views included — so their counts
   * agree with the rows under them.
   *
   * The period lands here rather than inside the summarisers on purpose. A row's "Balance
   * After" and the cards' closing balance are cumulative from the account's opening balance,
   * so recomputing them over a window would report the window's own arithmetic as the
   * account's — "Closing Balance" for September, with August's money missing. Narrowing
   * afterwards leaves every figure true and simply shows fewer rows, which is also how the
   * search box behaves.
   */
  const searchedRows = useMemo<V2Row[]>(() => {
    const needle = query.trim().toLowerCase()
    return summary.rows.filter((row) => withinRange(row.date, period) && matchesQuery(row, needle))
  }, [summary.rows, query, period])

  /** The same narrowing, for the bank's own lines and for the pairs. */
  const searchedBankRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return bank.rows.filter(
      (row) => withinRange(row.date, period) && matchesBankQuery(row, needle),
    )
  }, [bank.rows, query, period])

  const searchedComparisonRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return comparison.rows.filter(
      (row) => withinRange(row.date, period) && matchesComparisonQuery(row, needle),
    )
  }, [comparison.rows, query, period])

  /**
   * The current ledger's views, their counts and the rows the table will show.
   *
   * Built in one place because the three ledgers do not share a row type: `select` is generic
   * so each branch unifies on its own, and only the result — labels, counts, rows — is widened
   * for the table. Doing it the other way round, with one union of three row types, puts a
   * cast in every cell instead of one here.
   */
  const { viewLabels, counts, matchingRows } = useMemo(() => {
    const select = <T,>(
      list: readonly { label: string; matches: (row: T) => boolean }[],
      rows: T[],
    ) => {
      const active = list.find(({ label }) => label === view) ?? list[0]
      return {
        viewLabels: list.map(({ label }) => label),
        counts: Object.fromEntries(
          list.map(({ label, matches }) => [label, rows.filter(matches).length]),
        ) as Record<string, number>,
        matchingRows: rows.filter(active.matches) as unknown as TableRow[],
      }
    }
    if (source === 'BANK') return select(BANK_VIEWS, searchedBankRows)
    if (source === 'COMPARE') return select(COMPARE_VIEWS, searchedComparisonRows)
    return select(VIEWS, searchedRows)
  }, [source, view, searchedRows, searchedBankRows, searchedComparisonRows])

  const { data, toFirstPage, tableProps } = usePagedRows(matchingRows)

  /**
   * Reconciling in bulk belongs to the reconciled ledger: a bank line is not ours to mark,
   * and a comparison row may be a pair, a bank line alone or an entry alone — three different
   * things for one checkbox to mean.
   */
  const canReconcileInBulk = source === 'RECONCILED'

  /**
   * DataTable holds its row selection itself and has no prop to clear it. So the table is
   * keyed on what it is showing: a new view, merchant or search is a fresh table with nothing
   * selected — a selection you can no longer see should not be acted on — and `cleared`
   * bumps the key after a bulk action has used the selection up.
   *
   * `currency` is in the key for both of those reasons at once. A selection carried across a
   * currency switch would let a bulk action reach rows from a ledger that is no longer on
   * screen. And DataTable takes its columns at mount rather than from the prop on every
   * render, so without a remount the cells keep the symbol they were first built with —
   * euro figures under a dollar sign, which is the one error money must never make.
   */
  const [cleared, setCleared] = useState(0)
  const tableKey = `${source}|${view}|${merchantFilter}|${query}|${currency}|${cleared}`
  const [selection, setSelection] = useState({ key: tableKey, ids: [] as string[] })
  const selectedIds = selection.key === tableKey ? selection.ids : []

  const reconcileSelected = (reconciled: boolean) => {
    actions.setReconciled(selectedIds, reconciled)
    addSnackbarV2({
      header: `${plural(selectedIds.length, 'entry', 'entries')} marked ${
        reconciled ? 'reconciled' : 'unreconciled'
      }`,
      variant: SnackbarV2Variant.SUCCESS,
    })
    setCleared((count) => count + 1)
  }

  const reconciledColumns = useMemo<ColumnDefinition<Record<string, unknown>>[]>(
    () =>
      COLUMNS.map(({ field, header }) => {
        const base = { field, header, ...HUG, isSortable: false as const }

        // One fact per column, one line per row. The ones that are only their value are
        // TEXT columns DataTable draws itself; Date and Type are drawn here (see below).
        if (field === 'id' || field === 'merchantId') return { ...base, type: ColumnType.TEXT }
        if (field === 'particulars') return { ...base, type: ColumnType.TEXT, width: '100%' }
        if (field === 'date') return { ...dateColumn, isSortable: false as const }

        if (field === 'entryType') {
          return {
            ...base,
            type: ColumnType.REACT_ELEMENT,
            renderCell: (_value, raw) => {
              const row = entryOf(raw)
              return (
                // The entry type as plain text, so the only tags on the line are the
                // exceptions — and they stand out because they are the only colour.
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <PrimitiveText {...CELL_TEXT} color={colors.gray[700]}>
                    {KIND_LABEL[row.entryType] ?? row.entryType}
                  </PrimitiveText>
                  {row.holdAmount > 0 && (
                    <TagWithNote note={row.holdReason || 'On hold'}>
                      <EntryTag
                        text={`Held ${formatCurrency(row.holdAmount, currency)}`}
                        color={TagV2Color.PURPLE}
                        Icon={LockKeyhole}
                      />
                    </TagWithNote>
                  )}
                  {row.reversedByEntryId && (
                    <TagWithNote note={`Reversed by ${row.reversedByEntryId}`}>
                      <EntryTag text="Reversed" color={TagV2Color.NEUTRAL} Icon={ArrowLeftRight} />
                    </TagWithNote>
                  )}
                  {row.originalEntryId && (
                    <EntryTag
                      text={`Links to ${row.originalEntryId}`}
                      color={TagV2Color.PRIMARY}
                      Icon={Link}
                    />
                  )}
                </div>
              )
            },
          }
        }

        if (field === 'amount') {
          return {
            ...base,
            type: ColumnType.REACT_ELEMENT,
            renderCell: (_value, raw) => {
              const row = entryOf(raw)
              const isCredit = row.type === 'CREDIT'
              const posted = isPosted(row)
              return (
                // Posted: ink, credit or debit — the sign says which. Not posted: grey, because the money has
                // not moved — and struck through once it has failed, because it never will.
                <div
                  className={`flex justify-end whitespace-nowrap ${
                    row.status === 'FAILED' ? 'line-through' : ''
                  }`}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  <PrimitiveText
                    {...CELL_TEXT}
                    // The table's body-cell token — 500, gray-700 — like every other cell.
                    color={posted ? colors.gray[700] : colors.gray[500]}
                  >
                    {`${isCredit ? '+' : '-'}${formatCurrency(row.amount, currency)}`}
                  </PrimitiveText>
                </div>
              )
            },
          }
        }

        if (field === 'runningBalance') {
          return {
            ...base,
            type: ColumnType.REACT_ELEMENT,
            renderCell: (_value, raw) => {
              const row = entryOf(raw)
              return (
                <div
                  className="flex justify-end whitespace-nowrap"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {isPosted(row) ? (
                    <PrimitiveText
                      {...CELL_TEXT}
                      color={colors.gray[700]}
                    >
                      {formatCurrency(row.runningBalance, currency)}
                    </PrimitiveText>
                  ) : (
                    // A dash, not a repeat of the row below's balance: that figure would
                    // read as this entry having landed on it.
                    <>
                      <span aria-hidden>
                        <PrimitiveText {...CELL_TEXT} color={colors.gray[400]}>
                          —
                        </PrimitiveText>
                      </span>
                      <span className="sr-only">Not posted</span>
                    </>
                  )}
                </div>
              )
            },
          }
        }

        if (field === 'status') {
          return {
            ...base,
            type: ColumnType.REACT_ELEMENT,
            renderCell: (_value, raw) => <StatusTag status={entryOf(raw).status} />,
          }
        }

        if (field === 'reconciled') {
          return {
            ...base,
            type: ColumnType.REACT_ELEMENT,
            renderCell: (_value, raw) => {
              const row = entryOf(raw)
              if (!isPosted(row)) {
                return (
                  <>
                    <span aria-hidden>
                      <PrimitiveText {...CELL_TEXT} color={colors.gray[400]}>
                        —
                      </PrimitiveText>
                    </span>
                    <span className="sr-only">Nothing to reconcile</span>
                  </>
                )
              }
              // A state, not a control: rows are reconciled by selecting them. Reconciled is
              // green and still-to-do is amber — the same tag the Status column beside it uses.
              return (
                <div className="flex whitespace-nowrap">
                  <StateTag
                    text={row.reconciled ? 'Reconciled' : 'Unreconciled'}
                    color={row.reconciled ? TagV2Color.SUCCESS : TagV2Color.WARNING}
                  />
                </div>
              )
            },
          }
        }

        return {
          ...base,
          type: ColumnType.REACT_ELEMENT,
          renderCell: (_value, raw) => <RowActions row={entryOf(raw)} actions={actions} />,
        }
      }),
    // `currency` as well as `actions`: these cells print money, so the array has to be
    // rebuilt when the page's currency changes or the table keeps rendering the old symbol.
    [actions, currency],
  )

  /**
   * The Bank's and the comparison's columns take the currency; neither cell needs `actions`.
   *
   * Scoped to one merchant, the Merchant column is dropped rather than drawn with the same
   * value repeated down it. Dropping the column is what replaced hiding a tag inside the
   * date cell: one decision in one place, for all three ledgers.
   */
  const columns = useMemo(() => {
    const all =
      source === 'BANK'
        ? bankColumns(currency)
        : source === 'COMPARE'
          ? comparisonColumns(currency)
          : reconciledColumns
    return merchantFilter === ALL ? all : all.filter((column) => column.field !== 'merchantId')
  }, [source, reconciledColumns, merchantFilter, currency])

  const scope = merchantFilter === ALL ? null : merchantFilter

  /**
   * Read left to right, the cards are the sum: Available = Ledger − On Hold − Pending. The
   * first card's help icon spells it out, so nobody has to find the in-progress debit to make
   * the numbers agree.
   */
  const reconciledCards = [
    {
      title: 'Available Balance',
      icon: <Wallet size={STAT_ICON_SIZE} color={colors.green[600]} />,
      value: formatCurrency(summary.availableBalance, currency),
      helpIconText: `Ledger balance ${formatCurrency(summary.ledgerBalance, currency)}, less ${formatCurrency(
        summary.totalHeld,
        currency,
      )} on hold and ${formatCurrency(summary.pendingDebits, currency)} in pending debits.`,
    },
    {
      title: 'Ledger Balance',
      icon: <BookCheck size={STAT_ICON_SIZE} color={colors.primary[600]} />,
      value: formatCurrency(summary.ledgerBalance, currency),
      helpIconText: scope
        ? `Net of ${scope}'s completed entries.`
        : `Completed entries applied to a ${formatCurrency(summary.openingBalance, currency)} opening balance.`,
    },
    {
      title: 'On Hold',
      icon: <LockKeyhole size={STAT_ICON_SIZE} color={colors.purple[600]} />,
      value: formatCurrency(summary.totalHeld, currency),
    },
    {
      title: 'Pending Debits',
      icon: <Clock size={STAT_ICON_SIZE} color={colors.orange[600]} />,
      value: formatCurrency(summary.pendingDebits, currency),
    },
  ]

  const bankCards = [
    {
      title: 'Bank Closing Balance',
      icon: <Landmark size={STAT_ICON_SIZE} color={colors.primary[600]} />,
      value: formatCurrency(bank.closingBalance, currency),
      helpIconText: scope
        ? `Net of ${scope}'s cleared lines.`
        : `Every statement line applied to a ${formatCurrency(bank.openingBalance, currency)} opening balance.`,
    },
    {
      title: 'Credits',
      icon: <CircleCheck size={STAT_ICON_SIZE} color={colors.green[600]} />,
      value: formatCurrency(bank.credits, currency),
    },
    {
      title: 'Debits',
      icon: <Clock size={STAT_ICON_SIZE} color={colors.gray[600]} />,
      value: formatCurrency(bank.debits, currency),
    },
    {
      title: 'Unmatched Lines',
      icon: <CircleDashed size={STAT_ICON_SIZE} color={colors.orange[600]} />,
      value: String(bank.unmatchedCount),
    },
  ]

  const comparisonCards = [
    {
      title: 'Difference',
      icon: <Scale size={STAT_ICON_SIZE} color={colors.orange[600]} />,
      value: formatCurrency(comparison.difference, currency),
      helpIconText: 'Bank closing less ledger closing.',
    },
    {
      title: 'Bank Closing',
      icon: <Landmark size={STAT_ICON_SIZE} color={colors.primary[600]} />,
      value: formatCurrency(comparison.bankClosing, currency),
    },
    {
      title: 'Ledger Closing',
      icon: <BookCheck size={STAT_ICON_SIZE} color={colors.primary[600]} />,
      value: formatCurrency(comparison.ledgerClosing, currency),
    },
    {
      title: 'Rows to Explain',
      icon: <TriangleAlert size={STAT_ICON_SIZE} color={colors.orange[600]} />,
      value: String(comparison.unmatchedCount),
    },
  ]

  const statCards =
    source === 'BANK' ? bankCards : source === 'COMPARE' ? comparisonCards : reconciledCards

  return (
    <div
      className="mx-auto flex w-full max-w-[1440px] flex-col px-6"
      style={{ paddingTop: spacing.aboveTitle, paddingBottom: spacing.belowTable }}
    >
      <LedgerTitle />

      {/*
        The ledger switch. UNDERLINE rather than the BOXED strip in the toolbar below,
        because the two are not the same kind of control and should not look it: this one
        changes which ledger you are reading — the cards, the columns and the views all
        follow it — while the boxed tabs filter whatever it chose. A second boxed strip 24px
        above the first would read as one row of tabs that had wrapped.

        Switching resets the view to 'All', which is the one view all three ledgers share;
        keeping 'On Hold' selected on a bank statement would show an empty table and no
        reason for it.
      */}
      <div
        className="flex flex-wrap items-center justify-between gap-4"
        style={{ marginTop: spacing.introToCards }}
      >
        <div className="w-fit max-w-full overflow-x-auto">
          <TabsV2
            variant={TabsV2Variant.UNDERLINE}
            size={TabsV2Size.LG}
            value={source}
            onValueChange={(next) => {
              setSource(next as Source)
              setView('All')
              toFirstPage()
            }}
          >
            <TabsV2List>
              {SOURCES.map(({ value, label }) => (
                <TabsV2Trigger key={value} value={value}>
                  {label}
                </TabsV2Trigger>
              ))}
            </TabsV2List>
          </TabsV2>
        </div>

        {/*
          The page's actions, at the far end of the switch's own row rather than up beside
          the title. They belong to whichever ledger the switch chose — which buttons show
          depends on the tab — so sitting on that line says so. It also keeps the title line
          to the title. Filter is not here: it narrows rows, so it sits with search and the
          period in the toolbar over the table.

          items-center on the row, which is not the obvious choice but is the right one.
          The tab strip is taller than it looks — 8px of list padding above, then a 39px
          trigger whose own 12px bottom padding is the gutter the active underline sits in —
          so aligning the two boxes by their tops throws the buttons 8px above the labels.
          Centring both in the 48px row lands them within half a pixel of the labels instead.
        */}
        <div className="flex flex-wrap items-center gap-3">
          {source === 'COMPARE' && (
            <ButtonV2
              buttonType={ButtonV2Type.SECONDARY}
              size={ButtonV2Size.SMALL}
              text="Manual Reconciliation"
              leftSlot={{ slot: <Handshake size={14} /> }}
              // A page of its own (ManualReconciliation.tsx): the switch, the cards and the
              // views have nothing to do with pairing, so it leaves them behind.
              onClick={() => navigate(LEDGER_MANUAL_PATH)}
            />
          )}
          <HeaderActions
            rows={matchingRows as unknown as LedgerRow[]}
            onNewEntry={actions.openNewEntry}
            showExports={source === 'RECONCILED'}
          />
        </div>
      </div>

      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        style={{ marginTop: spacing.introToCards }}
      >
        {statCards.map((card) => (
          <StatCardV2
            key={card.title}
            variant={StatCardV2Variant.NUMBER}
            title={card.title}
            titleIcon={card.icon}
            value={card.value}
            helpIconText={'helpIconText' in card ? card.helpIconText : undefined}
            maxWidth="none"
          />
        ))}
      </div>

      <div
        className="flex flex-col"
        style={{
          marginTop: spacing.cardsToToolbar,
          gap: spacing.toolbarToTable,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Hugs its tabs, as on Alerts; scrolls inside itself rather than pushing the page
              sideways on a phone. */}
          <div className="w-fit max-w-full shrink-0 overflow-x-auto">
            <ThemeProvider componentTokens={countTabsTokens}>
              <TabsV2
                variant={TabsV2Variant.BOXED}
                size={TabsV2Size.LG}
                value={view}
                onValueChange={(next) => {
                  setView(next)
                  toFirstPage()
                }}
              >
                <TabsV2List>
                  {viewLabels.map((label) => (
                    <TabsV2Trigger
                      key={label}
                      value={label}
                      rightSlot={
                        <TagV2
                          text={String(counts[label])}
                          aria-label={plural(counts[label], 'entry', 'entries')}
                          color={TagV2Color.NEUTRAL}
                          type={TagV2Type.SUBTLE}
                          subType={TagV2SubType.SQUARICAL}
                          size={TagV2Size.XS}
                        />
                      }
                    >
                      {label}
                    </TabsV2Trigger>
                  ))}
                </TabsV2List>
              </TabsV2>
            </ThemeProvider>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <div className="w-full sm:w-[240px]">
              <TextInputV2
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  toFirstPage()
                }}
                placeholder="Search"
                aria-label="Search entries"
                size={InputSizeV2.SM}
                leftSlot={{ slot: <Search size={SLOT_ICON_SIZE} color={colors.gray[400]} /> }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LedgerFilters
                currency={currency}
                onCurrency={(next) => {
                  setCurrency(next)
                  toFirstPage()
                }}
                merchant={merchantFilter}
                onMerchant={(next) => {
                  setMerchantFilter(next)
                  toFirstPage()
                }}
                merchantItems={merchantItems}
              />
              <PeriodFilter
                value={period}
                onChange={(next) => {
                  setPeriod(next)
                  toFirstPage()
                }}
              />
            </div>
          </div>
        </div>

        {/* `ledger-table-v2` is the hook for the money and status columns' titles (index.css). */}
        <div className="ledger-table-v2">
          <DataTable
            key={tableKey}
            data={data}
            columns={columns}
            idField="id"
            showHeader={false}
            enableColumnManager={false}
            enableRowSelection={canReconcileInBulk}
            rowSelectionConfig={
              canReconcileInBulk
                ? {
                    isDisabled: (row) => !isPosted(entryOf(row)),
                    disabledText: () => 'Only completed entries can be reconciled',
                  }
                : undefined
            }
            onRowSelectionChange={(ids) => setSelection({ key: tableKey, ids })}
            bulkActions={
              canReconcileInBulk
                ? {
                    // Off: the selection is for reconciling, and the page's own exports
                    // already write what the table shows.
                    showExport: false,
                    customActions: (
                      <>
                        <ButtonV2
                          buttonType={ButtonV2Type.SECONDARY}
                          size={ButtonV2Size.SMALL}
                          text="Mark unreconciled"
                          onClick={() => reconcileSelected(false)}
                        />
                        <ButtonV2
                          buttonType={ButtonV2Type.PRIMARY}
                          size={ButtonV2Size.SMALL}
                          text="Mark reconciled"
                          onClick={() => reconcileSelected(true)}
                        />
                      </>
                    ),
                  }
                : undefined
            }
            {...tableProps}
          />
        </div>
      </div>
    </div>
  )
}

export default LedgerV2
