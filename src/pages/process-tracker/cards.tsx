/**
 * The Process Tracker's four card components — Fee Module nodes 2457:33431 (the job card),
 * 2457:34562 (its opened state), 2471:39884 (a workflow row) and 2473:41704 (a job row).
 *
 * All four are shared between the page and the Playground gallery that shows every state
 * (src/pages/playground/ProcessTrackerCards.tsx), so a state that is wrong in the gallery is
 * wrong on the page too. That is the point of the gallery.
 *
 * The two rows are one component: 2473:41704 is 2471:39884 with one line of meta instead of
 * three. Drawn twice they were the same twelve properties in two files.
 *
 * blend-gap: Blend 0.0.37 publishes no card, panel, disclosure or selectable list row —
 * `dist/main.d.ts` declares nothing matching card/panel/collapse/row — so the frames are
 * Tailwind boxes on the foundation's colour, radius and spacing tokens. Everything inside
 * them that Blend does draw (every tag, every button) is Blend's.
 */

import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2SubType,
  ButtonV2Type,
  FOUNDATION_THEME,
  TagV2,
  TagV2Color,
  TagV2Size,
  TagV2SubType,
  TagV2Type,
} from '@juspay/blend-design-system'
import { Check, ChevronDown, CircleAlert, CircleSlash, GitMerge } from 'lucide-react'
import { Fragment, memo, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import copyIcon from '../../assets/icons/copy-03.svg'
import pauseIcon from '../../assets/icons/pause-circle.svg'
import playIcon from '../../assets/icons/play-circle.svg'
import refreshIcon from '../../assets/icons/refresh-cw-01.svg'
import zapIcon from '../../assets/icons/zap.svg'
import chevronsRightIcon from '../../assets/icons/status/chevron-right-double.svg'
import checkCircleIcon from '../../assets/icons/check-circle.svg'
import hourglassIcon from '../../assets/icons/status/hourglass-02.svg'
import loadingIcon from '../../assets/icons/loading-02.svg'
import MaskIcon from '../../components/MaskIcon'
import { FEEDBACK_EASING, MICRO_MS, SLAB_REVEAL_VARS } from '../../motion'
import { font, PrimitiveText } from '../../primitives'
import { JsonBlock } from './JsonBlock'
import { useCopy } from './useCopy'
import { Lift, LIFT } from './lift'

const { colors } = FOUNDATION_THEME

/** The slot size every tag in these frames draws its glyph at. */
const TAG_ICON = 12
/** The glyph size inside an action button, and beside the disclosure. */
const BUTTON_ICON = 14
/** The chevron is the one that is bigger — 16, as the design has it (node 2457:33446). */
const CHEVRON = 16

/**
 * Every state a workflow or a job can be in, as the frames name them.
 *
 * One union across both, because the rail and the cards show the same word for the same
 * thing: the job card's "Needs Review" never reaches a workflow and "Ready" never reaches a
 * job, but keeping two unions apart only means two places to add the next state to.
 */
export type RunStatus =
  | 'Failed'
  | 'Completed'
  | 'In Progress'
  | 'Needs Review'
  | 'In Queue'
  | 'Waiting'
  | 'Ready'
  /**
   * The one status that is not in the frames. The component set draws seven (node
   * 2457:33431) and none of them is the state a run is left in after someone stops it, so
   * this is ours — neutral, which is the palette the frames already use for the two statuses
   * that mean "not running and not an outcome", In Queue and Waiting.
   */
  | 'Canceled'

/**
 * What each status looks like: a Blend tag colour, and the glyph the frames put in its left
 * slot. Four of the seven carry one; "Needs Review" and "Ready" and the rail's own tags do
 * not, which is why `icon` is optional rather than a placeholder.
 *
 * Four of the five glyphs are the design's own SVGs, exported from the tag instances and
 * vendored under `src/assets/icons/status` — `check-circle`, `loading-02`,
 * `chevron-right-double`, `hourglass-02`. Lucide has a lookalike for each (rule 11's icon
 * set, and what Blend itself uses) but not the same art: its `Hourglass` is not the design's
 * `hourglass-02`, and once one glyph in a row of tags is the odd one out the row reads as
 * two icon sets. `CircleAlert` is lucide because the error tag's own export is lucide's.
 *
 * They are drawn through MaskIcon, which paints `currentColor` by default — so the tint has
 * to be passed explicitly: a tag paints its colour onto its text node and leaves the slot
 * alone.
 */
const STATUS_LOOK: Record<RunStatus, { color: TagV2Color; icon?: ReactElement }> = {
  Failed: {
    color: TagV2Color.ERROR,
    icon: <CircleAlert size={TAG_ICON} color={colors.red[600]} />,
  },
  Completed: {
    color: TagV2Color.SUCCESS,
    icon: <MaskIcon src={checkCircleIcon} size={TAG_ICON} color={colors.green[600]} />,
  },
  'In Progress': {
    color: TagV2Color.PRIMARY,
    icon: <MaskIcon src={loadingIcon} size={TAG_ICON} color={colors.primary[600]} />,
  },
  'Needs Review': { color: TagV2Color.WARNING },
  'In Queue': {
    color: TagV2Color.NEUTRAL,
    icon: <MaskIcon src={chevronsRightIcon} size={TAG_ICON} color={colors.gray[950]} />,
  },
  Waiting: {
    color: TagV2Color.NEUTRAL,
    icon: <MaskIcon src={hourglassIcon} size={TAG_ICON} color={colors.gray[950]} />,
  },
  Ready: {
    color: TagV2Color.PURPLE,
    icon: <MaskIcon src={zapIcon} size={TAG_ICON} color={colors.purple[600]} />,
  },
  Canceled: {
    color: TagV2Color.NEUTRAL,
    // Lucide, where the other neutrals use a vendored Figma glyph, because there is no
    // Figma glyph to vendor — the state does not exist there. Rule 11's set, at the ink the
    // other two neutral tags use.
    icon: <CircleSlash size={TAG_ICON} color={colors.gray[950]} />,
  },
}

/**
 * A status, as a tag.
 *
 * `icons` is off in the rail, which draws the same statuses as bare words (node 2471:39884) —
 * at 74px a row has the width for a glyph and not the room for one.
 */
export function StatusTag({ status, icons = true }: { status: RunStatus; icons?: boolean }) {
  const look = STATUS_LOOK[status]
  return (
    <TagV2
      text={status}
      type={TagV2Type.SUBTLE}
      subType={TagV2SubType.SQUARICAL}
      size={TagV2Size.XS}
      color={look.color}
      leftSlot={icons && look.icon ? { slot: look.icon, maxHeight: TAG_ICON } : undefined}
    />
  )
}

/**
 * The job this one waited on — "Transformer", "Generate Report" — beside its status.
 *
 * Neutral and git-merge rather than a second status colour, because it is not a state: it
 * names the branch this job joined.
 */
export function DependencyTag({ name }: { name: string }) {
  return (
    <TagV2
      text={name}
      type={TagV2Type.SUBTLE}
      subType={TagV2SubType.SQUARICAL}
      size={TagV2Size.XS}
      color={TagV2Color.NEUTRAL}
      leftSlot={{
        slot: <GitMerge size={TAG_ICON} color={colors.gray[950]} />,
        maxHeight: TAG_ICON,
      }}
    />
  )
}

/** What a job offers to do about the state it is in — one button, or none. */
export type JobAction = 'Retry' | 'Pause' | 'Resume'

/**
 * The action a state offers.
 *
 * Derived at the draw site rather than stored on the job, because it is a property of the
 * state: a job you can Retry is one that stopped. Stored, every later status change had to
 * remember to rewrite it too — and one did not, which is how a cancelled card came to offer
 * Retry under a dialog promising it could not be restarted.
 *
 * Canceled and the two settled states are absent, so they offer nothing, and no caller can
 * construct a card whose button disagrees with its tag.
 */
export const ACTION_FOR: Partial<Record<RunStatus, JobAction>> = {
  Failed: 'Retry',
  'Needs Review': 'Retry',
  Waiting: 'Resume',
  'In Queue': 'Pause',
}

/**
 * The design's own glyphs (nodes 2457:33163, :33607, :33644), through MaskIcon so they take
 * the button's colour. They are exported with their fills baked in — `refresh-cw-01` as
 * white, because it was lifted off the blue primary — and a mask reads only the alpha, so
 * that does not follow them here. Which is also why `play-circle`, which Figma exports at a
 * flat `#000`, does not bring rule 10's forbidden black with it.
 */
const ACTION_ICON: Record<JobAction, ReactElement> = {
  Retry: <MaskIcon src={refreshIcon} size={BUTTON_ICON} />,
  Pause: <MaskIcon src={pauseIcon} size={BUTTON_ICON} />,
  Resume: <MaskIcon src={playIcon} size={BUTTON_ICON} />,
}

/**
 * Retry leads — it is the thing you came to the card to do — so it takes the primary fill,
 * as the design's Default, V2 and V5 variants draw it. Pause and Resume are secondary
 * (nodes 2457:33607 and :33644 are white with a gray[200] border): they steer a run that is
 * behaving, and nothing has gone wrong for them to answer.
 */
export function ActionButton({ action }: { action: JobAction }) {
  return (
    <Lift shadow={LIFT}>
      <ButtonV2
        buttonType={action === 'Retry' ? ButtonV2Type.PRIMARY : ButtonV2Type.SECONDARY}
        size={ButtonV2Size.SMALL}
        text={action}
        leftSlot={{ slot: ACTION_ICON[action], maxHeight: BUTTON_ICON }}
      />
    </Lift>
  )
}

/** One job, as both tabs hold it. */
export type Job = {
  /** React's key, unique across both tabs. Not what the pane prints — that is `jobId`. */
  id: string
  /** The id the details show, and the one you would quote to support. */
  jobId: string
  name: string
  /** The pipeline that scheduled it — the mono line under the name. */
  processType: string
  status: RunStatus
  /** The job this one joined, when it had one. */
  dependency?: string
  paymentEntity: string
  scheduledDate: string
  createdOn: string
  /** The payload, already formatted — three spaces per level, as the design indents it. */
  json: string
}

/**
 * The label/value rows under an opened job: Job ID, Payment Entity, and the two timestamps,
 * hairline-separated (node 2457:33186).
 *
 * Full-width, with no inset of its own: inside a card the opened section already pads to 16
 * so the rows line up with the header's title, and in the Jobs pane the pane's gutter has
 * done that work.
 */
/**
 * Copy a value, and say so for a moment.
 *
 * Inline and unpadded so it sits on the value's own line, and gray[400] because that is what
 * the design samples for it (#99A0AE) — which is the colour `processTrackerTokens` puts on a
 * secondary-inline button, so the page's provider does it rather than a prop.
 *
 * It lives here rather than beside the workflow summary that first used it because the ids
 * it copies are the same kind of thing wherever they appear: long, unreadable, and only ever
 * wanted in a clipboard.
 */
export function CopyValueButton({ value, label }: { value: string; label: string }) {
  const { copied, copy } = useCopy(value)
  return (
    <ButtonV2
      buttonType={ButtonV2Type.SECONDARY}
      subType={ButtonV2SubType.INLINE}
      size={ButtonV2Size.SMALL}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      leftSlot={{
        slot: copied ? (
          <Check size={DETAIL_ICON} color={colors.green[600]} />
        ) : (
          <MaskIcon src={copyIcon} size={DETAIL_ICON} />
        ),
        maxHeight: DETAIL_ICON,
      }}
      onClick={copy}
    />
  )
}

/** The glyph in a detail row's copy control, and in the summary's labels beside it. */
const DETAIL_ICON = 14

export function DetailRows({ job }: { job: Job }) {
  // `copy` marks the rows worth copying rather than the component guessing from the label:
  // an id is the thing nobody retypes, and a date is not.
  const rows: [label: string, value: string, copy?: string][] = [
    ['Job ID:', job.jobId, 'job ID'],
    ['Payment Entity:', job.paymentEntity],
    ['Scheduled Date:', job.scheduledDate],
    ['Created On:', job.createdOn],
  ]
  return (
    <dl className="flex w-full flex-col">
      {rows.map(([label, value, copy], at) => (
        <Fragment key={label}>
          {at > 0 && <div className="h-px w-full" style={{ backgroundColor: colors.gray[200] }} />}
          <div className="flex w-full gap-4 py-2.5">
            <dt className="w-35 shrink-0">
              <PrimitiveText
                {...font(FOUNDATION_THEME.font.size.body.md)}
                color={colors.gray[500]}
              >
                {label}
              </PrimitiveText>
            </dt>
            {/* The control sits on the value's own line, after it rather than at the row's
                far edge, so it reads as belonging to the id and not to the row. */}
            <dd className="flex min-w-0 flex-1 items-center gap-2">
              <PrimitiveText
                {...font(FOUNDATION_THEME.font.size.body.md)}
                color={colors.gray[700]}
                truncate
              >
                {value}
              </PrimitiveText>
              {copy && <CopyValueButton value={value} label={copy} />}
            </dd>
          </div>
        </Fragment>
      ))}
    </dl>
  )
}

/**
 * The job's name over the pipeline that scheduled it — the two lines both the card and the
 * Jobs pane open with, which is why they are one component and not two copies.
 *
 * `trailing` is what sits beside the name: nothing on a card, where the tags are a row of
 * their own below, and the status tag in the Jobs pane, where they share the line
 * (node 2485:43048).
 */
export function JobHeading({
  job,
  trailing,
  lead = false,
}: {
  job: Job
  trailing?: ReactNode
  /**
   * The pane's own heading rather than one card among several — 18/24 instead of 16/24
   * (node 2485:43050 against 2457:33438).
   */
  lead?: boolean
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2">
        <PrimitiveText
          as={lead ? 'h2' : 'h3'}
          {...font(
            lead ? FOUNDATION_THEME.font.size.heading.sm : FOUNDATION_THEME.font.size.body.lg,
          )}
          color={colors.gray[700]}
          fontWeight={FOUNDATION_THEME.font.weight[600]}
          truncate
        >
          {job.name}
        </PrimitiveText>
        {trailing}
      </div>
      <PrimitiveText
        {...font(FOUNDATION_THEME.font.size.code.lg)}
        fontFamily="var(--font-mono)"
        color={colors.gray[400]}
        truncate
      >
        {job.processType}
      </PrimitiveText>
    </div>
  )
}

/**
 * The card's one disclosure, drawn at the bottom of the header's right column in both states
 * (node 2457:33446) — so unlike the Playground's earlier job card it never unmounts, and
 * nothing has to hand focus back to its replacement.
 *
 * gray[400] rather than Blend's secondary-inline gray[600]: the design samples #99A0AE. That
 * is `quietDisclosureTokens` in src/theme.ts, which the page and the gallery both scope.
 */
function Disclosure({
  open,
  controls,
  onToggle,
}: {
  open: boolean
  controls: string
  onToggle: () => void
}) {
  return (
    <ButtonV2
      buttonType={ButtonV2Type.SECONDARY}
      subType={ButtonV2SubType.INLINE}
      size={ButtonV2Size.LARGE}
      text={open ? 'Hide details' : 'Show details'}
      rightSlot={{
        slot: (
          <ChevronDown
            size={CHEVRON}
            style={{
              transform: open ? 'rotate(180deg)' : undefined,
              transition: `transform ${MICRO_MS}ms ${FEEDBACK_EASING}`,
            }}
          />
        ),
        maxHeight: CHEVRON,
      }}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    />
  )
}

/**
 * A job inside a workflow: a white header on a grey frame, and — once opened — its details
 * and its payload on that same grey (nodes 2457:33431 and 2457:34562).
 *
 * Controlled rather than holding its own `open`, because the pane opens one card at a time
 * and a card that remembered its own state would reopen under the next workflow you picked.
 *
 * The surface itself does nothing: Show details / Hide details is the only way in or out.
 * The card carries the action button and an id you select text out of, and a body that also
 * toggled turned every one of those into a near miss.
 */
export function JobCard({
  job,
  open,
  onToggle,
}: {
  job: Job
  open: boolean
  onToggle: () => void
}) {
  const detailsId = `job-${job.id}-details`
  const action = ACTION_FOR[job.status]
  return (
    <article
      aria-label={job.name}
      className="flex w-full flex-col p-1"
      style={{
        ...SLAB_REVEAL_VARS,
        backgroundColor: colors.gray[50],
        borderRadius: FOUNDATION_THEME.border.radius[12],
      }}
    >
      <div
        className="flex items-start justify-between gap-4 p-4"
        style={{
          backgroundColor: colors.gray[0],
          borderRadius: FOUNDATION_THEME.border.radius[8],
        }}
      >
        <div className="flex min-w-0 flex-col gap-6">
          <JobHeading job={job} />
          <div className="flex flex-wrap items-start gap-3">
            <StatusTag status={job.status} />
            {job.dependency && <DependencyTag name={job.dependency} />}
          </div>
        </div>
        {/* justify-between when there is an action to pin to the top, justify-end when the
            disclosure is the column's only child — which is what the design does by hiding
            the button and leaving the column's height to the titles beside it. */}
        <div
          className={`flex shrink-0 flex-col items-end self-stretch ${
            action ? 'justify-between' : 'justify-end'
          }`}
        >
          {action && <ActionButton action={action} />}
          <Disclosure open={open} controls={detailsId} onToggle={onToggle} />
        </div>
      </div>
      {/* 16 in from the card's own 4 puts the labels under the title, and the 20 below is
          the design's (node 2457:34562: the payload ends 24px above the card's edge). */}
      {open && (
        <div id={detailsId} className="slab-reveal flex flex-col gap-4 px-4 pt-4 pb-5">
          <DetailRows job={job} />
          <JsonBlock json={job.json} />
        </div>
      )}
    </article>
  )
}

/**
 * The row's hover fill, handed to Tailwind as a custom property so it stays on the palette —
 * Tailwind cannot read a token at build time, but it can read a variable set from one
 * (rule 1).
 *
 * Hover and selected are the same gray[50] in the design (node 2471:39884's variants), which
 * is deliberate: the fill says "this row", and whether that is because you are pointing at it
 * or because you picked it is answered by the pointer being there. A lighter hover under a
 * selected row would also mean the selected row visibly changed when you moved onto it.
 */
const ROW_HOVER = { '--pt-row-hover': colors.gray[50] } as CSSProperties

/**
 * One row of the rail — a workflow (nodes 2471:39884) or a job (2473:41704).
 *
 * blend-gap: Blend 0.0.37 has no selectable list row — the same gap
 * src/pages/ledger/ManualReconcile.tsx:415 documents, and the same answer: `CardV2
 * interactive` takes `role="button"` without handling Enter or Space, and a bordered card per
 * row reads as a stack of tiles rather than a list. So the row is a real `<button>` drawn
 * from tokens, with Blend text and Blend's own tag inside it.
 *
 * Memoised and bound to one stable `onSelect(id)` rather than a fresh closure per row
 * (PaymentListV3.tsx:39,100 does the same): picking a row redraws the two whose selection
 * changed, not all eighteen.
 */
export const ListRow = memo(function ListRow({
  id,
  title,
  meta,
  status,
  selected,
  onSelect,
}: {
  id: string
  title: string
  /** The grey line under the title, already split — the design joins the parts with "⋅". */
  meta: string[]
  status: RunStatus
  selected: boolean
  onSelect: (id: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      // The rail is a list of one chosen thing, so the selected row is the current one rather
      // than a pressed control.
      aria-current={selected ? 'true' : undefined}
      style={{
        ...ROW_HOVER,
        borderRadius: FOUNDATION_THEME.border.radius[8],
        backgroundColor: selected ? colors.gray[50] : 'transparent',
        // A row ticking over under the pointer is feedback inside the page (rule 14), not an
        // arrival — so the shortest of the three durations.
        transition: `background-color ${MICRO_MS}ms ${FEEDBACK_EASING}`,
      }}
      className="flex w-full cursor-pointer items-center gap-3 border-none py-3 pr-3 pl-4 text-left hover:bg-[var(--pt-row-hover)]"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0">
            <PrimitiveText
              {...font(FOUNDATION_THEME.font.size.body.lg)}
              color={colors.gray[700]}
              truncate
            >
              {title}
            </PrimitiveText>
          </div>
          <span className="flex shrink-0">
            <StatusTag status={status} icons={false} />
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-1">
          {meta.map((part, at) => (
            <Fragment key={part}>
              {at > 0 && (
                <PrimitiveText
                  {...font(FOUNDATION_THEME.font.size.body.sm)}
                  color={colors.gray[400]}
                >
                  ⋅
                </PrimitiveText>
              )}
              <PrimitiveText
                {...font(FOUNDATION_THEME.font.size.body.sm)}
                color={colors.gray[400]}
                truncate
              >
                {part}
              </PrimitiveText>
            </Fragment>
          ))}
        </div>
      </div>
    </button>
  )
})
