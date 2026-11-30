import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { type DonorAlert } from '../shared/bloodmatcher/lib/donorApi'
import { bloodLabel } from '../shared/bloodmatcher/lib/blood'

const TOAST_MS = 6000
const EMPTY_ALERTS: DonorAlert[] = []

const keyOf = (alert: DonorAlert) => String(alert.responseId ?? alert.requestId)
const storeKey = (email: string) => `bm-seen-alerts:${email}`

function readSeen(email: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(storeKey(email)) ?? '[]')) } catch { return new Set() }
}
function writeSeen(email: string, seen: Set<string>) {
  try { localStorage.setItem(storeKey(email), JSON.stringify([...seen])) } catch { /* storage unavailable */ }
}

type Props = {
  email: string
  base: string
  alerts?: DonorAlert[]
}

/** Bell and inbox display the same set of pending alerts. */
export function NotificationBell({ email, base, alerts = EMPTY_ALERTS }: Props) {
  const location = useLocation()
  const [seen, setSeen] = useState(() => readSeen(email))
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState<DonorAlert | null>(null)
  const known = useRef<Set<string> | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (alerts === EMPTY_ALERTS) return
    const previous = known.current
    const fresh = previous ? alerts.find((alert) => !previous.has(keyOf(alert))) : undefined
    const next = new Set(alerts.map(keyOf))
    known.current = next
    setToast((current) => fresh ?? (current && next.has(keyOf(current)) ? current : null))
  }, [alerts])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  const unread = alerts.filter((a) => !seen.has(keyOf(a)))

  function markAllSeen() {
    if (!alerts.some((alert) => !seen.has(keyOf(alert)))) return
    const next = new Set([...seen, ...alerts.map(keyOf)])
    setSeen(next)
    writeSeen(email, next)
  }

  // Looking at the alerts pages counts as reading them.
  useEffect(() => {
    if (location.pathname.startsWith(`${base}/alerts`)) markAllSeen()
  }, [location.pathname, alerts])

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])

  const recent = alerts.slice(0, 5)
  return <div className="ws-bell" ref={box}>
    <button type="button" className="ws-bell-btn" aria-expanded={open} aria-haspopup="true"
      aria-label={unread.length ? `Notifications, ${unread.length} new` : 'Notifications'}
      onClick={() => { setOpen((v) => !v); if (!open) markAllSeen() }}>
      <Bell size={20} aria-hidden="true" />
      {unread.length > 0 && <span className="ws-bell-badge" aria-hidden="true">{unread.length > 9 ? '9+' : unread.length}</span>}
    </button>
    {open && <div className="ws-bell-menu">
      <strong>Notifications</strong>
      {recent.length ? <ul>{recent.map((a) => <li key={keyOf(a)}>
        <Link to={`${base}/alerts/${keyOf(a)}`} onClick={() => setOpen(false)}>
          <span>{bloodLabel(a.bloodType)} needed at {a.hospitalName}</span>
          <small>{a.hospitalCity} · {a.units} {a.units === 1 ? 'unit' : 'units'} · {a.urgency.toLowerCase()}</small>
        </Link></li>)}</ul> : <p>No alerts right now.</p>}
      <Link className="ws-bell-all" to={`${base}/alerts`} onClick={() => setOpen(false)}>View all alerts</Link>
    </div>}
    <div className="ws-toast-region" role="status" aria-live="polite">
      {toast && <Link className="ws-toast" to={`${base}/alerts/${keyOf(toast)}`} onClick={() => setToast(null)}>
        <Bell size={18} aria-hidden="true" />
        <span><strong>{bloodLabel(toast.bloodType)} needed</strong> at {toast.hospitalName}, {toast.hospitalCity}</span>
      </Link>}
    </div>
  </div>
}
