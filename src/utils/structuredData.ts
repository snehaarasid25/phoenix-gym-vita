import { absoluteUrl, ogImage } from '../config/seo'
import { site } from '../config/site'
import { faqs } from '../data/faq'
import { plans } from '../data/membership'
import type { OpeningHours } from '../types'

/* ── Opening hours → schema.org OpeningHoursSpecification ──────────────────
 * Only rows that are real opening times ("Mon – Sat (Morning)", "Sunday", "Daily") are converted;
 * batches and steam-bath slots ("Yoga batch", "Steam bath (Men)") are not opening hours and are skipped. */
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const dayIndex = (d: string) => DAY_NAMES.findIndex((n) => n.toLowerCase().startsWith(d.trim().toLowerCase().slice(0, 3)))

function parseDays(label: string): string[] | null {
  const base = label.replace(/\(.*?\)/g, '').trim().toLowerCase()
  if (/^(daily|every ?day|all days|mon(day)?\s*[–—-]\s*sun(day)?)$/.test(base)) return DAY_NAMES
  if (/^weekends?$/.test(base)) return DAY_NAMES.slice(5)
  if (/^weekdays?$/.test(base)) return DAY_NAMES.slice(0, 5)
  const range = base.match(/^([a-z]{3,9})\s*[–—-]\s*([a-z]{3,9})$/)
  if (range) {
    const [a, b] = [dayIndex(range[1]), dayIndex(range[2])]
    return a >= 0 && b >= a ? DAY_NAMES.slice(a, b + 1) : null
  }
  const list = base.split(/\s*(?:,|&|and)\s*/)
  const idx = list.map(dayIndex)
  return list.every((d) => /^[a-z]{3,9}$/.test(d)) && idx.every((i) => i >= 0) ? idx.map((i) => DAY_NAMES[i]) : null
}
/** "5:30 AM" → "05:30" */
function to24(t: string): string | null {
  const m = t.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*([AP])\.?\s?M\.?$/i)
  if (!m || Number(m[1]) > 12) return null
  return `${String((Number(m[1]) % 12) + (m[3].toUpperCase() === 'P' ? 12 : 0)).padStart(2, '0')}:${m[2] ?? '00'}`
}
export function openingHoursSpecification(hours: OpeningHours[]) {
  return hours.flatMap((h) => {
    const days = parseDays(h.days)
    const [open, close, extra] = h.hours.split(/\s*[–—-]\s*/).map(to24)
    if (!days || !open || !close || extra !== undefined) return []
    return [{ '@type': 'OpeningHoursSpecification', dayOfWeek: days.map((d) => `https://schema.org/${d}`), opens: open, closes: close }]
  })
}

/**
 * Schema.org JSON-LD for local SEO. Only VERIFIED fields are emitted —
 * unknown values (phone, street address, hours, geo) are omitted rather than
 * guessed, and appear automatically once filled in `config/site.ts`.
 */
export function localBusinessSchema() {
  const { location, contact, social, hours } = site

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ExerciseGym',
    '@id': `${site.url}/#gym`,
    name: site.legalName,
    alternateName: site.name,
    slogan: site.brandLine,
    description: `${site.name} is a 5,000 sq. ft. premium gym and fitness centre in ${location.city}, ${location.district} district, ${location.state}, with strength training, CrossFit, HYROX, a steam bath, a meditation & yoga area, diet corner and family batches.`,
    amenityFeature: [
      '5,000 sq. ft. premium gym floor',
      '2,500 sq. ft. strength & weight training area',
      'CrossFit & HYROX training area',
      'Meditation & yoga area',
      'Diet corner',
      'Steam bath',
      'Full air conditioning',
      'Male & female changing rooms',
      'Locker facility',
      'Parking facility',
      'Free coffee corner',
      'Sports nutrition & supplement corner',
      '24×7 CCTV surveillance',
      'First-aid & emergency medical kit',
      'Weekly equipment sanitisation',
      'Family batches',
    ].map((name) => ({
      '@type': 'LocationFeatureSpecification',
      name,
      value: true,
    })),
    url: site.url,
    image: absoluteUrl(ogImage),
    logo: absoluteUrl('/brand/phoenix-emblem.png'),
    hasMap: location.mapsUrl,
    sameAs: [social.instagramUrl, social.facebookUrl, social.youtubeUrl],
    areaServed: [location.city, `${location.district} district`],
    address: {
      '@type': 'PostalAddress',
      addressLocality: location.city,
      addressRegion: location.state,
      addressCountry: location.country,
      ...(location.streetAddress && { streetAddress: location.streetAddress }),
      ...(location.postalCode && { postalCode: location.postalCode }),
    },
  }

  if (contact.phone) schema.telephone = contact.phone
  if (contact.email) schema.email = contact.email
  if (location.geo) schema.geo = { '@type': 'GeoCoordinates', latitude: location.geo.lat, longitude: location.geo.lng }
  if (site.foundingYear) schema.foundingDate = String(site.foundingYear)
  const spec = hours ? openingHoursSpecification(hours) : []
  if (spec.length) schema.openingHoursSpecification = spec
  const prices = plans.map((p) => p.price).filter((p): p is number => typeof p === 'number' && p > 0)
  if (prices.length) {
    const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
    schema.priceRange = prices.length > 1 ? `${inr(Math.min(...prices))} – ${inr(Math.max(...prices))}` : inr(prices[0])
    schema.currenciesAccepted = 'INR'
  }

  return schema
}

export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${site.url}/#website`,
    url: site.url,
    name: `${site.name} ${site.location.city}`,
    inLanguage: 'en-IN',
  }
}

/** FAQPage schema built from the SAME data as the visible FAQ section. */
export function faqSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}
