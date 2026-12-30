/**
 * Keep class booking counts in step with Acuity webhooks.
 *
 * Acuity's API needs a Premium plan, so the counts are built from the webhooks
 * alone. Each appointment gets a small record of where it is currently counted,
 * which stops a repeated delivery counting twice and lets a reschedule move the
 * spot. Counts change by one at a time, so manual additions in the Studio stay.
 *
 * A delivery that never arrives can't be recovered: correct that count by hand.
 *
 * Kept free of Next.js and Sanity imports so it can be tested on its own.
 */

export type Availability = 'open' | 'nearlyFull' | 'full'

export type Session = {
  _key: string
  acuityId?: string
  totalSpots?: number
  bookingsCount?: number
  availability?: Availability
}

export type ClassDocument = {
  _id: string
  _rev: string
  upcomingClasses?: Session[]
}

/** Where one appointment is counted. */
export type BookingRecord = {
  _id: string
  _rev?: string
  _type: 'acuityBooking'
  /** The class it adds a spot to, or null if it is not counted anywhere. */
  appointmentTypeID: string | null
  canceled: boolean
}

export type BookingEvent = {
  action: 'scheduled' | 'rescheduled' | 'canceled'
  appointmentID: string
  appointmentTypeID: string
}

/* eslint-disable no-unused-vars -- parameter names in types */
type Transaction = {
  create(document: BookingRecord): unknown
  patch(id: string, operations: {ifRevisionID: string; set: Record<string, unknown>}): unknown
  commit(): Promise<unknown>
}

/** The parts of the Sanity client this needs. */
export type BookingStore = {
  fetch<T>(query: string, params: Record<string, unknown>, options: {cache: 'no-store'}): Promise<T>
  transaction(): Transaction
}
/* eslint-enable no-unused-vars */

/** The IDs contain a dot, which keeps these documents private in a public dataset. */
export const recordId = (appointmentID: string) => `acuityBooking.${appointmentID}`

/** Same thresholds as the Studio's AvailabilityCalculator, so opening a class there changes nothing. */
export function availabilityFor(totalSpots: number, bookingsCount: number): Availability {
  const remaining = totalSpots - bookingsCount
  if (remaining <= 0) return 'full'
  if (remaining <= 2 || bookingsCount / totalSpots >= 0.8) return 'nearlyFull'
  return 'open'
}

/**
 * Decide what a webhook changes: which class loses a spot and which gains one.
 * Returns null when there is nothing to do, such as a repeated delivery.
 */
export function planBooking(record: BookingRecord | null, event: BookingEvent) {
  const {action, appointmentTypeID} = event

  // Canceled is final: a late retry of "scheduled" must not count it again
  if (record?.canceled) return null
  // Already seen: this is a repeated or late "scheduled"
  if (action === 'scheduled' && record) return null

  if (action === 'canceled') {
    // With no record the booking predates this code, so it was counted on its class
    return {from: record ? record.appointmentTypeID : appointmentTypeID, to: null, canceled: true}
  }

  if (record?.appointmentTypeID === appointmentTypeID) return null

  // For a reschedule with no record, the old class is unknown and can't be reduced
  return {from: record?.appointmentTypeID ?? null, to: appointmentTypeID, canceled: false}
}

/** The changes to one class document, or null if it has no matching session. */
function changesFor(document: ClassDocument, from: string | null, to: string | null) {
  const set: Record<string, unknown> = {}
  const matched = new Set<string>()

  for (const session of document.upcomingClasses ?? []) {
    const {_key, acuityId, totalSpots} = session
    if (!acuityId || (acuityId !== from && acuityId !== to)) continue
    // Count an appointment once per class, even if two sessions share an ID
    if (matched.has(acuityId)) continue
    matched.add(acuityId)

    const delta = acuityId === to ? 1 : -1
    const bookingsCount = Math.max(0, (session.bookingsCount ?? 0) + delta)
    const path = `upcomingClasses[_key=="${_key}"]`
    set[`${path}.bookingsCount`] = bookingsCount
    set[`${path}.lastAcuityUpdate`] = new Date().toISOString()
    if (totalSpots && totalSpots > 0) {
      set[`${path}.availability`] = availabilityFor(totalSpots, bookingsCount)
    }
  }

  return matched.size > 0 ? {set, matched} : null
}

const isConflict = (error: unknown) => (error as {statusCode?: number})?.statusCode === 409

/**
 * Apply one webhook to published and draft classes, and record it, in a single
 * transaction. If something else changed the same documents first, start again.
 */
export async function applyBooking(store: BookingStore, event: BookingEvent, attempts = 5) {
  for (let attempt = 1; ; attempt++) {
    const {record, documents} = await store.fetch<{
      record: BookingRecord | null
      documents: ClassDocument[]
    }>(
      `{
        "record": *[_id == $id][0],
        "documents": *[_type == "class" && defined(upcomingClasses) && !(_id in path("versions.**"))]{
          _id,
          _rev,
          upcomingClasses[]{_key, acuityId, totalSpots, bookingsCount, availability}
        }
      }`,
      {id: recordId(event.appointmentID)},
      {cache: 'no-store'},
    )

    const plan = planBooking(record, event)
    if (!plan) return {updated: [] as string[], ignored: true}

    const transaction = store.transaction()
    const updated: string[] = []
    let countedOn: string | null = null

    for (const document of documents) {
      const changes = changesFor(document, plan.from, plan.to)
      if (!changes) continue
      if (plan.to && changes.matched.has(plan.to)) countedOn = plan.to
      updated.push(document._id)
      transaction.patch(document._id, {ifRevisionID: document._rev, set: changes.set})
    }

    // countedOn stays null for appointments that are not a class on the site
    const next = {appointmentTypeID: countedOn, canceled: plan.canceled}
    if (record) {
      transaction.patch(record._id, {ifRevisionID: record._rev!, set: next})
    } else {
      // create fails if another delivery recorded this appointment first
      transaction.create({_id: recordId(event.appointmentID), _type: 'acuityBooking', ...next})
    }

    try {
      await transaction.commit()
      return {updated, ignored: false}
    } catch (error) {
      if (!isConflict(error) || attempt >= attempts) throw error
    }
  }
}
