import { cta } from '../config/site'
import type { MembershipPlan } from '../types'
import { remote } from './remote'

/**
 * Membership plans — prices from the owner's brochure.
 * The live plans come from Supabase (owner edits them in /admin → Plans). This
 * built-in list is only the fallback used when the Supabase snapshot is empty.
 */
const builtInPlans: MembershipPlan[] = [
  {
    id: 'monthly',
    name: 'Monthly',
    duration: '1 Month',
    price: 1299,
    priceNote: '/ month',
    benefits: ['Full gym floor access', 'Strength & cardio zones', 'Orientation on first visit'],
    verified: true,
  },
  {
    id: 'quarterly',
    name: 'Quarterly',
    duration: '3 Months',
    price: 3299,
    priceNote: '3 months',
    benefits: ['Everything in Monthly', 'Enough time to build a real habit', 'Progress check-ins'],
    verified: true,
  },
  {
    id: 'half-yearly',
    name: 'Half-Yearly',
    duration: '6 Months',
    price: 4499,
    priceNote: '≈ ₹750 / month',
    benefits: ['Everything in Quarterly', 'Long-term programme guidance', 'Priority trainer support'],
    verified: true,
  },
  {
    id: 'annual',
    name: 'Annual',
    duration: '12 Months',
    price: 7999,
    priceNote: '≈ ₹667 / month',
    benefits: ['Everything in Half-Yearly', 'A full year of training', 'Best for serious transformation'],
    highlight: true,
    highlightLabel: 'Full-year commitment',
    verified: true,
  },
  {
    id: 'womens-special',
    name: "Women's Special",
    duration: '12 Months',
    price: 6999,
    priceNote: '≈ ₹583 / month',
    benefits: ["Access to women's-only batches (3–5 PM)", 'Full gym floor + yoga access', 'Priority trainer support'],
    verified: true,
  },
  {
    id: 'couple',
    name: 'Couple Offer',
    duration: '12 Months · for two',
    price: 12999,
    priceNote: 'for two · 12 months',
    benefits: ['Full-year membership for two', 'Train together, keep each other consistent', 'Shared progress check-ins'],
    verified: true,
  },
  {
    id: 'yoga-batch',
    name: 'Yoga Batch',
    duration: 'per month',
    price: 499,
    priceNote: '/ month',
    benefits: ['Daily yoga batch (7–8 AM)', 'Dedicated yoga & meditation area', 'For members and non-members alike'],
    verified: true,
  },
]

/** Plans: owner-managed in /admin → Plans (Supabase), else the built-in list above. */
export const plans: MembershipPlan[] = remote.plans?.length
  ? remote.plans.map((p) => ({
      id: p.id,
      name: p.name,
      duration: p.duration,
      price: p.price,
      priceNote: p.price_note ?? undefined,
      benefits: p.benefits,
      highlight: p.highlight,
      highlightLabel: p.highlight_label ?? undefined,
      verified: true,
    }))
  : builtInPlans

export const membershipNote = `${cta.status}. Plans and pricing are being finalised, so message us to register your interest and hear about opening offers first.`
