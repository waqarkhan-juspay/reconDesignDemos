import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2SubType,
  ButtonV2Type,
  FOUNDATION_THEME,
  InputSizeV2,
  SnackbarV2Variant,
  TextInputV2,
  addSnackbarV2,
} from '@juspay/blend-design-system'
import { ArrowLeft, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { LEDGER_V2_PATH } from '../../layout/navigation'
import { font, PrimitiveText } from '../../primitives'
import { buildComparison, matchesComparisonQuery, needsAPerson } from './bank'
import { LedgerFilters } from './filters'
import { ManualReconcile } from './ManualReconcile'
import { PeriodFilter, withinRange } from './period'
import { merchantItemsFor, SLOT_ICON_SIZE } from './table'
import { useLedgerOutlet } from './use-ledger'

const { colors } = FOUNDATION_THEME

/**
 * Ledger › Manual Reconciliation — pairing the comparison's exceptions by hand, as a page of
 * its own.
 *
 * It used to be a mode of the Bank v/s Reconciled tab, which kept the ledger switch, the stat
 * cards and the view tabs on screen around a task that needs none of them, and made it hard
 * to tell that anything had changed. Here the page is only the task: a way back, what to
 * search and scope by, and the two lists.
 *
 * It renders inside the Ledger layout, so it pairs on the same ledger the comparison reads and
 * shares its currency, merchant and period (use-ledger.ts, LedgerScope). Search is its own:
 * what you were looking for in the table is rarely what you are looking for here.
 */
function ManualReconciliation() {
  const { entries, bankLines, actions, scope, spacing } = useLedgerOutlet()
  const { currency, setCurrency, merchant, setMerchant, period, setPeriod } = scope
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  const merchantItems = useMemo(
    () => merchantItemsFor(Array.from(new Set(entries.map((entry) => entry.merchantId))).sort()),
    [entries],
  )

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return buildComparison(entries, bankLines, merchant, currency).rows.filter(
      (row) =>
        needsAPerson(row) && withinRange(row.date, period) && matchesComparisonQuery(row, needle),
    )
  }, [entries, bankLines, merchant, currency, period, query])

  /**
   * Back to the comparison this page was opened from. History when there is some, so the
   * browser's own Back and this button agree; the comparison's path when the page was opened
   * directly, where history would leave the app.
   */
  const goBack = () => {
    scope.setSource('COMPARE')
    if (location.key === 'default') navigate(LEDGER_V2_PATH, { replace: true })
    else navigate(-1)
  }

  const reconcilePair = (bankLineId: string, entryId: string) => {
    // Taken before the change, for Undo. Restoring the whole statement rather than one line
    // is safe because pairing can also free the line that claimed the entry before.
    const previousLines = bankLines
    const wasReconciled = entries.find((entry) => entry.id === entryId)?.reconciled ?? false
    actions.reconcilePair(bankLineId, entryId)
    addSnackbarV2({
      header: `${bankLineId} reconciled with ${entryId}`,
      variant: SnackbarV2Variant.SUCCESS,
      // Twice the 4s default: long enough to read the pair and reach Undo.
      duration: 8000,
      actionButton: {
        label: 'Undo',
        onClick: () => {
          actions.restoreBankLines(previousLines)
          actions.setReconciled([entryId], wasReconciled)
        },
      },
    })
  }

  return (
    <div
      className="mx-auto flex w-full max-w-[1440px] flex-col px-6"
      style={{ paddingTop: spacing.aboveTitle, paddingBottom: spacing.belowTable }}
    >
      <div className="flex items-center gap-3">
        <ButtonV2
          buttonType={ButtonV2Type.SECONDARY}
          size={ButtonV2Size.SMALL}
          subType={ButtonV2SubType.ICON_ONLY}
          leftSlot={{ slot: <ArrowLeft size={SLOT_ICON_SIZE} /> }}
          aria-label="Back to Ledger"
          onClick={goBack}
        />
        <PrimitiveText
          as="h1"
          {...font(FOUNDATION_THEME.font.size.heading.lg)}
          color={colors.gray[900]}
          fontWeight={FOUNDATION_THEME.font.weight[600]}
        >
          Manual Reconciliation
        </PrimitiveText>
      </div>

      <div
        className="flex flex-col"
        style={{ marginTop: spacing.introToCards, gap: spacing.toolbarToSplit }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-[240px]">
            <TextInputV2
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search bank lines and entries"
              size={InputSizeV2.SM}
              leftSlot={{ slot: <Search size={SLOT_ICON_SIZE} color={colors.gray[400]} /> }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LedgerFilters
              currency={currency}
              onCurrency={setCurrency}
              merchant={merchant}
              onMerchant={setMerchant}
              merchantItems={merchantItems}
            />
            <PeriodFilter value={period} onChange={setPeriod} />
          </div>
        </div>

        <ManualReconcile
          rows={rows}
          bankLines={bankLines}
          entries={entries}
          onReconcile={reconcilePair}
        />
      </div>
    </div>
  )
}

export default ManualReconciliation
