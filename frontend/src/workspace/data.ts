import { ApiError, apiFetch, ENDPOINTS } from '../shared/bloodmatcher/lib/api'
import { donorApi, type DonorAlert, type DonorProfile } from '../shared/bloodmatcher/lib/donorApi'
import type { BloodType } from '../shared/bloodmatcher/lib/blood'
import { hospitalApi, getRequest, type BloodRequest, type NewRequest } from '../shared/bloodmatcher/lib/hospitalApi'

export type Stats = Record<'totalDonors' | 'totalHospitals' | 'verifiedHospitals' | 'totalRequests' | 'openRequests' | 'fulfilledRequests' | 'totalDonations', number>
export type Verified = { id: number; name: string; city: string; verified: boolean }
export type Receipt = { id: number; requestId: number; status: string }
type AcceptedDonation = { id: number; requestId: number; donorName: string; bloodType: BloodType; requestCreatedAt?: string }

export const live = {
  donor: donorApi,
  hospital: hospitalApi,
  request: getRequest,
  stats: () => apiFetch<Stats>(ENDPOINTS.adminStats),
  pendingHospitals: () => apiFetch<Verified[]>(ENDPOINTS.adminPendingHospitals),
  acceptedDonations: () => apiFetch<AcceptedDonation[]>(ENDPOINTS.responseAccepted),
  verify: (id: number) => apiFetch<Verified>(ENDPOINTS.adminVerify(id), { method: 'PUT' }),
  donate: (id: number) => apiFetch<Receipt>(ENDPOINTS.responseDonated(id), { method: 'POST' }),
}

export function createPreview(): typeof live {
  const deadline = () => new Date(Date.now() + 7200000).toISOString()
  let profile: DonorProfile = {
    id: '1', fullName: 'Nadia Benali', email: 'nadia@example.test', bloodType: 'A_POS',
    latitude: 33.59, longitude: -7.62, phone: '0600000000', city: '', available: true, lastDonationAt: null,
  }
  let confirmedDonations = 0
  let verified = false
  const pendingHospital: Verified = { id: 2, name: 'Anfa Hospital', city: 'Casablanca', verified: false }
  const example: BloodRequest = {
    id: '101', bloodType: 'A_POS', units: 2, urgency: 'CRITICAL', status: 'OPEN',
    createdAt: new Date().toISOString(), deadline: deadline(), currentRadiusKm: 5,
    notes: '', matchedCount: 0, acceptedCount: 0,
  }
  let requests = [example]
  let acceptedDonations: AcceptedDonation[] = [
    { id: 701, requestId: Number(example.id), donorName: 'Omar El Idrissi', bloodType: example.bloodType, requestCreatedAt: example.createdAt },
  ]
  let alerts: DonorAlert[] = [{
    requestId: '101', responseId: 501, hospitalName: 'Casablanca Central Hospital', hospitalCity: 'Casablanca',
    bloodType: 'A_POS', units: 2, urgency: 'CRITICAL', status: 'OPEN', response: 'PENDING', deadline: example.deadline,
  }, {
    requestId: '102', responseId: 502, hospitalName: 'Anfa Hospital', hospitalCity: 'Casablanca',
    bloodType: 'A_POS', units: 1, urgency: 'URGENT', status: 'OPEN', response: 'PENDING', deadline: deadline(),
  }]
  const request = async (id: string) => {
    const found = requests.find((item) => item.id === id)
    if (!found) throw new ApiError(404, 'Request not found.')
    return found
  }
  return {
    donor: {
      profile: async () => profile,
      alerts: async () => alerts,
      setAvailable: async (available) => (profile = { ...profile, available }),
      updateProfile: async ({ phone, latitude, longitude }) => (profile = { ...profile, phone, latitude, longitude }),
      respond: async (id, response) => {
        const alert = alerts.find((item) => item.requestId === id)
        if (!alert) throw new ApiError(404, 'This alert is no longer available.')
        alerts = alerts.filter((item) => item.requestId !== id)
        const relatedRequest = requests.find((item) => item.id === id)
        if (response === 'ACCEPTED' && alert.responseId != null && relatedRequest) {
          acceptedDonations = [{ id: alert.responseId, requestId: Number(id), donorName: profile.fullName,
            bloodType: alert.bloodType, requestCreatedAt: relatedRequest.createdAt }, ...acceptedDonations]
        }
        return { ...alert, response }
      },
    },
    hospital: {
      profile: async () => ({ id: '1', name: 'Casablanca Central Hospital', email: 'hospital@example.test' }),
      requests: async () => requests,
      create: async ({ units, bloodType, urgency }: NewRequest) => {
        const hours = { CRITICAL: 2, URGENT: 6, NORMAL: 24 }[urgency]
        const item: BloodRequest = { ...example, id: String(110 + requests.length), units, bloodType, urgency,
          createdAt: new Date().toISOString(), deadline: new Date(Date.now() + hours * 3600000).toISOString() }
        requests = [item, ...requests]
        return item
      },
      matches: async () => [],
      markDonated: async (id) => request(id),
      setStatus: async (id, status) => {
        const updated = { ...await request(id), status }
        requests = requests.map((item) => item.id === id ? updated : item)
        return updated
      },
    },
    request,
    stats: async () => ({
      totalDonors: 15, totalHospitals: 2, verifiedHospitals: verified ? 2 : 1,
      totalRequests: requests.length, openRequests: requests.filter((item) => item.status === 'OPEN').length,
      fulfilledRequests: 0, totalDonations: confirmedDonations,
    }),
    pendingHospitals: async () => verified ? [] : [pendingHospital],
    acceptedDonations: async () => acceptedDonations,
    verify: async (id) => {
      if (id !== pendingHospital.id) throw new ApiError(404, 'Hospital not found.')
      verified = true
      return { ...pendingHospital, verified: true }
    },
    donate: async (id) => {
      const donation = acceptedDonations.find((item) => item.id === id)
      if (!donation) throw new ApiError(409, 'This donation is no longer awaiting confirmation.')
      acceptedDonations = acceptedDonations.filter((item) => item.id !== id)
      confirmedDonations += 1
      if (donation.donorName === profile.fullName) profile = { ...profile, lastDonationAt: new Date().toISOString().slice(0, 10) }
      return { id, requestId: donation.requestId, status: 'DONATED' }
    },
  }
}
