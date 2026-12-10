/**
 * What the Process Tracker shows — Fee Module nodes 2487:44632 (Workflows) and 2485:42994
 * (Jobs). Demo fixtures, read straight off those frames.
 *
 * Two lists, one shape each: a workflow is a run of a pipeline and holds jobs; a job is one
 * step, and the Jobs tab is every job across every workflow with the workflow forgotten.
 *
 * Three places the frames disagree with themselves, settled here and noted so the design can
 * settle them properly:
 *
 *  - The rail says "5 jobs" beside a workflow the pane draws ten cards for. The count is
 *    derived from `jobs.length` rather than stored, so it cannot drift again.
 *  - The job-card component set is headed "Error" in every failed state it draws — the two
 *    closed variants and the opened one (nodes 2457:33160, :33442, :33181) — and every
 *    instance of it placed on a page overrides that text to "Failed" (2487:45777). The
 *    component and its only usage disagree about what the state is called. The pages are
 *    what was asked for, so: Failed.
 *  - The Jobs tab writes "Dec 03, 2026, 05:15 PM (IST)" and the card writes the same stamp
 *    without the second comma. The card's form is used in both.
 */

import type { Job, RunStatus } from './cards'

/** The one payload every job in the demo carries — node 2457:34562's 29 lines. */
const JOB_PAYLOAD = {
  retry_count: 0,
  retry_interval: 0,
  total_retry_count: 0,
  call_alerts_enabled: false,
  mail_alerts_enabled: false,
  send_call_after_retries: 0,
  send_mail_after_retries: 0,
  mail_alert_every_failure: false,
  call_alert_every_failure: false,
  execution_history: [
    {
      start_time: '2026-12-03 10:38:58.796643007 UTC',
      end_time: '2026-12-03 10:39:01.115141894 UTC',
      status: 'FAILED',
      error:
        'Remote request processing failed, { status: false, message: service failed, Status ' +
        'Code: 500, response text: {"file_uuid":"ac112f53-e4e6-44b5-b4ff-8a4521f4033b",' +
        '"message":"Preprocessing failed for ac112f53-e4e6-44b5-b4ff-8a4521f4033b: Failed ' +
        'due to, Failed due to, Cannot detect file format","status":false}, body: None, ' +
        'http_status_code: 500 }',
    },
  ],
  payload: { file_uuid: 'ac112f53-e4e6-44b5-b4ff-8a4521f4033b' },
  dependency_wrap: null,
  headers: { 'x-tenant-id': 'jt_demotenant0000000000000000000000' },
  retry_type: 'linear',
  retry_multiplier: 0,
  cumulative_retry_minutes: 0,
}

/** Three spaces a level, which is the indent the design's gutter numbers line up with. */
/** Exported so a gallery can draw the same fixture rather than keeping a second copy. */
export const JOB_JSON = JSON.stringify(JOB_PAYLOAD, null, 3)

const PROCESS_TYPE = 'REPORT_CONFIG_TRIGGER'

/**
 * The ids a row shows, which are not the ids React keys it by.
 *
 * Two things have to be true at once. They have to look like the UUIDs the design prints
 * (nodes 2485:43084 and 2487:44692), which means random — counted ids gave every run an
 * address one digit from its neighbour's, which is not what a job id looks like anywhere.
 * And they have to be *stable*: an id you copied, pasted into the search and bookmarked has
 * to still name that job after a reload, which `crypto.randomUUID()` cannot promise.
 *
 * So: a seeded generator. Random-looking, fixed for the life of the build, and drawn from
 * one stream with one set behind it, so no two rows in the module can come out with the
 * same id — the whole point of being able to search for one.
 */
let draws = 0

/**
 * mulberry32's mixing step, used as a hash of a counter: one draw per call, the same
 * sequence every build. Written as a generator factory at first, which was misleading — it
 * was rebuilt and thrown away per draw, so the state its shape implied never advanced.
 */
const nextRandom = () => {
  const seed = (draws++ + 0x6d2b79f5) | 0
  let drawn = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  drawn = (drawn + Math.imul(drawn ^ (drawn >>> 7), 61 | drawn)) ^ drawn
  return ((drawn ^ (drawn >>> 14)) >>> 0) / 4294967296
}

const hex = (length: number) =>
  Array.from({ length }, () => Math.floor(nextRandom() * 16).toString(16)).join('')

/** Every id handed out, so a repeat is redrawn rather than shipped. */
const issued = new Set<string>()

const uniqueId = (groups: number[]) => {
  for (;;) {
    const id = groups.map(hex).join('-')
    if (!issued.has(id)) {
      issued.add(id)
      return id
    }
  }
}

/** 8-4-4-4-12, the shape the design's Job ID is written in. */
const displayId = () => uniqueId([8, 4, 4, 4, 12])

/** 10-4-4-12 — the design's workflow id is written with a longer first group. */
const workflowDisplayId = () => uniqueId([10, 4, 4, 12])

/**
 * Who settles a run — drawn per job rather than fixed, because the Jobs rail now leads with
 * it ("Razorpay · Alerts Execute") and eighteen rows that all said the same name would be
 * eighteen rows of prefix carrying nothing.
 *
 * From the same seeded stream as the ids above, so it is stable for the life of the build:
 * a rail that reshuffled its own row titles on reload would make the page impossible to
 * talk about.
 */
const PAYMENT_ENTITIES = ['Razorpay', 'PayU', 'Stripe', 'Airwallex', 'Cashfree'] as const

const pickEntity = (from: readonly string[] = PAYMENT_ENTITIES) =>
  from[Math.floor(nextRandom() * from.length)]!

/**
 * A job that joined another names both — the design's own detail row lists two for a
 * dependent job and one otherwise (node 2457:34562). The second is drawn from the rest, so
 * no row ever reads "PayU, PayU".
 */
const pickEntities = (joined: boolean) => {
  const first = pickEntity()
  return joined ? `${first}, ${pickEntity(PAYMENT_ENTITIES.filter((e) => e !== first))}` : first
}

type JobSeed = {
  name: string
  status: RunStatus
  /** The job this one joined — the neutral tag beside the status. */
  dependency?: string
}

const job = (seed: JobSeed, at: number, prefix: string): Job => ({
  id: `${prefix}-${at}`,
  jobId: displayId(),
  name: seed.name,
  processType: PROCESS_TYPE,
  status: seed.status,
  dependency: seed.dependency,
  paymentEntity: pickEntities(Boolean(seed.dependency)),
  scheduledDate: 'Dec 03, 2026 05:15 PM (IST)',
  createdOn: 'Nov 11, 2026 12:32 PM (IST)',
  json: JOB_JSON,
})

/** The pipeline a workflow belongs to — the middle word of a rail row's grey line. */
export type WorkflowType = 'Clearing' | 'Settlement' | 'Recon'

export const WORKFLOW_TYPES: WorkflowType[] = ['Clearing', 'Settlement', 'Recon']

export type Workflow = {
  id: string
  /** "MC · ICICI · USA" — scheme, bank, country. */
  name: string
  type: WorkflowType
  status: RunStatus
  /** The rail's date, as the design writes it. */
  date: string
  /** The pane's own, longer date. */
  dateCreated: string
  workflowId: string
  jobs: Job[]
}

/**
 * The ten jobs node 2487:46810 draws for the selected workflow — the frame that opens one of
 * them. The seven-card frame (2487:44632) is this list with the three report formats closed
 * up; one list, because they are the same run.
 */
const CLEARING_JOBS: JobSeed[] = [
  { name: 'Transformer', status: 'Failed' },
  { name: 'Gateway Data Fetch', status: 'Failed', dependency: 'Transformer' },
  { name: 'Share Report', status: 'Completed' },
  { name: 'Generate Report', status: 'In Progress' },
  { name: 'PDF', status: 'In Progress', dependency: 'Generate Report' },
  { name: 'CSV', status: 'In Progress', dependency: 'Generate Report' },
  { name: 'XLSX', status: 'In Progress', dependency: 'Generate Report' },
  { name: 'Alerts Execute', status: 'Needs Review' },
  { name: 'Report Config Trigger', status: 'Waiting' },
  { name: 'Pre-Processor', status: 'In Queue' },
]

/**
 * A shorter run, for the rows that are not the one the design opens — so picking a second
 * workflow shows a different pane rather than the same ten cards again.
 */
const SETTLEMENT_JOBS: JobSeed[] = [
  { name: 'Pre-Recon', status: 'Completed' },
  { name: 'Staging Validation', status: 'In Progress', dependency: 'Pre-Recon' },
  { name: 'Settlement Schedule', status: 'In Queue' },
  { name: 'Alerts Dispatch', status: 'Waiting' },
]

const RECON_JOBS: JobSeed[] = [
  { name: 'SFTP Pull', status: 'Completed' },
  { name: 'Chunked Analytics', status: 'Completed', dependency: 'SFTP Pull' },
  { name: 'Aggregated Recon Reports', status: 'In Progress' },
  { name: 'Custom Reports', status: 'In Queue' },
  { name: 'SFTP Push', status: 'Waiting' },
]

const JOBS_FOR: Record<WorkflowType, JobSeed[]> = {
  Clearing: CLEARING_JOBS,
  Settlement: SETTLEMENT_JOBS,
  Recon: RECON_JOBS,
}

/** The rail, row for row (node 2487:45435). */
const WORKFLOW_SEED: [name: string, type: WorkflowType, status: RunStatus][] = [
  ['MC · ICICI · USA', 'Clearing', 'Failed'],
  ['UPI · YES · PAK', 'Recon', 'Ready'],
  ['RP · HDFC · IND', 'Clearing', 'Failed'],
  ['MC · ICICI · USA', 'Settlement', 'In Progress'],
  ['UPI · YES · PAK', 'Settlement', 'In Progress'],
  ['AMX · ICICI · UK', 'Settlement', 'In Progress'],
  ['AMX · BOI · USA', 'Clearing', 'Waiting'],
  ['RP · HDFC · IND', 'Clearing', 'In Queue'],
  ['MC · BOI · UK', 'Clearing', 'In Queue'],
  ['AMX · ICICI · UK', 'Clearing', 'Completed'],
  ['RP · HDFC · AUS', 'Clearing', 'Completed'],
  ['MC · BOI · UK', 'Clearing', 'Completed'],
  ['AMX · ICICI · UK', 'Clearing', 'Completed'],
  ['MC · ICICI · USA', 'Clearing', 'Completed'],
  ['AMX · BOI · USA', 'Clearing', 'Completed'],
  ['MC · BOI · UK', 'Clearing', 'Completed'],
  ['RP · HDFC · AUS', 'Clearing', 'Completed'],
  ['AMX · BOI · USA', 'Clearing', 'Completed'],
]

export const WORKFLOWS: Workflow[] = WORKFLOW_SEED.map(([name, type, status], at) => ({
  id: `wf-${at}`,
  name,
  type,
  status,
  date: '28-08-2026',
  dateCreated: '12/05/2026',
  workflowId: workflowDisplayId(),
  jobs: JOBS_FOR[type].map((seed, index) => job(seed, index, `wf-${at}`)),
}))

/** The Jobs rail, row for row (node 2485:43025). */
const JOB_SEED: [name: string, status: RunStatus][] = [
  ['Alerts Execute', 'Failed'],
  ['SFTP Push', 'Ready'],
  ['Chunked Analytics', 'Failed'],
  ['Report Config Trigger', 'In Progress'],
  ['Transformer', 'In Progress'],
  ['Aggregated Recon Reports', 'In Progress'],
  ['Staging Validation', 'Waiting'],
  ['Pre-Recon', 'In Queue'],
  ['Reports ETL', 'In Queue'],
  ['Alerts Dispatch', 'Completed'],
  ['Settlement Schedule', 'Completed'],
  ['Miscellaneous Exception', 'Completed'],
  ['Gateway Data Fetch', 'Completed'],
  ['SFTP Pull', 'Completed'],
  ['Custom Reports', 'Completed'],
  ['Pre-Processor', 'Completed'],
  ['Share Report', 'Completed'],
  ['Generate Report', 'Completed'],
]

/** A Jobs-rail row: a job plus the date that rail prints. */
export type StandaloneJob = Job & { date: string }

export const JOBS: StandaloneJob[] = JOB_SEED.map(([name, status], at) => ({
  ...job({ name, status }, at, 'job'),
  // Every job in the design's rail carries the same date; the detail pane's stamps are the
  // ones that differ, and those are on the job itself.
  date: '28-08-2026',
  id: `job-${at}`,
}))

/** Every status either rail can show, in the order the design's rows run. */
export const STATUSES: RunStatus[] = [
  'Failed',
  'Ready',
  'In Progress',
  'Needs Review',
  'Completed',
  'In Queue',
  'Waiting',
  // Last, and after the frames' seven, because nothing starts in it — a run only reaches it
  // by someone stopping it from the pane's menu.
  'Canceled',
]

export type Filters = {
  statuses: RunStatus[]
  /** `undefined` is every type — only the Workflows tab offers it. */
  type?: WorkflowType
  /**
   * A name to narrow to. It lives in the panel rather than in the field at the top of the
   * page because those are two different questions: the field asks "take me to this id",
   * and this asks "show me only these" — one navigates, one stays on until you clear it,
   * and the count beside the button is what says it is still on.
   */
  name?: string
}

export const NO_FILTERS: Filters = { statuses: [] }

export const activeFilterCount = (filters: Filters) =>
  (filters.statuses.length > 0 ? 1 : 0) +
  (filters.type ? 1 : 0) +
  (filters.name?.trim() ? 1 : 0)

export const matchesQuery = (title: string, query: string) =>
  title.toLowerCase().includes(query.trim().toLowerCase())

export const matchesStatus = (status: RunStatus, filters: Filters) =>
  filters.statuses.length === 0 || filters.statuses.includes(status)

export const matchesName = (name: string, filters: Filters) =>
  !filters.name?.trim() || matchesQuery(name, filters.name)

/**
 * How much of an id counts as asking for it.
 *
 * These are 36-character UUIDs; nobody types one whole, and everybody pastes a fragment. So
 * an id matches on a substring, like a name does — but only past four characters, because
 * "3" is not a question and answering it with whichever job happened to be first would be
 * worse than answering nothing.
 */
const ID_FRAGMENT_MIN = 4

export const matchesId = (id: string, query: string) => {
  const term = query.trim()
  return term.length >= ID_FRAGMENT_MIN && id.toLowerCase().includes(term.toLowerCase())
}

/**
 * What the Workflows rail's search found.
 *
 * Four answers rather than a filtered list, because a job id is a different question from a
 * workflow name: it names one row inside one run, and the useful response is to open it, not
 * to empty the rail. The last two are the cases a plain filter had no way to say — the job
 * is in a run (go there), or it is a job this page holds but no run does (offer the tab that
 * does).
 */
/**
 * A rail row's props, built from whichever shape the tab lists.
 *
 * Here rather than at each `<ListRow>` so a gallery drawing the same rows cannot drift from
 * the page it mirrors — which is exactly what happened when both sides built the props by
 * hand: one wrote "10 jobs" unpluralised, and titled a job row without the entity that owns
 * it. One mapper per shape, and the two cannot disagree again.
 */
export type RailRow = { id: string; title: string; meta: string[]; status: RunStatus }

export const workflowRow = (workflow: Workflow): RailRow => ({
  id: workflow.id,
  title: workflow.name,
  meta: [
    workflow.date,
    workflow.type,
    `${workflow.jobs.length} ${workflow.jobs.length === 1 ? 'job' : 'jobs'}`,
  ],
  status: workflow.status,
})

/** The entity that owns the run, then the step — "Transformer" says what it does, not whose. */
export const jobRow = (job: StandaloneJob): RailRow => ({
  id: job.id,
  title: `${job.paymentEntity} · ${job.name}`,
  meta: [job.date],
  status: job.status,
})

export type WorkflowMatch =
  /** Names, or a fragment several runs answer to. The rail lists these. */
  | { kind: 'rows'; rows: Workflow[] }
  /** A workflow id that names exactly one run: show it. */
  | { kind: 'workflow'; workflow: Workflow }
  /** A job id one of the runs holds: show that run with that job open. */
  | { kind: 'job'; workflow: Workflow; job: Job }
  /** An id no run holds, but the Jobs tab does. Carries the id so the prompt can name it. */
  | { kind: 'elsewhere'; id: string }
  | { kind: 'none' }

/**
 * `rows` is what the name search and the filters already left. An id is only tried once that
 * comes back empty, so typing a name still behaves exactly as it did.
 *
 * An id match ignores the filters on purpose: a filter narrows a list you are browsing, and
 * an id is not browsing. Having asked for one row by name, "no results" because its status
 * is unticked three panels away is a dead end with nothing on screen explaining it.
 */
export function resolveWorkflowQuery(query: string, rows: Workflow[]): WorkflowMatch {
  const term = query.trim()
  if (term.length === 0 || rows.length > 0) return { kind: 'rows', rows }

  // One run, so go to it — searching an id is asking for a row, not narrowing a list, and
  // leaving the pane on whatever was selected before answers a different question. Several
  // runs means the fragment was too short to be an answer, so it narrows the rail instead.
  const byWorkflowId = WORKFLOWS.filter((workflow) => matchesId(workflow.workflowId, term))
  if (byWorkflowId.length === 1) return { kind: 'workflow', workflow: byWorkflowId[0]! }
  if (byWorkflowId.length > 1) return { kind: 'rows', rows: byWorkflowId }

  for (const workflow of WORKFLOWS) {
    const job = workflow.jobs.find((candidate) => matchesId(candidate.jobId, term))
    if (job) return { kind: 'job', workflow, job }
  }

  const elsewhere = JOBS.find((candidate) => matchesId(candidate.jobId, term))
  if (elsewhere) return { kind: 'elsewhere', id: elsewhere.jobId }

  return { kind: 'none' }
}

/**
 * The Jobs rail's half of the same question, and the way back.
 *
 * Symmetric with `resolveWorkflowQuery` on purpose: an id names one row wherever you typed
 * it, so both rails answer it the same way — go to the row, or say which tab has it. Without
 * the second half, pasting a run's job id into this rail is the dead end the first half
 * exists to prevent, just facing the other way.
 */
export type JobMatch =
  | { kind: 'rows'; rows: StandaloneJob[] }
  /** An id that names exactly one of these jobs: show it. */
  | { kind: 'job'; job: StandaloneJob }
  /** An id this rail does not hold, but the Workflows tab does — a job's or a run's own. */
  | { kind: 'elsewhere'; id: string }
  | { kind: 'none' }

export function resolveJobQuery(query: string, rows: StandaloneJob[]): JobMatch {
  const term = query.trim()
  if (term.length === 0) return { kind: 'rows', rows }

  // By id and alone — so it was asked for, not browsed to. A name that happens to match one
  // row is still a name, and narrowing to it without choosing it is the right answer there.
  const only = rows.length === 1 ? rows[0]! : undefined
  if (only && matchesId(only.jobId, term)) return { kind: 'job', job: only }
  if (rows.length > 0) return { kind: 'rows', rows }

  for (const workflow of WORKFLOWS) {
    const job = workflow.jobs.find((candidate) => matchesId(candidate.jobId, term))
    if (job) return { kind: 'elsewhere', id: job.jobId }
  }

  // And the runs' own ids. This rail lists jobs, so a workflow id is never one of its rows —
  // but it is still an id the module knows, and the other tab answers it. Without this, the
  // one kind of id you cannot paste into this field is the kind the other rail is made of,
  // which is exactly the dead end the prompt exists to prevent.
  const run = WORKFLOWS.find((candidate) => matchesId(candidate.workflowId, term))
  if (run) return { kind: 'elsewhere', id: run.workflowId }

  return { kind: 'none' }
}
