
import { useState } from 'react'

import { COOLDOWN_DAYS, formatDay, getAlertStatus, getDonationWindow } from '../../../../animation/shared/lib/donationWindow'
import { ApiError } from '../../lib/api'
import type { DonorProfile, donorApi } from '../../lib/donorApi'

type Props = {
  available: boolean
  lastDonationDate: string | null
  api: typeof donorApi
  onChanged: (p: DonorProfile) => void
  onAuthFailed: (err: unknown) => boolean
}

/**
 * Whether hospitals may alert this donor. Saves on toggle; reports failure inline.
 * The switch shows the donor's own setting; the text also accounts for the waiting period.
 */
export function AvailabilitySwitch({ available, lastDonationDate, api, onChanged, onAuthFailed }: Props) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const donationWindow = getDonationWindow(lastDonationDate)
  const status = getAlertStatus(available, donationWindow)

  let label = 'Available to donate'
  let hint = 'Hospitals nearby can alert you.'
  if (status === 'paused') {
    label = 'Paused'
    hint = 'You won’t get new alerts.'
  } else if (donationWindow.status === 'waiting') {
    label = `Available from ${formatDay(donationWindow.nextDay, 'short')}`
    hint = `No new alerts during your ${COOLDOWN_DAYS}-day waiting period.`
  }

  async function toggle() {
    setSaving(true)
    setError(null)
    try {
      onChanged(await api.setAvailable(!available))
    } catch (err) {
      if (onAuthFailed(err)) return
      setError(err instanceof ApiError ? err.message : 'We couldn’t save that. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dd-avail">
      <button
        type="button"
        role="switch"
        aria-checked={available}
        aria-describedby="dd-avail-hint"
        className="dd-switch"
        onClick={toggle}
        disabled={saving}
        aria-busy={saving}
      >
        <span className="dd-switch-track" aria-hidden="true">
          <span className="dd-switch-thumb" />
        </span>
        <span className="dd-switch-label">{label}</span>
      </button>
      <span id="dd-avail-hint" className="bm-hint">
        {saving ? 'Saving…' : hint}
      </span>
      {error && (
        <p className="bm-error dd-avail-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

