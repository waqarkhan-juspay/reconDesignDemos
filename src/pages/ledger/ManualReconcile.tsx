import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2Type,
  CardV2,
  CardV2Padding,
  CardV2Variant,
  FOUNDATION_THEME,
  TagV2,
  TagV2Color,
  TagV2Size,
  TagV2SubType,
  TagV2Type,
  ThemeProvider,
} from '@juspay/blend-design-system'
import { BookCheck, Check, Landmark, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { PrimitiveText } from '../../primitives'
import { pickSlotTagTokens } from '../../theme'
import { signedAmount, type BankLine, type ComparisonRow } from './bank'
import { EntryTag } from './cells'
import type { Currency, LedgerEntry } from './data'
import { formatCurrency, formatDate } from './ledger'
import { CELL_META, CELL_TEXT, SLOT_ICON_SIZE } from './table'

const { colors } = FOUNDATION_THEME

/** A figure with its direction: money in is +, money out is −. */
const signedMoney = (amount: number, currency: Currency) =>
  `${amount >= 0 ? '+' : '−'}${formatCurrency(Math.abs(amount), currency)}`

/**
 * How tall a pane grows before its list scrolls: about eight rows. Enough to compare a run
 * of candidates, and short enough that the pair bar above stays on screen while you scroll —
 * at month-end each side has dozens of rows, and the page should not grow with them.
 */
const PANE_MAX_HEIGHT = '540px'

/**
 * One side of a pair, as either list draws it. The bank line and the ledger entry carry
 * different words, but the question a person asks of both is the same: whose is it, when,
 * and how much.
 */
type Candidate = {
  id: string
  merchantId: string
  /** Carried from the side it came from, so a figure is never printed without its symbol. */
  currency: Currency
  date: string
  text: string
  /** Signed. */
  amount: number
  /** Set when the row is shown but cannot be paired, and why. */
  disabledReason?: string
}

/**
 * Manual Reconciliation — the comparison's exceptions, split back into the two ledgers they
 * came from: the statement on the left, our ledger on the right.
 *
 * A row in the comparison is already a decision about what goes with what. Here nothing is
 * decided: a person picks one bank line and the entry it is the record of, and marks the
 * pair reconciled. One of each, because a bank line is the record of one entry.
 *
 * Both lists are the comparison's own unmatched rows, so the merchant, period and search the
 * toolbar sets narrow them exactly as they narrow the table on every other tab.
 */
export function ManualReconcile({
  rows,
  bankLines,
  entries,
  onReconcile,
}: {
  /** The comparison rows still needing a person, already narrowed by the toolbar. */
  rows: ComparisonRow[]
  bankLines: BankLine[]
  entries: LedgerEntry[]
  onReconcile: (bankLineId: string, entryId: string) => void
}) {
  const { bankSide, ledgerSide } = useMemo(() => {
    const lineById = new Map(bankLines.map((line) => [line.id, line]))
    const entryById = new Map(entries.map((entry) => [entry.id, entry]))

    const bank: Candidate[] = rows.flatMap((row) => {
      const line = row.bankRef ? lineById.get(row.bankRef) : undefined
      if (!line) return []
      return [
        {
          id: line.id,
          merchantId: line.merchantId,
          currency: line.currency,
          date: line.date,
          text: line.narration,
          amount: signedAmount(line),
        },
      ]
    })

    const ledger: Candidate[] = rows.flatMap((row) => {
      const entry = row.ledgerRef ? entryById.get(row.ledgerRef) : undefined
      if (!entry) return []
      // Only a completed entry has moved money, so only a completed entry has a line on a
      // statement to be paired with — the Reconciled Ledger's rule, for the same reason.
      const disabledReason =
        entry.status === 'IN_PROGRESS'
          ? 'In progress'
          : entry.status === 'FAILED'
            ? 'Failed'
            : undefined
      return [
        {
          id: entry.id,
          merchantId: entry.merchantId,
          currency: entry.currency,
          date: entry.date,
          text: entry.particulars,
          amount: signedAmount(entry),
          disabledReason,
        },
      ]
    })

    return { bankSide: bank, ledgerSide: ledger }
  }, [rows, bankLines, entries])

  const [bankId, setBankId] = useState<string | null>(null)
  const [entryId, setEntryId] = useState<string | null>(null)
  // A pick the toolbar has since filtered out is no pick: nothing you cannot see is acted on.
  const bank = bankSide.find((candidate) => candidate.id === bankId)
  const entry = ledgerSide.find(
    (candidate) => candidate.id === entryId && !candidate.disabledReason,
  )

  const verdict = judge(bank, entry)

  // Once one side is picked, the rows on the other side that could be its pair — same
  // merchant, same figure — go to the top of their list. With twenty rows a side, the
  // likely pair is otherwise somewhere below the fold.
  const bankRows = likelyFirst(bankSide, entry)
  const ledgerRows = likelyFirst(ledgerSide, bank)

  const reconcile = () => {
    if (!bank || !entry || verdict.blocked) return
    onReconcile(bank.id, entry.id)
    setBankId(null)
    setEntryId(null)
  }

  return (
    <div className="flex flex-col gap-4">
      <PairBar
        bank={bank}
        entry={entry}
        verdict={verdict}
        onClear={() => {
          setBankId(null)
          setEntryId(null)
        }}
        onReconcile={reconcile}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Pane
          title="Bank Ledger"
          Icon={Landmark}
          count={bankSide.length}
          scrollKey={entry?.id}
        >
          {bankRows.map((candidate) => (
            <Option
              key={candidate.id}
              candidate={candidate}
              selected={candidate.id === bank?.id}
              sameAmount={isSameAmount(candidate, entry)}
              onToggle={() => setBankId(candidate.id === bank?.id ? null : candidate.id)}
            />
          ))}
        </Pane>

        <Pane
          title="Reconciled Ledger"
          Icon={BookCheck}
          count={ledgerSide.length}
          scrollKey={bank?.id}
        >
          {ledgerRows.map((candidate) => (
            <Option
              key={candidate.id}
              candidate={candidate}
              selected={candidate.id === entry?.id}
              sameAmount={isSameAmount(candidate, bank)}
              onToggle={() => setEntryId(candidate.id === entry?.id ? null : candidate.id)}
            />
          ))}
        </Pane>
      </div>
    </div>
  )
}

/** Whether `candidate` has the other side's pick's merchant and figure — a likely pair. */
const isSameAmount = (candidate: Candidate, other?: Candidate) =>
  !candidate.disabledReason &&
  other !== undefined &&
  other.merchantId === candidate.merchantId &&
  Math.round((other.amount - candidate.amount) * 100) === 0

/** The list with its likely pairs for `other` first, and otherwise in the order it came. */
const likelyFirst = (list: Candidate[], other?: Candidate) =>
  other
    ? [...list].sort(
        (a, b) => Number(isSameAmount(b, other)) - Number(isSameAmount(a, other)),
      )
    : list

/** `message` is empty while the picks are still being made: the empty slots say that. */
type Verdict = { message: string; tone: 'warn' | 'bad'; blocked: boolean }

/**
 * Whether the two picks can be a pair, and what reconciling them would mean.
 *
 * Two things stop a pair outright: two merchants' money, and money in against money out —
 * neither is a difference anyone could accept, only a wrong pick. A difference in figure is
 * allowed, because that is what a person is here to decide (card FX, a bank charge netted
 * off), and the bar says so before they press the button rather than after.
 */
function judge(bank?: Candidate, entry?: Candidate): Verdict {
  if (!bank || !entry) return { message: '', tone: 'warn', blocked: true }
  if (bank.merchantId !== entry.merchantId) {
    return { message: 'Different merchants', tone: 'bad', blocked: true }
  }
  if (Math.sign(bank.amount) !== Math.sign(entry.amount)) {
    return { message: 'Money in against money out', tone: 'bad', blocked: true }
  }
  const delta = Math.round((bank.amount - entry.amount) * 100) / 100
  if (delta === 0) return { message: '', tone: 'warn', blocked: false }
  return {
    message: `Bank shows ${formatCurrency(Math.abs(delta), bank.currency)} ${
      Math.abs(bank.amount) > Math.abs(entry.amount) ? 'more' : 'less'
    }`,
    tone: 'warn',
    blocked: false,
  }
}

const TONE_COLOR = { warn: colors.orange[700], bad: colors.red[600] } as const

/**
 * The pair as it stands, and the one button. Above the lists rather than under them, so the
 * button and what it will do are in view while the picks are being made.
 */
function PairBar({
  bank,
  entry,
  verdict,
  onClear,
  onReconcile,
}: {
  bank?: Candidate
  entry?: Candidate
  verdict: Verdict
  onClear: () => void
  onReconcile: () => void
}) {
  return (
    <CardV2 variant={CardV2Variant.OUTLINED} padding={CardV2Padding.COMPACT}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <ThemeProvider componentTokens={pickSlotTagTokens}>
            <Pick candidate={bank} placeholder="Bank line" />
            <Pick candidate={entry} placeholder="Ledger entry" />
          </ThemeProvider>
          {/* Announced, because it is what changes as the picks do and the button's state
              alone does not say why it is off. */}
          <div aria-live="polite" className="pl-1">
            {verdict.message && (
              <PrimitiveText {...CELL_META} color={TONE_COLOR[verdict.tone]}>
                {verdict.message}
              </PrimitiveText>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(bank || entry) && (
            <ButtonV2
              buttonType={ButtonV2Type.SECONDARY}
              size={ButtonV2Size.SMALL}
              text="Clear"
              onClick={onClear}
            />
          )}
          <ButtonV2
            buttonType={ButtonV2Type.PRIMARY}
            size={ButtonV2Size.SMALL}
            text="Mark reconciled"
            leftSlot={{ slot: <Check size={14} /> }}
            disabled={verdict.blocked}
            onClick={onReconcile}
          />
        </div>
      </div>
    </CardV2>
  )
}

/** One half of the pair in the bar: the reference and its figure, or the slot it will fill. */
function Pick({ candidate, placeholder }: { candidate?: Candidate; placeholder: string }) {
  return (
    <TagV2
      text={
        candidate
          ? `${candidate.id}  ${signedMoney(candidate.amount, candidate.currency)}`
          : placeholder
      }
      color={candidate ? TagV2Color.PRIMARY : TagV2Color.NEUTRAL}
      type={candidate ? TagV2Type.SUBTLE : TagV2Type.NO_FILL}
      subType={TagV2SubType.SQUARICAL}
      size={TagV2Size.SM}
    />
  )
}

/**
 * One ledger's list: its name and count, then the rows.
 *
 * The header and the list are siblings under a height-capped CardV2, which is what makes
 * Blend scroll the body and leave the header where it is (`CardV2.tsx:143` turns scrolling on
 * whenever `maxHeight` is set; `CardV2.Body` is the part that scrolls).
 *
 * `scrollKey` is the other side's pick. When it changes, the likely pairs have just moved to
 * the top of this list, so the list goes back to the top to show them.
 */
function Pane({
  title,
  Icon,
  count,
  scrollKey,
  children,
}: {
  title: string
  Icon: LucideIcon
  count: number
  scrollKey?: string
  children: ReactNode
}) {
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // CardV2.Body takes no ref, so the scroller is found from inside it.
    listRef.current?.closest('[data-element="card-body"]')?.scrollTo({ top: 0 })
  }, [scrollKey])

  return (
    <CardV2
      variant={CardV2Variant.OUTLINED}
      padding={CardV2Padding.NONE}
      maxHeight={PANE_MAX_HEIGHT}
      aria-label={title}
    >
      {/* CardV2 spaces its sections apart by `layout.gap` (cardV2.light.tokens.ts:57). Here
          the header and the list are one surface split by a rule, so the header gives that
          gap back rather than leaving a white band between the rule and the first row. */}
      <div
        className="shrink-0 px-4 py-3"
        style={{
          borderBottom: `1px solid ${colors.gray[150]}`,
          marginBottom: `calc(-1 * ${FOUNDATION_THEME.unit[10]})`,
        }}
      >
        <CardV2.Header
          // The header tops-aligns its slots (align-items: flex-start), so a 16px icon rides
          // up against a title set on a 24px line. A box the title's line height, with the
          // icon centred in it, puts the two on one line.
          leadingSlot={
            <span className="flex items-center" style={{ height: FOUNDATION_THEME.unit[24] }}>
              <Icon size={SLOT_ICON_SIZE} color={colors.primary[600]} aria-hidden />
            </span>
          }
          title={title}
          trailingSlot={
            <TagV2
              text={String(count)}
              color={TagV2Color.NEUTRAL}
              type={TagV2Type.SUBTLE}
              subType={TagV2SubType.SQUARICAL}
              size={TagV2Size.XS}
            />
          }
        />
      </div>
      <CardV2.Body>
        <div
          ref={listRef}
          className="flex min-w-0 flex-col divide-y divide-[var(--row-rule)]"
          style={{ '--row-rule': colors.gray[150] } as CSSProperties}
        >
          {count === 0 ? (
            <div className="px-4 py-8 text-center">
              <PrimitiveText {...CELL_META} color={colors.gray[500]}>
                Nothing to pair
              </PrimitiveText>
            </div>
          ) : (
            children
          )}
        </div>
      </CardV2.Body>
    </CardV2>
  )
}

/**
 * A row you pick. A toggle button rather than a radio: picking the selected row again lets it
 * go, which a radio cannot do, and `aria-pressed` says exactly that.
 *
 * // blend-gap: Blend 0.0.37 has no selectable list row. `CardV2 interactive` is the nearest
 * thing, but it takes `role="button"` without handling Enter or Space, and a bordered card per
 * row inside a card reads as a stack of tiles, not a list. `RadioV2` cannot be the mark either:
 * it is an `<input>`, which cannot sit inside a `<button>`. So the row and its mark are drawn
 * here, from tokens.
 */
function Option({
  candidate,
  selected,
  sameAmount,
  onToggle,
}: {
  candidate: Candidate
  selected: boolean
  /** Whether this row has the other side's pick's merchant and figure. */
  sameAmount: boolean
  onToggle: () => void
}) {
  const disabled = candidate.disabledReason !== undefined

  const style = {
    '--option-hover': colors.gray[50],
    // A bar down the leading edge as well as the fill, so the pick does not rest on a pale
    // tint alone.
    background: selected ? colors.primary[50] : undefined,
    boxShadow: selected ? `inset 3px 0 0 ${colors.primary[600]}` : undefined,
    cursor: disabled ? 'not-allowed' : 'pointer',
  } as CSSProperties

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      // Why a greyed row cannot be picked, on hover.
      title={candidate.disabledReason}
      onClick={onToggle}
      className={`grid w-full grid-cols-[16px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-left ${
        selected || disabled ? '' : 'hover:bg-[var(--option-hover)]'
      }`}
      style={style}
    >
      <SelectDot selected={selected} disabled={disabled} />

      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <PrimitiveText
            {...CELL_TEXT}
            color={disabled ? colors.gray[500] : colors.gray[900]}
            fontWeight={FOUNDATION_THEME.font.weight[600]}
          >
            {candidate.id}
          </PrimitiveText>
          {/* The merchant beside the reference, always — even scoped to one merchant — since
              a pair has to be one merchant's and this is where the eye checks it. */}
          <PrimitiveText {...CELL_TEXT} color={colors.gray[500]}>
            {candidate.merchantId}
          </PrimitiveText>
          {sameAmount && <EntryTag text="Same amount" color={TagV2Color.SUCCESS} />}
        </div>
        <PrimitiveText {...CELL_TEXT} color={disabled ? colors.gray[500] : colors.gray[700]}>
          {candidate.text}
        </PrimitiveText>
        {/* Not drawn, so the row stays two lines like the rest; the hover title above says
            the same thing to a pointer. */}
        {disabled && <span className="sr-only">{candidate.disabledReason}</span>}
      </div>

      {/* The date under the figure, as a statement sets a line's value date beside its
          amount: the two are what a person matches on, so they sit together at the edge
          where the other pane's figures line up opposite them. */}
      <span
        className="flex flex-col items-end gap-1 whitespace-nowrap"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        <PrimitiveText
          {...CELL_TEXT}
          color={disabled ? colors.gray[500] : colors.gray[900]}
          fontWeight={FOUNDATION_THEME.font.weight[600]}
        >
          {signedMoney(candidate.amount, candidate.currency)}
        </PrimitiveText>
        <PrimitiveText {...CELL_META} color={colors.gray[500]}>
          {formatDate(candidate.date)}
        </PrimitiveText>
      </span>
    </button>
  )
}

/** The pick mark: an empty ring, or a filled one with a tick. See Option's blend-gap. */
function SelectDot({ selected, disabled }: { selected: boolean; disabled: boolean }) {
  return (
    <span
      aria-hidden
      className="mt-0.5 flex size-4 items-center justify-center rounded-full"
      style={{
        border: `1.5px solid ${
          selected ? colors.primary[600] : disabled ? colors.gray[200] : colors.gray[300]
        }`,
        background: selected ? colors.primary[600] : disabled ? colors.gray[50] : colors.gray[0],
      }}
    >
      {selected && <Check size={10} strokeWidth={3} color={colors.gray[0]} />}
    </span>
  )
}
