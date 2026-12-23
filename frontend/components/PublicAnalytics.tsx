'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

const measurementId = 'G-7D5XXPBV4V'
const preferenceKey = 'gjh-website-analytics'
const disableKey = `ga-disable-${measurementId}` as const
const publicPage = /^\/(?:about|contact|privacy|terms|(?:blog|cases|partners)(?:\/[a-z0-9-]+)?)?\/?$/
const adsDenied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }

type Preference = 'allow' | 'decline'
type AnalyticsWindow = Window & {
  dataLayer?: IArguments[]
  gtag?: (...args: unknown[]) => void
} & Partial<Record<typeof disableKey, boolean>>

export default function PublicAnalytics() {
  const pathname = usePathname()
  const [productionHost, setProductionHost] = useState(false)
  const [preference, setPreference] = useState<Preference | null>(null)
  const [showChoices, setShowChoices] = useState(true)
  const configured = useRef(false)
  const lastPage = useRef<string | null>(null)
  const eligible = productionHost && publicPage.test(pathname)

  useEffect(() => {
    setProductionHost(window.location.hostname === 'gjhconsulting.net')
    try {
      const saved = window.localStorage.getItem(preferenceKey)
      if (saved === 'allow' || saved === 'decline') {
        setPreference(saved)
        setShowChoices(false)
      }
    } catch {
      // The visitor can still choose for this page when storage is unavailable.
    }
  }, [])

  useEffect(() => {
    if (!productionHost) return
    const analyticsWindow = window as AnalyticsWindow
    analyticsWindow[disableKey] = !eligible || preference !== 'allow'
    if (analyticsWindow[disableKey]) {
      lastPage.current = null
      return
    }

    // Send only the public path and the referring origin, without queries or fragments.
    const pageLocation = window.location.origin + pathname
    const pageReferrer = document.referrer ? new URL(document.referrer).origin : ''
    if (!configured.current) {
      analyticsWindow.dataLayer ??= []
      analyticsWindow.gtag = function () { analyticsWindow.dataLayer?.push(arguments) }
      analyticsWindow.gtag('consent', 'default', { ...adsDenied, analytics_storage: 'denied' })
      analyticsWindow.gtag('js', new Date())
      analyticsWindow.gtag('consent', 'update', { ...adsDenied, analytics_storage: 'granted' })
      analyticsWindow.gtag('config', measurementId, {
        send_page_view: false,
        page_location: pageLocation,
        page_referrer: pageReferrer,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_flags: 'SameSite=Lax;Secure',
      })
      const script = document.createElement('script')
      script.async = true
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
      document.head.appendChild(script)
      configured.current = true
    }
    if (lastPage.current !== pageLocation) {
      lastPage.current = pageLocation
      analyticsWindow.gtag?.('event', 'page_view', {
        send_to: measurementId,
        page_location: pageLocation,
        page_title: document.title,
        page_referrer: pageReferrer,
      })
    }
  }, [eligible, pathname, preference, productionHost])

  function saveChoice(choice: Preference) {
    if (choice === 'decline') (window as AnalyticsWindow)[disableKey] = true
    try {
      window.localStorage.setItem(preferenceKey, choice)
    } catch {
      // Apply the choice even when it cannot be saved across pages.
    }
    setPreference(choice)
    setShowChoices(false)
  }

  if (!eligible) return null

  return (
    <div className="border-t border-white/5 bg-surface px-4 py-3 text-center text-sm text-gray-300">
      {showChoices ? (
        <section aria-label="Website analytics choices" className="mx-auto max-w-3xl space-y-3">
          <p>Allow Google Analytics to help us understand which public pages are useful. You can decline and still use the site. <a href="/privacy" className="underline">Privacy policy</a></p>
          <div className="flex justify-center gap-3">
            <button type="button" onClick={() => saveChoice('decline')} className="rounded border border-white/30 px-3 py-1.5 text-white">Decline analytics</button>
            <button type="button" onClick={() => saveChoice('allow')} className="rounded border border-white/30 px-3 py-1.5 text-white">Allow analytics</button>
          </div>
        </section>
      ) : (
        <button type="button" onClick={() => setShowChoices(true)} className="underline hover:text-white">Analytics preferences</button>
      )}
    </div>
  )
}
