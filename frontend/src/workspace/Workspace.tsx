import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Activity, CalendarClock, ClipboardList, Droplet, HeartPulse, House, LogOut, Plus, ShieldCheck, UserRound } from 'lucide-react'
import { DonationWindowCard } from '../animation/shared/components/DonationWindowCard'
import { UrgencyBloodBag } from '../animation/shared/components/UrgencyBloodBag'
import { Logo } from '../shared/bloodmatcher/components/BloodmatcherLogo'
import { AvailabilitySwitch } from '../shared/bloodmatcher/components/donor/AvailabilitySwitch'
import { DonorProfileForm } from '../shared/bloodmatcher/components/donor/ProfileForm'
import { RequestForm } from '../shared/bloodmatcher/components/hospital/RequestForm'
import { ApiError } from '../shared/bloodmatcher/lib/api'
import { bloodLabel, STATUS_LABEL, URGENCY_LABEL } from '../shared/bloodmatcher/lib/blood'
import { clearSession, readSession, type Role } from '../shared/bloodmatcher/lib/session'
import { type BloodRequest } from '../shared/bloodmatcher/lib/hospitalApi'
import type { DonorAlert } from '../shared/bloodmatcher/lib/donorApi'
import { createPreview, live } from './data'
import { WorkspaceFilter } from './WorkspaceFilter'
import { NotificationBell } from './NotificationBell'
import './workspace.css'

const routes = {
  donor: [['', 'Overview', House], ['alerts', 'Alerts', Droplet], ['profile', 'Profile', UserRound]],
  hospital: [['', 'Overview', House], ['requests', 'Requests', ClipboardList], ['new', 'New request', Plus], ['confirm', 'Confirm donation', HeartPulse]],
  admin: [['', 'Overview', House], ['verify', 'Verify hospital', ShieldCheck]],
} as const

const previewData = import.meta.env.DEV ? createPreview() : null
const date = (value?: string) => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Unavailable'
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.'
const validId = (id: string) => /^[1-9][0-9]{0,18}$/.test(id)

function useRead<T>(read: () => Promise<T>, key: string, expired: (error: unknown) => boolean,
  { enabled = true, pollMs = 0 } = {}) {
  const [value, setValue] = useState<T>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let active = true
    let loading = false
    setBusy(true)
    setError('')
    async function load(background = false) {
      if (loading || (background && document.hidden)) return
      loading = true
      try {
        const data = await read()
        if (active) {
          setValue(data)
          setError('')
        }
      } catch (err) {
        if (active && !expired(err) && !background) setError(message(err))
      } finally {
        loading = false
        if (active && !background) setBusy(false)
      }
    }
    void load()
    const poll = () => { void load(true) }
    const timer = pollMs ? window.setInterval(poll, pollMs) : undefined
    if (pollMs) document.addEventListener('visibilitychange', poll)
    return () => {
      active = false
      if (timer !== undefined) window.clearInterval(timer)
      if (pollMs) document.removeEventListener('visibilitychange', poll)
    }
  }, [key, revision, enabled, pollMs])
  return { value, setValue, error, busy, refresh: () => setRevision((n) => n + 1) }
}

type ReadState = { busy: boolean; error: string; refresh: () => void }
function Result({ state, children, keepVisible = false }: { state: ReadState; children: ReactNode; keepVisible?: boolean }) {
  if (state.busy && !keepVisible) return <div className="ws-card ws-state" role="status">Loading…</div>
  if (state.error) return <div className="ws-card ws-state" role="alert"><p>{state.error}</p><button className="ws-secondary" onClick={state.refresh}>Try again</button></div>
  return <>{children}</>
}

function Empty({ title, children }: { title: string; children: ReactNode }) {
  return <section className="ws-card ws-state"><HeartPulse aria-hidden="true" /><h2>{title}</h2><p>{children}</p></section>
}

function ConfirmationDialog({ title, children, action, dismissLabel = 'Go back', onDismiss, onConfirm }: {
  title: string
  children: ReactNode
  action: string
  dismissLabel?: string
  onDismiss: () => void
  onConfirm: () => void
}) {
  const heading = useId()
  const description = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const safeAction = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    safeAction.current?.focus()
    return () => { if (element.open) element.close() }
  }, [])

  function close(next: () => void) {
    dialog.current?.close()
    next()
  }

  return <dialog ref={dialog} className="ws-confirmation" aria-labelledby={heading} aria-describedby={description}
    onCancel={(event) => { event.preventDefault(); close(onDismiss) }}>
    <h2 id={heading}>{title}</h2>
    <p id={description}>{children}</p>
    <div className="ws-actions">
      <button type="button" ref={safeAction} className="ws-secondary" onClick={() => close(onDismiss)}>{dismissLabel}</button>
      <button type="button" className="ws-primary" onClick={() => close(onConfirm)}>{action}</button>
    </div>
  </dialog>
}

type AreaProps = { page: string; id: string; base: string; data: typeof live; preview: boolean; expired: (e: unknown) => boolean }

export function Workspace({ role, preview, path }: { role: Role; preview: boolean; path: string }) {
  const location = useLocation()
  const go = useNavigate()
  const reduced = useReducedMotion()
  const focus = useRef<HTMLElement>(null)
  const [signedOut, setSignedOut] = useState(false)
  const [receipt, setReceipt] = useState('')
  const base = (preview ? '/preview/' : '/') + role
  const [page = '', id = '', ...tail] = path.slice(base.length).split('/').filter(Boolean)
  const session = readSession()
  const title = routes[role].find(([path]) => path === page)?.[1] ?? 'Workspace'
  const detail = id && (role === 'donor' && page === 'alerts' || role === 'hospital' && page === 'requests')
  const validRoute = Boolean(routes[role].some(([path]) => path === page) && (!id || detail && validId(id)) && !tail.length)
  useEffect(() => { focus.current?.focus(); window.scrollTo(0, 0) }, [location.pathname])
  function expired(error: unknown) {
    if (error instanceof ApiError && error.status === 401 && !preview) {
      setSignedOut(true)
      return true
    }
    return false
  }
  const access = !preview && (signedOut ? 'Your session has ended' : !session ? 'Sign in to continue' : session.role !== role ? 'This workspace is for a different role' : '')
  const props = { page, id, base, data: preview && previewData ? previewData : live, preview, expired }
  const donorAlerts = useRead(props.data.donor.alerts, `alerts:${base}:${session?.email ?? ''}`, expired, {
    enabled: role === 'donor' && !access && validRoute,
    pollMs: 15000,
  })

  return <div className="workspace">
    <a className="ws-skip" href="#workspace-content" onClick={(event) => { event.preventDefault(); focus.current?.focus() }}>Skip to content</a>
    <aside className="ws-side">
      <Link className="ws-brand" to="/" aria-label="BloodMatcher home"><Logo tone="dark" size={34} /></Link>
      <nav aria-label={`${role} workspace`}>
        {routes[role].map(([path, label, Icon]) => <NavLink key={path} end={!path} to={path ? `${base}/${path}` : base}>
          <Icon size={19} aria-hidden="true" /><span>{label}</span>
        </NavLink>)}
      </nav>
      <div className="ws-side-bottom">
        {!preview && session && <button onClick={() => { clearSession(); go('/login', { replace: true }) }}><LogOut size={17} aria-hidden="true" /> Sign out</button>}
      </div>
    </aside>
    <div className="ws-body">
      <header className="ws-top">
        <span className="ws-role"><Activity size={16} aria-hidden="true" /> {role} workspace</span>
        {preview ? <nav aria-label="Preview roles" className="ws-preview"><span>Preview</span>
          {(['donor', 'hospital', 'admin'] as const).map((name) => <NavLink key={name} to={`/preview/${name}`}>{name}</NavLink>)}
        </nav> : null}
        <span className="ws-top-right">
          {!preview && <span className="ws-account">{session?.email}</span>}
          {role === 'donor' && !access && <NotificationBell email={session?.email ?? 'preview'} base={base} alerts={donorAlerts.value} />}
        </span>
      </header>
      <main id="workspace-content" ref={focus} tabIndex={-1} className="ws-main">
        <motion.div key={location.pathname} initial={reduced ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .2 }}>
          <h1>{access || (detail ? role === 'donor' ? 'Alert details' : 'Request details' : title)}</h1>
          {access ? <div className="ws-card ws-state"><Link className="ws-primary" to={session && !signedOut ? `/${session.role}` : '/login'}>{session && !signedOut ? 'Open my workspace' : 'Sign in'}</Link></div>
            : !validRoute ? <Empty title="Page unavailable"><Link to={base}>Return to overview</Link></Empty>
            : role === 'donor' ? <Donor {...props} alerts={donorAlerts} receipt={receipt} setReceipt={setReceipt} />
            : role === 'hospital' ? <Hospital {...props} /> : <Admin {...props} />}
        </motion.div>
      </main>
    </div>
  </div>
}

function Donor({ page, id, base, data, expired, alerts, receipt, setReceipt }: AreaProps & {
  alerts: ReturnType<typeof useRead<DonorAlert[]>>
  receipt: string
  setReceipt: (text: string) => void
}) {
  const go = useNavigate()
  const location = useLocation()
  const profile = useRead(data.donor.profile, 'profile', expired)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  const urgency = new URLSearchParams(location.search).get('urgency') ?? ''
  const sorted = [...(alerts.value ?? [])].sort((a,b) => ['CRITICAL','URGENT','NORMAL'].indexOf(a.urgency) - ['CRITICAL','URGENT','NORMAL'].indexOf(b.urgency) || (a.deadline ?? '').localeCompare(b.deadline ?? ''))
  const alert = sorted.find((item) => String(item.responseId) === id)
  const inbox = `${base}/alerts`
  async function respond(response: 'ACCEPTED' | 'DECLINED') {
    if (!alert || pending) return
    setError('')
    setPending(true)
    try {
      await data.donor.respond(alert.requestId, response)
      alerts.setValue((items) => items?.filter((item) => item.responseId !== alert.responseId))
      alerts.refresh()
      setReceipt(response === 'ACCEPTED' ? `Response accepted for ${alert.hospitalName}.` : `Response declined for ${alert.hospitalName}.`)
      go(inbox + location.search)
    } catch (err) {
      if (!expired(err)) setError(message(err))
    } finally { setPending(false) }
  }
  if (page === 'profile') return <Result state={profile}>{profile.value && <div className="ws-grid">
    <div className="ws-card"><DonorProfileForm profile={profile.value} api={data.donor} onAuthFailed={expired} onSaved={(value) => { profile.setValue(value); setSaved(true) }} />{saved && <p role="status">Profile saved.</p>}</div>
    <div className="ws-card"><h2>Availability</h2><AvailabilitySwitch available={profile.value.available} lastDonationDate={profile.value.lastDonationAt} api={data.donor} onChanged={profile.setValue} onAuthFailed={expired} /></div>
  </div>}</Result>
  if (id) return <><Link className="ws-back" to={inbox + location.search}>Back to alerts</Link><Result state={alerts}>{alert ?
    <section className="ws-card ws-feature">
      <div><span className="ws-tag">{bloodLabel(alert.bloodType)} · {alert.units} {alert.units === 1 ? 'unit' : 'units'}</span>
        <h2>{alert.hospitalName}</h2><p>{alert.hospitalCity}</p><p>Respond by <strong>{date(alert.deadline)}</strong></p>
        <div className="ws-actions"><button className="ws-primary" disabled={pending} onClick={() => respond('ACCEPTED')}>Accept request</button><button className="ws-secondary" disabled={pending} onClick={() => respond('DECLINED')}>Decline</button></div>
        {pending && <p role="status">Saving your response…</p>}{error && <p className="ws-error" role="alert">{error}</p>}
      </div><UrgencyBloodBag urgency={alert.urgency} size="lg" emphasize />
    </section> : <Empty title="Alert unavailable">This alert may have been answered or is no longer in your inbox.</Empty>}</Result></>
  if (page === 'alerts') {
    const items = sorted.filter((item) => !urgency || item.urgency === urgency)
    return <>{receipt && <p role="status" className="ws-notice">{receipt} <button className="ws-text" onClick={() => setReceipt('')}>Dismiss</button></p>}
      <div className="ws-toolbar"><WorkspaceFilter label="Urgency" value={urgency}
        options={ [['', 'All levels'], ...Object.entries(URGENCY_LABEL)] }
        onChange={(value) => go(value ? `${inbox}?urgency=${value}` : inbox, { replace: true })} />
        <button className="ws-secondary" disabled={alerts.busy} onClick={alerts.refresh}>Refresh</button>
      </div>
      <Result state={alerts}>{items.length ? <ul className="ws-list">{items.map((item) => <li key={item.responseId}>
        <Link to={`${inbox}/${item.responseId}${location.search}`}><span className="ws-type">{bloodLabel(item.bloodType)}</span><span><strong>{item.hospitalName}</strong><small>{item.hospitalCity} · {date(item.deadline)}</small></span><span className={`ws-tag ws-${item.urgency.toLowerCase()}`}>{URGENCY_LABEL[item.urgency]}</span></Link>
      </li>)}</ul> : <Empty title={urgency ? 'No alerts at this urgency' : 'Your inbox is clear'}>New requests matched to you will appear here.</Empty>}</Result>
    </>
  }
  const next = sorted[0]
  return <><div className="ws-grid"><Result state={profile}>{profile.value && <>
    <div className="ws-card ws-welcome"><span className="ws-tag">{bloodLabel(profile.value.bloodType)} donor</span><h2>Welcome, {profile.value.fullName.split(' ')[0]}</h2><AvailabilitySwitch available={profile.value.available} lastDonationDate={profile.value.lastDonationAt} api={data.donor} onChanged={profile.setValue} onAuthFailed={expired} /></div>
    <DonationWindowCard lastDonationDate={profile.value.lastDonationAt} available={profile.value.available} />
  </>}</Result></div>
    <section aria-labelledby="ws-incoming">
      <div className="ws-section-head"><h2 id="ws-incoming">Incoming requests</h2>{alerts.value && <span className="ws-tag">{sorted.length} awaiting response</span>}</div>
      <Result state={alerts}>{next ?
        <article className="ws-callout ws-callout-donor">
          <div className="ws-callout-copy">
            <span className="ws-type">{bloodLabel(next.bloodType)}</span>
            <h3>{next.hospitalName}</h3>
            <p>{next.hospitalCity} · {next.units} {next.units === 1 ? 'unit' : 'units'} requested</p>
            <p className="ws-icon-line"><CalendarClock size={17} aria-hidden="true" /> Respond by <strong>{date(next.deadline)}</strong></p>
            <div className="ws-actions"><Link className="ws-primary" to={`${inbox}/${next.responseId}`}>Review alert</Link><Link className="ws-back" to={inbox}>View inbox</Link></div>
          </div>
          <div className="ws-orbit"><UrgencyBloodBag urgency={next.urgency} size="lg" emphasize /></div>
        </article> : <Empty title="No incoming requests">New matches will appear in your alert inbox.</Empty>}</Result>
    </section>
  </>
}

function Hospital(props: AreaProps) {
  const { page, id, base, data, expired } = props
  const go = useNavigate()
  if (page === 'new') return <div className="ws-card ws-form"><RequestForm api={data.hospital} onAuthFailed={expired} onCreated={(request) => go(`${base}/requests/${request.id}`)} onCancel={() => go(`${base}/requests`)} /></div>
  if (page === 'confirm') return <HospitalDonations {...props} />
  if (id) return <HospitalDetail {...props} />
  return page === 'requests' ? <HospitalList {...props} /> : <HospitalOverview {...props} />
}

function HospitalOverview({ base, data, expired }: AreaProps) {
  const list = useRead(data.hospital.requests, 'overview', expired)
  const open = (list.value ?? []).filter((request) => request.status === 'OPEN')
  const upcoming = [...open].filter((request) => request.deadline).sort((a, b) => Date.parse(a.deadline!) - Date.parse(b.deadline!))[0]

  return <>
    <section className="ws-callout ws-callout-hospital">
      <div className="ws-callout-copy">
        <h2>Coordinate blood requests</h2>
        <p>Open a new request to start matching nearby donors, or confirm a completed donation.</p>
        <div className="ws-actions"><Link className="ws-primary" to={`${base}/new`}>New request</Link><Link className="ws-secondary" to={`${base}/confirm`}>Confirm donation</Link></div>
      </div>
      <div className="ws-orbit" aria-hidden="true"><HeartPulse size={50} strokeWidth={1.5} /></div>
    </section>
    <div className="ws-section-head"><h2>Request activity</h2><Link className="ws-back" to={`${base}/requests`}>View all requests</Link></div>
    <Result state={list}>
      <div className="ws-grid ws-overview-stats">
        <section className="ws-card">
          <Activity size={23} aria-hidden="true" />
          <h3>Open requests</h3>
          <strong>{open.length}</strong>
        </section>
        <section className="ws-card">
          <CalendarClock size={23} aria-hidden="true" />
          <h3>Next deadline</h3>
          {upcoming ? <><strong className="ws-deadline">{date(upcoming.deadline)}</strong><p><Link className="ws-back" to={`${base}/requests/${upcoming.id}`}>{bloodLabel(upcoming.bloodType)} request · {URGENCY_LABEL[upcoming.urgency]}</Link></p></>
            : <p>No upcoming deadline.</p>}
        </section>
      </div>
    </Result>
  </>
}

function RequestRow({ request, to }: { request: BloodRequest; to: string }) {
  return <li><Link to={to}>
    <span className="ws-type">{bloodLabel(request.bloodType)}</span>
    <span><strong>{request.units} {request.units === 1 ? 'unit' : 'units'} requested</strong><small>{URGENCY_LABEL[request.urgency]} · {date(request.createdAt)}</small></span>
    <span className={`ws-tag ws-status-${request.status.toLowerCase()}`}>{STATUS_LABEL[request.status]}</span>
  </Link></li>
}

function HospitalList({ base, data, expired }: AreaProps) {
  const go = useNavigate()
  const location = useLocation()
  const list = useRead(data.hospital.requests, 'requests', expired)
  const status = new URLSearchParams(location.search).get('status') ?? ''
  const items = (list.value ?? []).filter((request) => !status || request.status === status)
  const requests = `${base}/requests`
  return <>
    <div className="ws-section-head"><h2>Your hospital’s requests</h2><Link className="ws-primary" to={`${base}/new`}>New request</Link></div>
    <div className="ws-toolbar"><WorkspaceFilter label="Status" value={status}
      options={ [['', 'All statuses'], ...Object.entries(STATUS_LABEL)] }
      onChange={(value) => go(value ? `${requests}?status=${value}` : requests, { replace: true })} />
      <button className="ws-secondary" disabled={list.busy} onClick={list.refresh}>Refresh</button>
    </div>
    <Result state={list}>{items.length ? <ul className="ws-list">{items.map((request) => <RequestRow key={request.id} request={request} to={`${requests}/${request.id}${location.search}`} />)}</ul>
      : <Empty title={status ? 'No requests match this status' : 'No requests yet'}>{status ? 'Choose another status to see more requests.' : 'Create a request to start matching donors.'}</Empty>}</Result>
  </>
}

function HospitalDetail({ id, base, data, expired }: AreaProps) {
  const location = useLocation()
  const item = useRead(() => data.request(id), id, expired)
  const [sending, setSending] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const reduced = useReducedMotion()
  const request = item.value
  async function cancel() {
    if (sending || request?.status !== 'OPEN') return
    setConfirmCancel(false)
    setSending(true)
    setError('')
    try {
      item.setValue(await data.hospital.setStatus(id, 'CANCELLED'))
      setFeedback('Request canceled.')
    } catch (err) {
      if (!expired(err)) setError(message(err))
    } finally { setSending(false) }
  }
  return <><Link className="ws-back" to={`${base}/requests${location.search}`}>Back to requests</Link><Result state={item} keepVisible={Boolean(request)}>{request && <>
    <section className="ws-card ws-feature"><div><span className="ws-tag">{STATUS_LABEL[request.status]}</span><h2>{bloodLabel(request.bloodType)} request</h2>
      <p>{request.units} {request.units === 1 ? 'unit' : 'units'} requested · Created {date(request.createdAt)}</p><p>Deadline <strong>{date(request.deadline)}</strong></p>
      <div className="ws-actions"><button className="ws-secondary" disabled={sending || item.busy} onClick={item.refresh}>{item.busy ? 'Refreshing…' : 'Refresh request'}</button>{request.status === 'OPEN' && <button className="ws-danger" disabled={sending || item.busy} onClick={() => setConfirmCancel(true)}>{sending ? 'Canceling…' : 'Cancel request'}</button>}</div>
      {feedback && <p role="status">{feedback}</p>}{error && <p role="alert" className="ws-error">{error}</p>}
    </div><UrgencyBloodBag urgency={request.urgency} size="lg" emphasize /></section>
    <section className="ws-card ws-radius"><h2>Search radius</h2><p>{request.currentRadiusKm != null ? `Last reported radius: ${request.currentRadiusKm} km` : 'Radius unavailable'}</p>
      <ol aria-label="Search radius steps">{[5,15,30,60].map((step) => <motion.li key={step} aria-current={step === request.currentRadiusKm ? 'step' : undefined} animate={{ opacity: request.currentRadiusKm != null && step <= request.currentRadiusKm ? 1 : .64 }} transition={{ duration: reduced ? 0 : .22 }}>{step} km</motion.li>)}</ol>
    </section>
    <HospitalDonations id={id} data={data} expired={expired} onConfirmed={item.refresh} />
    {confirmCancel && request.status === 'OPEN' && <ConfirmationDialog
      title={`Cancel this ${bloodLabel(request.bloodType)} request?`}
      action="Cancel request" dismissLabel="Keep request" onDismiss={() => setConfirmCancel(false)} onConfirm={cancel}>
      The search for donors will stop.
    </ConfirmationDialog>}
    </>}</Result></>
}

function HospitalDonations({ id, data, expired, onConfirmed }: Pick<AreaProps, 'id' | 'data' | 'expired'> & {
  onConfirmed?: () => void
}) {
  return <PendingActions
    readKey={`donations:${id}`}
    read={async () => (await data.acceptedDonations())
      .filter((donation) => !id || String(donation.requestId) === id)
      .map((donation) => ({
        id: donation.id,
        name: donation.donorName,
        detail: `${bloodLabel(donation.bloodType)} request${donation.requestCreatedAt ? ` · ${date(donation.requestCreatedAt)}` : ''}`,
      }))}
    title="Accepted donors"
    empty="No accepted donations are awaiting confirmation."
    label="Confirm donation"
    confirmation={(row) => `Confirm that ${row.name} completed this donation.`}
    success={(row) => `Donation confirmed for ${row.name}.`}
    act={async (id) => {
      await data.donate(id)
      onConfirmed?.()
    }}
    expired={expired}
  />
}

const statsLabels = {
  totalDonors: 'Registered donors', totalHospitals: 'Registered hospitals', verifiedHospitals: 'Verified hospitals',
  totalRequests: 'Total requests', openRequests: 'Open requests', fulfilledRequests: 'Fulfilled requests', totalDonations: 'Confirmed donations',
} as const

function Admin(props: AreaProps) {
  if (props.page === 'verify') {
    const { data, expired } = props
    return <PendingActions
      readKey="pending-hospitals"
      read={async () => (await data.pendingHospitals()).map(({ id, name, city }) => ({ id, name, detail: city }))}
      title="Pending hospitals"
      empty="No hospitals are awaiting verification."
      label="Verify hospital"
      confirmation={(row) => `Verify ${row.name} so it can post blood requests.`}
      success={(row) => `${row.name} is verified.`}
      act={data.verify}
      expired={expired}
    />
  }
  return <AdminOverview {...props} />
}

function AdminOverview({ data, expired, base }: AreaProps) {
  const stats = useRead(data.stats, 'stats', expired)
  const totals = stats.value
  return <><section className="ws-callout ws-callout-admin">
      <div className="ws-callout-copy"><h2>Network overview</h2><p>Verified hospitals can create requests and mobilize donors.</p><Link className="ws-primary" to={`${base}/verify`}>Verify hospital</Link></div>
      <div className="ws-verification">
        <div className="ws-verification-icon"><ShieldCheck size={26} strokeWidth={1.65} aria-hidden="true" /></div>
        <span>Verified hospitals</span>
        {totals ? <><strong>{totals.verifiedHospitals.toLocaleString()} <small>of {totals.totalHospitals.toLocaleString()}</small></strong>
          {totals.totalHospitals > 0 && <progress aria-label="Share of hospitals verified" max={totals.totalHospitals} value={totals.verifiedHospitals} />}</>
          : <p>{stats.busy ? 'Loading…' : 'Unavailable'}</p>}
      </div>
    </section>
    <div className="ws-toolbar"><h2>Network statistics</h2><button className="ws-secondary" disabled={stats.busy} onClick={stats.refresh}>Refresh</button></div>
    <Result state={stats}><dl className="ws-metrics">{(Object.keys(statsLabels) as (keyof typeof statsLabels)[]).map((key) => <div className="ws-card" key={key}><dt>{statsLabels[key]}</dt><dd>{stats.value?.[key]?.toLocaleString() ?? 'Unavailable'}</dd></div>)}</dl></Result>
  </>
}

type PendingRow = { id: number; name: string; detail: string }

function PendingActions({ readKey, read, title, empty, label, confirmation, success, act, expired }: {
  readKey: string
  read: () => Promise<PendingRow[]>
  title: string
  empty: string
  label: string
  confirmation: (row: PendingRow) => string
  success: (row: PendingRow) => string
  act: (id: number) => Promise<unknown>
  expired: AreaProps['expired']
}) {
  const list = useRead(read, readKey, expired)
  const [pending, setPending] = useState<number>()
  const [selected, setSelected] = useState<PendingRow>()
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  async function submit(row: PendingRow) {
    if (pending !== undefined) return
    setSelected(undefined)
    setPending(row.id)
    setFeedback('')
    setError('')
    try {
      await act(row.id)
      list.setValue((rows) => rows?.filter((item) => item.id !== row.id))
      setFeedback(success(row))
    } catch (err) {
      if (!expired(err)) setError(message(err))
    } finally { setPending(undefined) }
  }
  return <section>
    <div className="ws-toolbar"><h2>{title}</h2><button className="ws-secondary" disabled={list.busy || pending !== undefined} onClick={list.refresh}>Refresh</button></div>
    {feedback && <p role="status" className="ws-notice">{feedback}</p>}
    {error && <p role="alert" className="ws-error">{error}</p>}
    <Result state={list}>{list.value?.length ? <ul className="ws-list">{list.value.map((row) => <li key={row.id} className="ws-action-row">
      <span><strong>{row.name}</strong><small>{row.detail}</small></span>
      <button className="ws-primary" disabled={pending !== undefined} onClick={() => setSelected(row)}>{pending === row.id ? 'Saving…' : label}</button>
    </li>)}</ul> : <p className="ws-card ws-state">{empty}</p>}</Result>
    {selected && <ConfirmationDialog title={label} action={label}
      onDismiss={() => setSelected(undefined)} onConfirm={() => submit(selected)}>
      {confirmation(selected)}
    </ConfirmationDialog>}
  </section>
}
