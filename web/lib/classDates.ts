/** Which class dates the site shows, and when registration for one closes. */

const DAY = 24 * 60 * 60 * 1000
const HIDE_AFTER = 30 * DAY
const CLOSE_AFTER = 7 * DAY

type Dated = {dateTime?: string}

const startOf = (session: Dated) => new Date(session.dateTime ?? '').getTime()

/** Registration closes a week after the class starts. */
export function isRegistrationClosed(session: Dated, now: number): boolean {
  return now - startOf(session) >= CLOSE_AFTER
}

/**
 * Drop classes that started more than 30 days ago. If that would leave nothing,
 * keep the most recent one, for classes that only run once or twice a year.
 */
export function visibleSessions<T extends Dated>(sessions: T[], now: number): T[] {
  const dated = sessions.filter((session) => !Number.isNaN(startOf(session)))
  const recent = dated.filter((session) => now - startOf(session) <= HIDE_AFTER)
  if (recent.length > 0 || dated.length === 0) return recent
  return [dated.reduce((latest, session) => (startOf(session) > startOf(latest) ? session : latest))]
}

// Alberta stopped changing its clocks in 2026 and stays on UTC-6. Devices with older
// time zone data still fall back on November 1, 2026, so from then on use Regina,
// which is UTC-6 all year. Earlier dates keep the offset in force when they ran.
const ALBERTA_STOPPED_CHANGING = Date.parse('2026-11-01T08:00:00Z')

/** A class's date and time as it reads in Calgary, wherever the visitor is. */
export function formatClassDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    timeZone: date.getTime() < ALBERTA_STOPPED_CHANGING ? 'America/Edmonton' : 'America/Regina',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}
