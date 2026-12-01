import {
  ColumnType,
  FOUNDATION_THEME,
  TagV2Color,
  type ColumnDefinition,
} from '@juspay/blend-design-system'
import { PrimitiveText } from '../../primitives'
import { StateTag } from './cells'
import { MATCH_LABEL, type BankRow, type ComparisonRow, type MatchState } from './bank'
import { formatCurrency, formatDate } from './ledger'
import type { Currency } from './data'
import { CELL_TEXT, HUG } from './table'

const { colors } = FOUNDATION_THEME

/**
 * The columns for the two new ledgers. V2's own columns are left exactly where they are —
 * this file only adds what the Bank and the comparison need, and leans on the same CELL_TEXT
 * / HUG the reconciled table uses so all three read as one page.
 */

/** Rows as DataTable types its data. */
type Row = Record<string, unknown>
const bankRow = (row: Row) => row as unknown as BankRow
const comparisonRow = (row: Row) => row as unknown as ComparisonRow

const base = (field: string, header: string) =>
  ({ field, header, ...HUG, isSortable: false as const, type: ColumnType.REACT_ELEMENT }) as const

/**
 * The one column that takes the slack. The table is `table-layout: auto` at `width: 100%`,
 * so without this the browser shares the leftover width out across every column and the
 * short ones — Merchant, the money, Match — drift apart from their own headers. Asking for
 * 100% here makes Narration absorb all of it instead, and the rest settle onto their
 * content. Every other cell is `whitespace-nowrap`, which is what lets them.
 */
const FILL = { ...HUG, width: '100%' } as const

/** A figure this row does not have. A dash, never a zero — zero is a number someone posted. */
function Dash({ reason }: { reason: string }) {
  return (
    <>
      <span aria-hidden>
        <PrimitiveText {...CELL_TEXT} color={colors.gray[400]}>
          —
        </PrimitiveText>
      </span>
      <span className="sr-only">{reason}</span>
    </>
  )
}

/** A signed figure, at the table's body-cell token — 500, gray-700 — like every other cell. */
function Money({ amount, currency }: { amount: number; currency: Currency }) {
  const isCredit = amount >= 0
  return (
    <PrimitiveText
      {...CELL_TEXT}
      color={colors.gray[700]}
    >
      {`${isCredit ? '+' : '-'}${formatCurrency(Math.abs(amount), currency)}`}
    </PrimitiveText>
  )
}

/**
 * A column that is only its value: TEXT, so DataTable draws it — plain text, truncated with a
 * tooltip if it runs long, and Blend's own "-" when the row has none. Every fact gets its own
 * column, one line per row, rather than two facts stacked in one cell.
 */
export const textColumn = (field: string, header: string) =>
  ({ ...base(field, header), type: ColumnType.TEXT }) as const

const merchantColumn = textColumn('merchantId', 'Merchant')

/**
 * The date, in its own column. Still drawn here rather than as a DATE column: DataTable's
 * date formatter has no unpadded day, so it can print "06 Oct, 2026" but not "6 Oct, 2026".
 */
export const dateColumn = {
  ...base('date', 'Date'),
  renderCell: (value: unknown) => (
    <div className="whitespace-nowrap">
      <PrimitiveText {...CELL_TEXT} color={colors.gray[700]}>
        {formatDate(String(value))}
      </PrimitiveText>
    </div>
  ),
} as const

const RIGHT = 'flex justify-end whitespace-nowrap'
const NUMERIC = { fontVariantNumeric: 'tabular-nums' } as const

/**
 * Matched in green, everything else in orange: the two ledgers agree, or they do not. Same
 * tag on the Bank Ledger and on Bank v/s Reconciled, so the answer reads the same on both.
 */
function MatchCell({ match, manual = false }: { match: MatchState; manual?: boolean }) {
  return (
    <div className="flex whitespace-nowrap">
      <StateTag
        text={manual ? 'Matched manually' : MATCH_LABEL[match]}
        color={match === 'MATCHED' ? TagV2Color.SUCCESS : TagV2Color.WARNING}
      />
    </div>
  )
}

/**
 * The Bank Ledger — the statement, in the bank's own words.
 *
 * No status column: a statement only ever records what has already happened, so every line
 * has cleared. No actions either — nothing on this page can change what the bank says.
 *
 * A function of the active currency rather than a constant, because the cells print money
 * and money without its currency is a number with a wrong symbol in front of it. The caller
 * memoises on the currency, so the array is still built once per currency, not per render.
 */
export const bankColumns = (currency: Currency): ColumnDefinition<Row>[] => [
  textColumn('id', 'Bank Ref'),
  dateColumn,
  merchantColumn,
  { ...textColumn('narration', 'Narration'), ...FILL },
  // Where our entry is, when there is one. The bank's wording is rarely ours, so the
  // reference is the only reliable way across. A line with no entry shows Blend's "-".
  textColumn('matchedEntryId', 'Ledger Ref'),
  {
    ...base('amount', 'Amount'),
    renderCell: (_value: unknown, raw: Row) => {
      const row = bankRow(raw)
      return (
        <div className={RIGHT} style={NUMERIC}>
          <Money amount={row.type === 'CREDIT' ? row.amount : -row.amount} currency={currency} />
        </div>
      )
    },
  },
  {
    ...base('runningBalance', 'Bank Balance'),
    renderCell: (_value: unknown, raw: Row) => (
      <div className={RIGHT} style={NUMERIC}>
        <PrimitiveText
          {...CELL_TEXT}
          color={colors.gray[700]}
        >
          {formatCurrency(bankRow(raw).runningBalance, currency)}
        </PrimitiveText>
      </div>
    ),
  },
  {
    ...base('match', 'Match'),
    renderCell: (_value: unknown, raw: Row) => {
      const row = bankRow(raw)
      return <MatchCell match={row.match} manual={row.manual} />
    },
  },
]

/**
 * Bank v/s Reconciled — one row per pair, plus a row for whatever only one side has.
 *
 * Two amount columns and a delta, which is what this view costs and why it is not simply the
 * other two overlaid: the question here is not what a line is, but whether the two records of
 * it agree.
 */
export const comparisonColumns = (currency: Currency): ColumnDefinition<Row>[] => [
  textColumn('bankRef', 'Bank Ref'),
  textColumn('ledgerRef', 'Ledger Ref'),
  dateColumn,
  merchantColumn,
  { ...textColumn('particulars', 'Particulars'), ...FILL },
  {
    ...base('bankAmount', 'Bank Amount'),
    renderCell: (_value: unknown, raw: Row) => {
      const row = comparisonRow(raw)
      return (
        <div className={RIGHT} style={NUMERIC}>
          {row.bankAmount === null ? (
            <Dash reason="Not on the statement" />
          ) : (
            <Money amount={row.bankAmount} currency={currency} />
          )}
        </div>
      )
    },
  },
  {
    ...base('ledgerAmount', 'Ledger Amount'),
    renderCell: (_value: unknown, raw: Row) => {
      const row = comparisonRow(raw)
      return (
        <div className={RIGHT} style={NUMERIC}>
          {row.ledgerAmount === null ? (
            <Dash reason="Nothing posted" />
          ) : (
            <Money amount={row.ledgerAmount} currency={currency} />
          )}
        </div>
      )
    },
  },
  {
    ...base('delta', 'Delta'),
    renderCell: (_value: unknown, raw: Row) => {
      const row = comparisonRow(raw)
      return (
        <div className={RIGHT} style={NUMERIC}>
          {row.delta === 0 ? (
            <Dash reason="No difference" />
          ) : (
            <PrimitiveText
              {...CELL_TEXT}
              color={colors.orange[700]}
            >
              {`${row.delta > 0 ? '+' : '-'}${formatCurrency(Math.abs(row.delta), currency)}`}
            </PrimitiveText>
          )}
        </div>
      )
    },
  },
  {
    ...base('match', 'Match'),
    renderCell: (_value: unknown, raw: Row) => {
      const row = comparisonRow(raw)
      return <MatchCell match={row.match} manual={row.manual} />
    },
  },
]
