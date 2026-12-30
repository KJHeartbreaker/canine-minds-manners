import {NextRequest, NextResponse} from 'next/server'
import {createHmac} from 'crypto'
import {createClient} from 'next-sanity'
import {apiVersion, dataset, projectId} from '@/sanity/lib/api'
import {applyBooking} from '@/lib/acuity'

const writeClient = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  perspective: 'raw', // Include drafts, so publishing one can't restore an old count
  token: process.env.SANITY_API_WRITE_TOKEN,
})

/**
 * Webhook endpoint for Acuity Scheduling to update booking counts
 *
 * To set up:
 * 1. In Acuity, go to Settings > Integrations > Webhooks
 * 2. Point "scheduled", "rescheduled" and "canceled" to
 *    https://www.<your domain>/api/acuity-webhook
 *    Use the exact host the site is served from: a redirect counts as a failed delivery.
 * 3. Set these environment variables in Vercel (production):
 *    - ACUITY_API_KEY (Acuity > Settings > Integrations > API), used to check signatures
 *    - SANITY_API_WRITE_TOKEN
 *
 * The webhook will:
 * - Verify the request is from Acuity using HMAC-SHA256 signature verification (production only)
 * - Find the class session by appointmentTypeID (matches acuityId)
 * - Add, remove or move one booking and recalculate availability, on published and draft documents
 * - Remember each appointment, so repeated deliveries are not counted twice
 *
 * It does not use Acuity's API, which needs a Premium plan. See lib/acuity.ts.
 *
 * Local Testing:
 * - Signature verification is skipped in development for easier testing
 * - curl -d "action=scheduled&id=1&appointmentTypeID=123" http://localhost:3000/api/acuity-webhook
 *   This WRITES to the configured Sanity dataset.
 *
 * Documentation: https://developers.acuityscheduling.com/docs/webhooks
 */

/**
 * Verify webhook signature to ensure request is from Acuity
 */
function verifySignature(body: string, signature: string | null, apiKey: string): boolean {
  if (!signature || !apiKey) {
    return false
  }

  // Compute HMAC-SHA256 signature
  const hash = createHmac('sha256', apiKey).update(body).digest('base64')

  // Compare signatures
  return hash === signature
}

export async function POST(req: NextRequest) {
  try {
    // Acuity sends webhooks as application/x-www-form-urlencoded
    const bodyText = await req.text()

    // Parse form data
    const params = new URLSearchParams(bodyText)
    const action = params.get('action')
    const appointmentID = params.get('id')
    const appointmentTypeID = params.get('appointmentTypeID')

    // Verify webhook signature
    // In production, Acuity automatically sends x-acuity-signature header
    // In development, we skip verification for easier local testing
    const apiKey = process.env.ACUITY_API_KEY
    const signature = req.headers.get('x-acuity-signature')
    const isDevelopment = process.env.NODE_ENV === 'development'

    if (apiKey && !isDevelopment) {
      // Production: Always verify signature
      if (!signature || !verifySignature(bodyText, signature, apiKey)) {
        console.error('Invalid webhook signature')
        return NextResponse.json({error: 'Unauthorized'}, {status: 401})
      }
    } else if (apiKey && signature && !verifySignature(bodyText, signature, apiKey)) {
      // Development with signature: verify it (useful for testing with real webhooks)
      console.error('Invalid webhook signature')
      return NextResponse.json({error: 'Unauthorized'}, {status: 401})
    }
    // Development without signature: skip verification (for local curl testing)

    // "changed" also fires alongside the other three, so it is ignored
    if (action !== 'scheduled' && action !== 'rescheduled' && action !== 'canceled') {
      return NextResponse.json({success: true, message: `Action ${action} ignored`}, {status: 200})
    }

    if (!appointmentTypeID || !appointmentID || !/^\d+$/.test(appointmentID)) {
      return NextResponse.json({error: 'Missing id or appointmentTypeID'}, {status: 400})
    }

    // Fail loudly if misconfigured: Acuity retries a 500 and shows it on its integrations page
    if (!process.env.SANITY_API_WRITE_TOKEN) {
      console.error('Missing SANITY_API_WRITE_TOKEN')
      return NextResponse.json({error: 'Webhook is not configured'}, {status: 500})
    }

    const result = await applyBooking(writeClient, {action, appointmentID, appointmentTypeID})

    console.log(
      `Acuity ${action} for appointment type ${appointmentTypeID}: ${
        result.ignored ? 'already handled' : `updated ${result.updated.join(', ') || 'no class'}`
      }`,
    )

    // The Sanity "Revalidate" webhook refreshes the site when published classes change

    return NextResponse.json({success: true, action, ...result})
  } catch (error) {
    console.error('Acuity webhook error:', error)
    return NextResponse.json({error: 'Internal server error'}, {status: 500})
  }
}
