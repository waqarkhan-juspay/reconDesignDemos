/**
 * What fills the right-hand side of each tab — the workflow's own summary over its job cards
 * (Fee Module nodes 2487:44632 and 2487:46810), and one job's details (2485:42994).
 *
 * The two share their inset and their scroll container, which is why they are one file: the
 * pane is the same pane and only its contents change with the tab.
 */

import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2SubType,
  ButtonV2Type,
  FOUNDATION_THEME,
  MenuV2,
  MenuV2Alignment,
  MenuV2ItemActionType,
  MenuV2ItemVariant,
  MenuV2Side,
  ModalV2,
} from '@juspay/blend-design-system'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import calendarIcon from '../../assets/icons/calendar.svg'
import kebabIcon from '../../assets/icons/dots-vertical.svg'
import repeatIcon from '../../assets/icons/repeat-04.svg'
import zapIcon from '../../assets/icons/zap.svg'
import MaskIcon from '../../components/MaskIcon'
import { font, PrimitiveText } from '../../primitives'
import {
  ACTION_FOR,
  ActionButton,
  CopyValueButton,
  DetailRows,
  JobCard,
  JobHeading,
  StatusTag,
  type Job,
} from './cards'
import { JsonBlock } from './JsonBlock'
import { Lift, LIFT } from './lift'
import type { Workflow } from './data'

const { colors } = FOUNDATION_THEME

/** 14 for a meta glyph and a copy glyph, 16 for the pane's own kebab (node 2487:44689). */
const META_ICON = 14
const KEBAB_ICON = 16

/**
 * The pane's overflow menu — drawn in both tabs, at two sizes.
 *
 * The frames draw the affordance without saying what is behind it, so it holds the one
 * action the run has left that nothing else on the page offers: stopping it. Everything
 * else a card can do, a card already does.
 */
function PaneMenuButton({
  size,
  icon,
  onCancel,
}: {
  size: ButtonV2Size
  icon: number
  onCancel: () => void
}) {
  return (
    // Lift wraps the *menu*, not the button inside it. `MenuV2` clones whatever it is handed
    // as a trigger and lets Radix put its handlers and its ref on that element
    // (MenuV2.tsx:88-102) — handed a wrapper component, those props land on a component that
    // does not forward them, and the button opens nothing. The CSS still reaches the button:
    // Radix's Root and Trigger render no DOM of their own, so `.pt-lift > button` holds.
    <Lift shadow={LIFT}>
      <MenuV2
        alignment={MenuV2Alignment.END}
        side={MenuV2Side.BOTTOM}
        items={[
          {
            items: [
              {
                label: { text: 'Cancel' },
                // Red, because it ends the run and the menu should say so before the modal
                // has to (menuV2.types.ts:23).
                variant: MenuV2ItemVariant.ACTION,
                actionType: MenuV2ItemActionType.DANGER,
                onClick: onCancel,
              },
            ],
          },
        ]}
        trigger={
          <ButtonV2
            buttonType={ButtonV2Type.SECONDARY}
            // ICON_ONLY, not a default button with no text: the default keeps its 16px of
            // side padding whether or not there is a label, so the square the design draws
            // came out 50 wide. This subType is the square one
            // (buttonV2.light.tokens.ts:169).
            subType={ButtonV2SubType.ICON_ONLY}
            size={size}
            aria-label="More actions"
            leftSlot={{ slot: <MaskIcon src={kebabIcon} size={icon} />, maxHeight: icon }}
          />
        }
      />
    </Lift>
  )
}

/**
 * Confirming the one action on this page that cannot be undone.
 *
 * `ModalV2` takes the two buttons as `ButtonV2` props rather than as children
 * (modalV2.types.ts:62-63), so the danger fill and the way out are its own footer, laid out
 * and spaced by Blend. The way out leads — `secondaryAction` draws first — which is the
 * right order for a dialog you reached by mis-clicking a menu.
 *
 * Confirming reports upward rather than changing anything here: the status it ends is read
 * by the rail as well as by this pane, so the page owns which runs were stopped and both
 * sides read one answer.
 */
function CancelRunModal({
  title,
  isOpen,
  onClose,
  onConfirm,
}: {
  title: string
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <ModalV2
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel ${title}?`}
      subtitle="Once you cancel this workflow then you cannot restart it again. Are you sure you want to proceed?"
      showDivider={false}
      primaryAction={{
        buttonType: ButtonV2Type.DANGER,
        text: 'Cancel',
        onClick: () => {
          onConfirm()
          onClose()
        },
      }}
      secondaryAction={{
        buttonType: ButtonV2Type.SECONDARY,
        text: 'Go Back',
        onClick: onClose,
      }}
    >
      {/* The whole message is the subtitle, so the body is empty — but `children` is
          required (modalV2.types.ts:61), and null is the honest value for it. */}
      {null}
    </ModalV2>
  )
}

/** One label in the summary's left column — a 14px glyph and the word, both gray[400]. */
function MetaLabel({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex h-5 items-center gap-1.5">
      <MaskIcon src={icon} size={META_ICON} />
      <PrimitiveText {...font(FOUNDATION_THEME.font.size.body.md)} color={colors.gray[400]}>
        {text}
      </PrimitiveText>
    </div>
  )
}

/** Each value sits in a 20px row so it lines up with the label opposite it. */
function MetaValue({ children }: { children: ReactNode }) {
  return <div className="flex h-5 items-center gap-2">{children}</div>
}

/**
 * The selected workflow: what it is and when it ran, a rule, then one card per job
 * (nodes 2487:44632 and 2487:46810).
 *
 * One card opens at a time. Two open at once pushes the rest of the run below the fold and
 * makes the pane a scroll rather than a list, and the frames open exactly one.
 */
export function WorkflowPane({
  workflow,
  /** Stop this run — the page records it, because the rail shows the status too. */
  onCancel,
  /**
   * A job the page wants open — the search found this run by one of its job ids. Undefined
   * most of the time, when which card is open is the pane's own business.
   */
  openJobId,
}: {
  workflow: Workflow
  openJobId?: string
  onCancel: () => void
}) {
  const [openJob, setOpenJob] = useState<string | undefined>(openJobId)
  const [cancelling, setCancelling] = useState(false)

  // React's documented adjust-state-while-rendering, not an effect: the card has to be open
  // in the same paint the search put it there, and an effect opens it a frame later —
  // visibly, since the body animates in (rule 14).
  const [requested, setRequested] = useState(openJobId)
  if (openJobId !== requested) {
    setRequested(openJobId)
    setOpenJob(openJobId)
  }

  /**
   * Bring the card the search opened into view.
   *
   * A workflow holds up to ten jobs and an open card is over a thousand pixels tall, so the
   * one the id named is usually below the fold — opening it off-screen looks like the search
   * did nothing. `scrollIntoView` rather than a scroll on a container we name: the page
   * scrolls an element the shell owns (`[data-main-content]`), not the window, and letting
   * the browser find the scrollable ancestors keeps this correct if that ever moves.
   *
   * Effect rather than a ref callback because it must run after the card has expanded —
   * `openJob` is set during render, so by the time this runs the details are in the DOM and
   * the cards below have taken their final offsets.
   */
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    if (!openJobId) return
    list.current?.querySelector(`[data-job="${openJobId}"]`)?.scrollIntoView({
      // The one scroll the user did not ask for, so it is the one that most needs to respect
      // the setting. An instant jump still lands them on the card.
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
      block: 'start',
    })
  }, [openJobId])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <PrimitiveText
              as="h2"
              {...font(FOUNDATION_THEME.font.size.heading.sm)}
              color={colors.gray[700]}
              fontWeight={FOUNDATION_THEME.font.weight[600]}
            >
              {workflow.name}
            </PrimitiveText>
            {/* Two columns rather than three label/value rows: the labels set their own
                width and the values share one left edge, which is what lines the status tag
                up with the id four rows below it. The glyphs are gray[400] through
                currentColor — the labels' own colour, since a label and its icon are one
                thing (rule 11). */}
            <div
              className="flex items-start gap-8"
              style={{ color: colors.gray[400] }}
            >
              <div className="flex shrink-0 flex-col gap-4">
                <MetaLabel icon={zapIcon} text="Status" />
                <MetaLabel icon={calendarIcon} text="Date created" />
                <MetaLabel icon={repeatIcon} text="Workflow ID" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-4">
                <MetaValue>
                  <StatusTag status={workflow.status} icons={false} />
                </MetaValue>
                <MetaValue>
                  <PrimitiveText
                    {...font(FOUNDATION_THEME.font.size.body.md)}
                    color={colors.gray[700]}
                  >
                    {workflow.dateCreated}
                  </PrimitiveText>
                </MetaValue>
                <MetaValue>
                  <PrimitiveText
                    {...font(FOUNDATION_THEME.font.size.body.md)}
                    color={colors.gray[700]}
                    truncate
                  >
                    {workflow.workflowId}
                  </PrimitiveText>
                  <CopyValueButton value={workflow.workflowId} label="workflow ID" />
                </MetaValue>
              </div>
            </div>
          </div>
          <PaneMenuButton
            size={ButtonV2Size.MEDIUM}
            icon={KEBAB_ICON}
            onCancel={() => setCancelling(true)}
          />
        </div>
        {/* -mb-px so the rule draws without taking a row: the design's divider is a line
            node, which has no height of its own, and a px here moved every job card below
            it down by one. */}
        <div className="-mb-px h-px w-full" style={{ backgroundColor: colors.gray[200] }} />
      </div>

      <ul ref={list} className="flex list-none flex-col gap-4 p-0">
        {workflow.jobs.map((job) => (
          <li key={job.id} data-job={job.id}>
            <JobCard
              job={job}
              open={openJob === job.id}
              onToggle={() => setOpenJob((current) => (current === job.id ? undefined : job.id))}
            />
          </li>
        ))}
      </ul>

      <CancelRunModal
        title={workflow.name}
        isOpen={cancelling}
        onClose={() => setCancelling(false)}
        onConfirm={onCancel}
      />
    </div>
  )
}

/**
 * One job, opened from the Jobs rail (node 2485:42994).
 *
 * The same details and the same payload the card shows — but not inside a card: here the job
 * *is* the pane, so there is no grey frame to set it apart from anything, and the heading
 * carries the status beside it rather than in a row of its own.
 */
export function JobPane({ job, onCancel }: { job: Job; onCancel: () => void }) {
  const [cancelling, setCancelling] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <JobHeading job={job} lead trailing={<StatusTag status={job.status} />} />
        <div className="flex shrink-0 items-start gap-2">
          {ACTION_FOR[job.status] && <ActionButton action={ACTION_FOR[job.status]!} />}
          <PaneMenuButton
            size={ButtonV2Size.SMALL}
            icon={META_ICON}
            onCancel={() => setCancelling(true)}
          />
        </div>
      </div>
      <DetailRows job={job} />
      <JsonBlock json={job.json} />

      <CancelRunModal
        title={job.name}
        isOpen={cancelling}
        onClose={() => setCancelling(false)}
        onConfirm={onCancel}
      />
    </div>
  )
}
