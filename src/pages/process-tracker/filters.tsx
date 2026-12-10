/**
 * What the rail's Filter button opens: a name to narrow to, which statuses to show, and — on
 * the Workflows tab — which pipeline.
 *
 * // blend-gap: Blend 0.0.37 has no filter component — the same gap the Ledger's filter
 * documents at length (src/pages/ledger/filters.tsx), and the same answer, deliberately:
 * `PopoverV2` for the panel, the page's own `ButtonV2` as its trigger, a Blend select per
 * facet, and `TagV2` for the count. Two filters that look alike should be built alike, so
 * if Blend ever ships one, both files are replaced the same way.
 *
 * Status is a multi-select and type is not, and that is about the questions rather than the
 * components. "Show me what went wrong" is Failed *and* Needs Review at once, so status has
 * to hold several. A workflow belongs to exactly one pipeline, so that facet is one choice
 * plus the way out of it.
 */

import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2Type,
  MultiSelectV2,
  MultiSelectV2Size,
  MultiSelectV2Variant,
  PopoverV2,
  PopoverV2Align,
  PopoverV2Size,
  InputSizeV2,
  SingleSelectV2,
  SingleSelectV2Size,
  SingleSelectV2Variant,
  TagV2,
  TagV2Color,
  TagV2Size,
  TagV2SubType,
  TagV2Type,
  TextInputV2,
  ThemeProvider,
} from '@juspay/blend-design-system'
import { useState } from 'react'
import filterIcon from '../../assets/icons/filter-lines.svg'
import MaskIcon from '../../components/MaskIcon'
import type { RunStatus } from './cards'
import { processTrackerTokens } from '../../theme'
import { Lift, LIFT_XS } from './lift'
import {
  activeFilterCount,
  NO_FILTERS,
  STATUSES,
  WORKFLOW_TYPES,
  type Filters,
  type WorkflowType,
} from './data'

/**
 * 14px, the size of the design's own glyphs in the rail's search field and filter button
 * (node 2487:44663). Exported because the search field is in index.tsx and the button is
 * here, and two 14s that have to agree are one constant.
 */
export const SLOT_ICON_SIZE = 14

const STATUS_ITEMS = [{ items: STATUSES.map((status) => ({ value: status, label: status })) }]

/** "All pipelines" is the first row rather than a cleared field — the Ledger's reasoning. */
const ALL_TYPES = 'all'
const TYPE_ITEMS = [
  {
    items: [
      { value: ALL_TYPES, label: 'All pipelines' },
      ...WORKFLOW_TYPES.map((type) => ({ value: type, label: type })),
    ],
  },
]

/** In or out, as a named step rather than a ternary inside the prop. */
const toggle = (statuses: RunStatus[], status: RunStatus) =>
  statuses.includes(status)
    ? statuses.filter((other) => other !== status)
    : [...statuses, status]

export function RunFiltersButton({
  filters,
  onChange,
  /** The Jobs tab has no pipeline to filter by — a job is a step, not a run. */
  showType = true,
}: {
  filters: Filters
  onChange: (next: Filters) => void
  showType?: boolean
}) {
  const [open, setOpen] = useState(false)
  const active = activeFilterCount(filters)

  return (
    // Lift wraps the popover, not the button: `PopoverV2` hands the trigger straight to
    // Radix with `asChild` (PopoverV2.tsx:127), which puts its handlers and its ref on that
    // element — on a wrapper component those are dropped and the panel never opens. Radix's
    // Root and Trigger render no DOM, so the span's direct child is still the button and
    // `.pt-lift > button` reaches it.
    <Lift shadow={LIFT_XS}>
      <PopoverV2
      open={open}
      onOpenChange={setOpen}
      heading="Filter"
      align={PopoverV2Align.END}
      size={PopoverV2Size.MD}
      minWidth={280}
      // The rail is already its own column below lg; a drawer would take the whole screen to
      // offer two selects.
      useDrawerOnMobile={false}
      trigger={
        <ButtonV2
          buttonType={ButtonV2Type.SECONDARY}
          size={ButtonV2Size.SMALL}
          text="Filter"
          // The count is drawn in a tag, which is not in the reading order — so the button
          // has to say it. Otherwise a filtered rail sounds exactly like an unfiltered one.
          aria-label={active === 0 ? 'Filter' : `Filter, ${active} applied`}
          leftSlot={{ slot: <MaskIcon src={filterIcon} size={SLOT_ICON_SIZE} /> }}
          rightSlot={
            active === 0
              ? undefined
              : {
                  slot: (
                    <TagV2
                      text={String(active)}
                      color={TagV2Color.PRIMARY}
                      type={TagV2Type.SUBTLE}
                      subType={TagV2SubType.SQUARICAL}
                      size={TagV2Size.XS}
                    />
                  ),
                }
            }
        />
      }
    >
      {/* The page's own tokens again, around the panel.

          `railFilterTokens` is provided around this whole component to grey the trigger's
          label, and `ThemeProvider` is React context, which follows the React tree through
          Radix's portal — so without this the panel's "Clear filters" button, which reads
          the same secondary-label slot, came out grey too. It cannot be fixed by moving the
          provider inward instead: `PopoverV2` hands the trigger to Radix with `asChild`
          (PopoverV2.tsx:127), so a provider wrapped around the trigger swallows its handlers
          and ref — the trap `Lift` already documents above. Re-providing here puts the
          boundary exactly where the tree forks. */}
      <ThemeProvider componentTokens={processTrackerTokens}>
      <div className="flex min-w-[248px] flex-col gap-4 pt-1">
        {/* First, because it is the one people reach for and the one that narrows hardest. */}
        <TextInputV2
          label="Name"
          placeholder={showType ? 'Workflow name' : 'Job name'}
          size={InputSizeV2.SM}
          value={filters.name ?? ''}
          onChange={(event) => onChange({ ...filters, name: event.target.value })}
        />

        <MultiSelectV2
          label="Status"
          placeholder="All statuses"
          size={MultiSelectV2Size.SM}
          variant={MultiSelectV2Variant.CONTAINER}
          triggerDimensions={{ width: '100%' }}
          items={STATUS_ITEMS}
          selectedValues={filters.statuses}
          // Blend hands this one toggled value most of the time, but an array when the menu
          // clears or selects all (MultiSelectV2.tsx:168, :309) — so both shapes are handled
          // rather than the common one assumed.
          onChange={(value) =>
            onChange({
              ...filters,
              statuses: Array.isArray(value)
                ? (value as RunStatus[])
                : toggle(filters.statuses, value as RunStatus),
            })
          }
        />

        {showType && (
          <SingleSelectV2
            label="Pipeline"
            placeholder="All pipelines"
            size={SingleSelectV2Size.SM}
            variant={SingleSelectV2Variant.CONTAINER}
            triggerDimensions={{ width: '100%' }}
            items={TYPE_ITEMS}
            selected={filters.type ?? ALL_TYPES}
            onSelect={(value) =>
              onChange({
                ...filters,
                type: value === ALL_TYPES ? undefined : (value as WorkflowType),
              })
            }
          />
        )}

        {/* Only once there is something to clear — a permanently disabled button in a panel
            this small is a third of its height spent saying "nothing to do". */}
        {active > 0 && (
          <ButtonV2
            buttonType={ButtonV2Type.SECONDARY}
            size={ButtonV2Size.SMALL}
            text="Clear filters"
            onClick={() => onChange(NO_FILTERS)}
          />
        )}
        </div>
      </ThemeProvider>
      </PopoverV2>
    </Lift>
  )
}
