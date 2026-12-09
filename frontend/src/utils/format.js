export const inr = (value) => (value == null ? '—' : `₹${Math.round(Number(value)).toLocaleString('en-IN')}`)

export const dateOnly = (iso) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—'

export const todayISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** Value for <input type="datetime-local"> some hours from now, rounded to the next hour. */
export const localDateTimeInput = (hoursAhead = 24) => {
  const d = new Date(Date.now() + hoursAhead * 3600000)
  d.setMinutes(0, 0, 0)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export const pluralize = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
