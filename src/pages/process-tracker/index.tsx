/**
 * Process Tracker — Fee Module nodes 2487:44632 (Workflows) and 2485:42994 (Jobs).
 *
 * One page, two tabs, the same shape in both: a 540px rail of runs on the left, and on the
 * right whichever of them you picked. The tab changes what a row *is* — a workflow, which
 * holds jobs, or a single job — and nothing else about the page.
 *
 * Each column scrolls on its own below `lg`'s breakpoint, so a long rail does not drag the
 * pane's header off the top of the window and a long payload does not scroll the rail away
 * from under your pointer. Above it they stack and the page scrolls once, which is the only
 * thing that works at 400px.
 *
 * The page draws its own header rather than the shared `PageTitle` (src/pages/pacb/kit.tsx),
 * because it puts a control on the title's line inside a banded strip that rules off against
 * the body below it, and that band is this page's, not every page's.
 *
 * Which control is on which line is a deliberate move away from the frames. The design has
 * the tab set in that band and the search down in the rail; here they are the other way
 * round. The tabs change what the *rail* is, so they belong to the rail and read as its
 * heading — which also retires the word "Workflows" that used to sit above them saying the
 * same thing a second time. The search is the page's one input and the title's line is where
 * it has room to be one.
 *
 * Colours here follow the frames rather than the rest of the app: the rail's titles are
 * gray[700] and its sublines gray[400], where other pages use gray[950] over gray[500]. The
 * rail is eighteen rows of near-identical text and the design lightens all of it so the one
 * row with a fill reads as chosen; a page of tables, where every row matters equally, is a
 * different argument.
 */

import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2SubType,
  ButtonV2Type,
  FOUNDATION_THEME,
  InputSizeV2,
  TabsV2,
  TabsV2List,
  TabsV2Size,
  TabsV2Trigger,
  TabsV2Variant,
  TextInputV2,
  ThemeProvider,
} from '@juspay/blend-design-system'
import { Workflow as WorkflowIcon } from 'lucide-react'
import { useCallback, useMemo, useState, type CSSProperties } from 'react'
import dataflowIcon from '../../assets/icons/dataflow-04.svg'
import searchIcon from '../../assets/icons/search-sm.svg'
import MaskIcon from '../../components/MaskIcon'
import { font, PrimitiveText } from '../../primitives'
import { processTrackerTokens, railFilterTokens } from '../../theme'
import { HAIRLINE } from '../pacb/helpers'
import { ListRow, type RunStatus } from './cards'
import {
  JOBS,
  matchesId,
  matchesName,
  matchesQuery,
  matchesStatus,
  NO_FILTERS,
  jobRow,
  resolveJobQuery,
  resolveWorkflowQuery,
  workflowRow,
  WORKFLOWS,
  type Filters,
  type JobMatch,
  type Workflow,
  type WorkflowMatch,
} from './data'
import { RunFiltersButton, SLOT_ICON_SIZE } from './filters'
import { Lift, LIFT_XS } from './lift'
import { JobPane, WorkflowPane } from './panes'

const { colors } = FOUNDATION_THEME

/** The rail's width in the frames, and the width of its rows plus its 20px gutters. */
const RAIL_WIDTH = 540
/**
 * Wide enough to hold a whole job id.
 *
 * The design sizes this field at 216 (node 2487:44655), which it was right to: in the frames
 * the field searched names. It searches ids now, and an id is 36 characters — 267px in the
 * app's 14px medium — which with the glyph's 34px inset and the 12px tail needs 315. So 320,
 * the next step on the 4px grid, leaving the caret a few pixels rather than sitting it
 * against the last character.
 *
 * An id you cannot read back is an id you cannot check you pasted correctly, which is most
 * of what this field is for.
 */
const SEARCH_WIDTH = 320
/** The tab glyphs, the search glyph and the filter glyph are all 14. */
const TAB_ICON = SLOT_ICON_SIZE

type Tab = 'workflows' | 'jobs'

/**
 * Statuses a run reached on its own. Cancelling stops what is still going; it does not
 * rewrite what already happened, so a job that finished still reads Completed under a
 * cancelled run, and one that failed still reads Failed. Those two are the record of the
 * run — the point of looking at a cancelled one is usually to see how far it got.
 */
const SETTLED: ReadonlySet<RunStatus> = new Set<RunStatus>(['Completed', 'Failed'])

/**
 * A job, stopped. Nothing to clear but the status: the action button is derived from it
 * (`ACTION_FOR`), so a cancelled job stops offering Retry on its own.
 */
const stopJob = <T extends { status: RunStatus }>(job: T): T => ({ ...job, status: 'Canceled' })

/**
 * Overlay a cancelled run onto the fixture it came from — the run itself, and every job in
 * it that had not settled.
 *
 * The data is static, so stopping a run is the page remembering which ids were stopped and
 * answering for them. Identity is preserved when nothing was cancelled, which is almost
 * always, so the pane is not handed a new object every keystroke.
 */
const applyCancel = (workflow: Workflow, canceled: ReadonlySet<string>): Workflow =>
  canceled.has(workflow.id)
    ? {
        ...workflow,
        status: 'Canceled',
        jobs: workflow.jobs.map((job) => (SETTLED.has(job.status) ? job : stopJob(job))),
      }
    : workflow

export default function ProcessTracker() {
  const [tab, setTab] = useState<Tab>('workflows')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [workflowId, setWorkflowId] = useState(WORKFLOWS[0]!.id)
  const [jobId, setJobId] = useState(JOBS[0]!.id)

  /**
   * Runs and jobs someone stopped, by the id the lists key on. A set rather than a status
   * written back into the fixtures, because the fixtures are module-level and shared with
   * the Playground gallery — a cancel here would otherwise follow you there.
   */
  const [canceled, setCanceled] = useState<ReadonlySet<string>>(() => new Set())
  const cancel = (id: string) => setCanceled((stopped) => new Set(stopped).add(id))

  /**
   * The search and the filters belong to the rail you are looking at, so switching tabs
   * clears them. Carried over, a query that matched a job name would leave the Workflows
   * rail empty and the box holding the word that emptied it — a page that looks broken.
   */
  const switchTo = (next: Tab) => {
    setTab(next)
    setQuery('')
    setFilters(NO_FILTERS)
  }

  /**
   * The fixtures with any cancellation applied — once, here, before anything reads a status.
   *
   * It used to be overlaid at each leaf that drew one, which left the two filter predicates
   * reading the fixture underneath: ticking Canceled emptied the rail however many runs you
   * had stopped, and a stopped run still answered to Failed. Everything below this line now
   * sees one answer, so a status means the same thing to the filter, the rail and the pane.
   */
  const allWorkflows = useMemo(() => WORKFLOWS.map((w) => applyCancel(w, canceled)), [canceled])
  const allJobs = useMemo(
    () => JOBS.map((j) => (canceled.has(j.id) ? stopJob(j) : j)),
    [canceled],
  )
  const byId = <T extends { id: string }>(rows: T[], id: string) => rows.find((r) => r.id === id)

  const workflows = useMemo(
    () =>
      allWorkflows.filter(
        (workflow) =>
          matchesQuery(workflow.name, query) &&
          matchesName(workflow.name, filters) &&
          matchesStatus(workflow.status, filters) &&
          (!filters.type || workflow.type === filters.type),
      ),
    [allWorkflows, query, filters],
  )

  /**
   * What the Workflows rail shows, and whether the query turned out to name a job rather
   * than a run — see `resolveWorkflowQuery`.
   */
  const match = useMemo(() => resolveWorkflowQuery(query, workflows), [query, workflows])

  const jobs = useMemo(
    () =>
      allJobs.filter(
        (job) =>
          (matchesQuery(job.name, query) || matchesId(job.jobId, query)) &&
          matchesName(job.name, filters) &&
          matchesStatus(job.status, filters),
      ),
    [allJobs, query, filters],
  )

  const jobMatch = useMemo(() => resolveJobQuery(query, jobs), [query, jobs])

  // Stable, so picking a row redraws two rows rather than eighteen — see ListRow.
  const selectWorkflow = useCallback((id: string) => setWorkflowId(id), [])
  const selectJob = useCallback((id: string) => setJobId(id), [])

  const onWorkflows = tab === 'workflows'

  // An id match overrides the chosen row: you asked for that run, so that run is the one the
  // rail lists and the pane draws — and where the id was a job's, the card you named is the
  // one that is open. A name search still only narrows, and leaves the selection alone.
  // The resolvers scan the raw fixtures, so an id match is looked up again here rather than
  // used directly — that is what keeps the overlay above the only place it is applied.
  const workflow =
    (match.kind === 'job' || match.kind === 'workflow'
      ? byId(allWorkflows, match.workflow.id)
      : byId(allWorkflows, workflowId)) ?? allWorkflows[0]!
  const openJobId = match.kind === 'job' ? match.job.id : undefined

  const job =
    (jobMatch.kind === 'job' ? byId(allJobs, jobMatch.job.id) : byId(allJobs, jobId)) ??
    allJobs[0]!

  const empty = (kind: WorkflowMatch['kind'] | JobMatch['kind']) =>
    kind === 'none' || kind === 'elsewhere'
  const workflowRows = match.kind === 'rows' ? match.rows : empty(match.kind) ? [] : [workflow]
  const jobRows = jobMatch.kind === 'rows' ? jobMatch.rows : empty(jobMatch.kind) ? [] : [job]
  const rows = onWorkflows ? workflowRows : jobRows

  /**
   * The id the query named on the *other* tab, when this rail came up empty — a job's, or a
   * run's own. An id, not the row it found: the two tabs deal in different things, and all
   * the prompt needs is the id to say back.
   */
  const elsewhere = onWorkflows
    ? match.kind === 'elsewhere'
      ? match.id
      : undefined
    : jobMatch.kind === 'elsewhere'
      ? jobMatch.id
      : undefined

  return (
    <ThemeProvider componentTokens={processTrackerTokens}>
      <div className="flex flex-1 flex-col lg:min-h-0">
        <header
          className="flex shrink-0 flex-wrap items-center justify-between gap-4 px-5 py-5"
          style={{ borderBottom: HAIRLINE }}
        >
          {/* 24/32 in gray[800] — a shade off the gray[700] of the pane heading below it, so
              the page's name sits above the thing it is naming. */}
          <PrimitiveText
            as="h1"
            {...font(FOUNDATION_THEME.font.size.heading.lg)}
            color={colors.gray[800]}
            fontWeight={FOUNDATION_THEME.font.weight[600]}
          >
            Process Tracker
          </PrimitiveText>
          {/* The search reads the rail below it, not the page — but it is the page's one
              input, and on the title's line it has the width to be one. */}
                <Lift shadow={LIFT_XS}>
          {/* Capped so the wider field cannot push the header past the viewport on a narrow
              screen, where it has already wrapped below the title and has less room than
              320 to sit in. */}
          <div style={{ width: SEARCH_WIDTH, maxWidth: '100%' }}>
            <TextInputV2
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search jobs"
              // The placeholder names the case worth naming — a job id, which is the one
              // search here that does something a filter cannot. The label is longer
              // because a screen reader gets no second guess at the field.
              aria-label={
                onWorkflows
                  ? 'Search jobs by ID, or workflows by name or ID'
                  : 'Search jobs by name or ID'
              }
              // SM, not MD: the design's field is 32 tall with 6px of padding
              // above and below its 20px line, and that is SM's padding exactly
              // (TextInputV2.light.tokens.ts:134,144). Every other value — 14/20
              // text, 12px gutters, radius 10 — is the same at both sizes, and MD
              // only adds a px top and bottom.
              size={InputSizeV2.SM}
              // gray[400] because an icon in an input slot takes the placeholder's
              // colour, not the value's — rule 11.
              leftSlot={{
          slot: (
            <MaskIcon
              src={searchIcon}
              size={SLOT_ICON_SIZE}
              color={colors.gray[400]}
            />
          ),
              }}
            />
          </div>
          </Lift>
        </header>

        <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
          <section
            aria-label={onWorkflows ? 'Workflows' : 'Jobs'}
            className="flex shrink-0 flex-col pb-16 lg:min-h-0 lg:w-[var(--rail-width)] lg:overflow-y-auto"
            style={{ '--rail-width': `${RAIL_WIDTH}px` } as CSSProperties}
          >
            {/* Searching a list you have scrolled away from means scrolling back to it, so
                the toolbar stays put and the rows pass under it. The gutters live on this
                element and on the list below rather than on the section: `sticky top-0` pins
                to the scrollport, so on the section they would scroll away with it.

                The fill is the page's own white — rows have to pass behind something, and
                `sticky` draws nothing of its own. */}
            <div
              className="pt-tabs sticky top-0 z-10 flex items-center justify-between gap-2 px-5 pt-5 pb-6"
              // Two values the tab set has no token for, both explained at .pt-tabs in
              // src/index.css: the trigger's line box, which is the body token's own
              // leading, and the lift under the chosen tab's pill.
              style={
                {
                  backgroundColor: colors.gray[0],
                  '--pt-tab-line': `${FOUNDATION_THEME.font.size.body.md.lineHeight}px`,
                  '--pt-tab-lift': LIFT_XS,
                } as CSSProperties
              }
            >
              {/* The tab set *is* the rail's heading: it names the list under it and
                  switches it, where a word above a pair of tabs said the same thing twice. */}
              <TabsV2
                variant={TabsV2Variant.BOXED}
                size={TabsV2Size.MD}
                value={tab}
                onValueChange={(next) => switchTo(next as Tab)}
              >
                {/* Without it the list is width:100% (StyledTabsV2.tsx:30) and the grey
                    track stretches across the toolbar; the root's own width is a token, in
                    processTrackerTokens. */}
                <TabsV2List fitContent>
                  <TabsV2Trigger
                    value="workflows"
                    leftSlot={<MaskIcon src={dataflowIcon} size={TAB_ICON} />}
                  >
                    Workflows
                  </TabsV2Trigger>
                  <TabsV2Trigger value="jobs" leftSlot={<WorkflowIcon size={TAB_ICON} />}>
                    Jobs
                  </TabsV2Trigger>
                </TabsV2List>
              </TabsV2>
              {/* Its own provider: the design gives this one button a lighter label
                  than every other secondary button on the page — see railFilterTokens. */}
              <ThemeProvider componentTokens={railFilterTokens}>
                <RunFiltersButton filters={filters} onChange={setFilters} showType={onWorkflows} />
              </ThemeProvider>
            </div>
            <div className="px-5">
              {rows.length === 0 ? (
                elsewhere ? (
                  /* The job exists — just not on this rail. An empty list would be true and
                     useless; this is the same fact with the way out attached. Primary +
                     inline is Blend's link: primary[600] text, no fill
                     (buttonV2.light.tokens.ts, color.primary.inline). */
                  <ButtonV2
                    buttonType={ButtonV2Type.PRIMARY}
                    subType={ButtonV2SubType.INLINE}
                    size={ButtonV2Size.SMALL}
                    text={`Found ${elsewhere} in ${onWorkflows ? 'Jobs' : 'Workflows'} →`}
                    // The opposite of `switchTo`, which clears: here the query is the whole
                    // point — it identifies the row — so it comes along, and the rail you
                    // land on resolves it to that row and chooses it.
                    onClick={() => setTab(onWorkflows ? 'jobs' : 'workflows')}
                  />
                ) : (
                  // blend-gap: Blend 0.0.37 publishes no EmptyState — it is on GitHub and
                  // not in the package (rule 3) — so one line, which is all this case needs.
                  //
                  // Which line depends on what emptied the rail. One line for both told
                  // someone who had only set a filter that nothing matched “”.
                  <PrimitiveText
                    {...font(FOUNDATION_THEME.font.size.body.md)}
                    color={colors.gray[500]}
                  >
                    {query.trim()
                      ? `Nothing matches “${query.trim()}”.`
                      : 'Nothing matches these filters.'}
                  </PrimitiveText>
                )
              ) : (
                // No gap: the design's rows meet, and the selected one's fill is what marks
                // it out rather than a gap around it.
                <ul className="flex list-none flex-col p-0">
                  {onWorkflows
                    ? workflowRows.map((row) => (
                        <li key={row.id}>
                          <ListRow
                            {...workflowRow(row)}
                            selected={row.id === workflow.id}
                            onSelect={selectWorkflow}
                          />
                        </li>
                      ))
                    : jobRows.map((row) => (
                        <li key={row.id}>
                          <ListRow
                            {...jobRow(row)}
                            selected={row.id === job.id}
                            onSelect={selectJob}
                          />
                        </li>
                      ))}
                </ul>
              )}
            </div>
          </section>

          <div
            // The rule between the columns is `lg:` only: below that they stack, and a line
            // down the left of the pane would be a line down the side of the page.
            className="flex min-w-0 flex-1 flex-col p-8 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-[var(--pane-rule)]"
            style={{ '--pane-rule': colors.gray[200] } as CSSProperties}
          >
            {onWorkflows ? (
              <WorkflowPane
                workflow={workflow}
                openJobId={openJobId}
                onCancel={() => cancel(workflow.id)}
              />
            ) : (
              <JobPane job={job} onCancel={() => cancel(job.id)} />
            )}
          </div>
        </div>
      </div>
    </ThemeProvider>
  )
}
