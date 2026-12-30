/** The line under each date in a class's list of sessions. */

const DAY = 24 * 60 * 60 * 1000
// Matches when the website stops showing an older class (web/lib/classDates.ts)
const PAST_AFTER = 30 * DAY

export type SessionSummaryInput = {
  dateTime?: string
  acuityId?: string
  totalSpots?: number
  bookingsCount?: number
  availability?: string
}

export function sessionSummary(session: SessionSummaryInput, now: number = Date.now()): string {
  const {dateTime, acuityId, totalSpots, bookingsCount = 0, availability} = session
  const age = dateTime ? now - new Date(dateTime).getTime() : NaN
  const parts: string[] = []

  if (age > PAST_AFTER) parts.push('Past')
  else if (age >= 0) parts.push('Started')

  if (totalSpots) {
    parts.push(`${bookingsCount} of ${totalSpots} booked`)
    // Spot counts only matter while the class is still to come
    if (!(age >= 0)) {
      const left = totalSpots - bookingsCount
      parts.push(left <= 0 || availability === 'full' ? 'Full' : `${left} left`)
    }
  } else {
    parts.push('Total spots not set')
  }

  if (!acuityId) parts.push('No Acuity ID')

  return parts.join(' · ')
}
