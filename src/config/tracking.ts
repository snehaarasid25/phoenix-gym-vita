/**
 * Google Search Console + Google Analytics 4. Everything here is OFF until a value is filled in.
 *
 *  - searchConsoleToken: Search Console → Add property → "URL prefix" → HTML tag method → copy only the
 *    content="…" value. (Not needed if you verified the "Domain" property with a DNS TXT record.)
 *  - ga4MeasurementId: Google Analytics → Admin → Data streams → your web stream → "G-XXXXXXXXXX".
 *
 * With GA4 on, the site also sends these events (mark them as "Key events" in GA4, then import them into
 * Google Ads as conversions):
 *    generate_lead   enquiry form sent
 *    phone_click     any tap on a phone number / Call button
 *    whatsapp_click  any tap on a WhatsApp link
 * The privacy policy switches to describing analytics automatically.
 */
export const tracking = {
  searchConsoleToken: null as string | null,
  ga4MeasurementId: null as string | null,
}

export const analyticsEnabled = Boolean(tracking.ga4MeasurementId && /^G-[A-Z0-9]+$/.test(tracking.ga4MeasurementId))

/** Send a GA4 event if analytics is on (safe to call anywhere in the browser). */
export function trackEvent(name: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag
  gtag?.('event', name, params)
}
