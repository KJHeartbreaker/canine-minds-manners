import './globals.css'

import { SpeedInsights } from '@vercel/speed-insights/next'
import type { Metadata } from 'next'
import { Montserrat, Paytone_One, Kalam } from 'next/font/google'
import { draftMode } from 'next/headers'
import { toPlainText } from 'next-sanity'
import { VisualEditing } from 'next-sanity/visual-editing'
import { Toaster } from 'sonner'

import Analytics from '@/app/components/Analytics'
import DraftModeToast from '@/app/components/DraftModeToast'
import Footer from '@/app/components/footer/Footer'
import Header from '@/app/components/header/Header'
import { OrganizationSchema } from '@/app/components/StructuredData'
import { sanityFetch, SanityLive } from '@/sanity/lib/live'
import { settingsQuery } from '@/sanity/lib/queries'
import { getSiteUrl } from '@/sanity/lib/site-url'
import { resolveOpenGraphImage, siteName } from '@/sanity/lib/utils'
import { handleError } from './client-utils'

/**
 * Generate metadata for the page.
 * Learn more: https://nextjs.org/docs/app/api-reference/functions/generate-metadata#generatemetadata-function
 */
export async function generateMetadata(): Promise<Metadata> {
  const { data: settings } = await sanityFetch({
    query: settingsQuery,
    // Metadata should never contain stega
    stega: false,
    tags: ['settings'],
  })
  const title = settings?.title || siteName
  const description = settings?.description
    ? toPlainText(settings.description)
    : 'Professional dog training in Calgary.'

  const ogImage = resolveOpenGraphImage(settings?.ogImage)
  let metadataBase: URL | undefined = undefined
  try {
    metadataBase = settings?.ogImage?.metadataBase
      ? new URL(settings.ogImage.metadataBase)
      : undefined
  } catch {
    // ignore
  }

  return {
    metadataBase,
    title: {
      template: `%s | ${title}`,
      default: title,
    },
    description,
    // Icons are handled by file-based metadata (icon.png, apple-icon.png in app directory)
    openGraph: {
      images: ogImage ? [ogImage] : [],
    },
  }
}

// Load custom fonts matching the old site's typography
const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
  display: 'swap',
  weight: ['300', '400', '600', '700'],
})

const paytoneOne = Paytone_One({
  variable: '--font-paytone-one',
  subsets: ['latin'],
  display: 'swap',
  weight: ['400'],
})

const kalam = Kalam({
  variable: '--font-kalam',
  subsets: ['latin'],
  display: 'optional', // Less critical font (only used for dog names), won't block rendering
  weight: ['400'],
  preload: false, // Don't preload since it's not critical for initial render
})

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isEnabled: isDraftMode } = await draftMode()
  const { data: settings } = await sanityFetch({
    query: settingsQuery,
    stega: false,
    tags: ['settings'],
  })

  const siteUrl = await getSiteUrl()

  return (
    <html
      lang="en"
      className={`${montserrat.variable} ${paytoneOne.variable} ${kalam.variable} bg-white text-black`}
    >
      <body suppressHydrationWarning>
        {/* Organization structured data - appears on all pages */}
        <OrganizationSchema
          name={settings?.title || 'Canine Minds & Manners'}
          url={siteUrl}
          logo={(settings?.ogImage?.asset as any) || null}
          logoUrl={`${siteUrl}/images/CMMPDT_Logo-type.png`}
          image={(settings?.ogImage?.asset as any) || null}
          phone="+1-403-816-5629"
          email="support@caninemindsandmanners.ca"
          address={{
            streetAddress: '3131 68 St NW',
            addressLocality: 'Calgary',
            addressRegion: 'AB',
            postalCode: 'T3B 2J4',
            addressCountry: 'CA',
          }}
        />
        {/* Analytics scripts - loads after page is interactive */}
        <Analytics />
        {/* The <Toaster> component is responsible for rendering toast notifications used in /app/client-utils.ts and /app/components/DraftModeToast.tsx */}
        <Toaster />
        {isDraftMode && (
          <>
            <DraftModeToast />
            {/*  Enable Visual Editing, only to be rendered when Draft Mode is enabled */}
            <VisualEditing />
          </>
        )}
        {/* The <SanityLive> component is responsible for making all sanityFetch calls in your application live, so should always be rendered. */}
        <SanityLive onError={handleError} />
        <Header />
        <main className="min-h-screen">{children}</main>
        <Footer />
        <SpeedInsights />
      </body>
    </html>
  )
}
