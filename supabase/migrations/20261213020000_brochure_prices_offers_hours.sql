-- Sync the live content (plans, offers, opening hours) to the owner's brochure.
-- Safe to re-run: plans use UPSERT, offers use stable UUIDs with ON CONFLICT DO NOTHING,
-- and hours is a single-row UPDATE on site_settings.

-- ── Membership plans: brochure prices + 3 new plans (Women's, Couple, Yoga) ──
insert into public.plans (id, sort, name, duration, price, price_note, benefits, highlight, highlight_label, visible) values
  ('monthly',        1, 'Monthly',         '1 Month',              1299,  '/ month',           array['Full gym floor access', 'Strength & cardio zones', 'Orientation on first visit'],                 false, null,                     true),
  ('quarterly',      2, 'Quarterly',       '3 Months',             3299,  '3 months',          array['Everything in Monthly', 'Enough time to build a real habit', 'Progress check-ins'],               false, null,                     true),
  ('half-yearly',    3, 'Half-Yearly',     '6 Months',             4499,  '≈ ₹750 / month',   array['Everything in Quarterly', 'Long-term programme guidance', 'Priority trainer support'],            false, null,                     true),
  ('annual',         4, 'Annual',          '12 Months',            7999,  '≈ ₹667 / month',   array['Everything in Half-Yearly', 'A full year of training', 'Best for serious transformation'],       true,  'Full-year commitment',   true),
  ('womens-special', 5, 'Women''s Special','12 Months',            6999,  '≈ ₹583 / month',   array['Access to women''s-only batches (3–5 PM)', 'Full gym floor + yoga access', 'Priority trainer support'], false, null,                   true),
  ('couple',         6, 'Couple Offer',    '12 Months · for two',  12999, 'for two · 12 months', array['Full-year membership for two', 'Train together, keep each other consistent', 'Shared progress check-ins'], false, null,                true),
  ('yoga-batch',     7, 'Yoga Batch',      'per month',            499,   '/ month',           array['Daily yoga batch (7–8 AM)', 'Dedicated yoga & meditation area', 'For members and non-members alike'], false, null,                    true)
on conflict (id) do update set
  sort            = excluded.sort,
  name            = excluded.name,
  duration        = excluded.duration,
  price           = excluded.price,
  price_note      = excluded.price_note,
  benefits        = excluded.benefits,
  highlight       = excluded.highlight,
  highlight_label = excluded.highlight_label,
  visible         = excluded.visible,
  updated_at      = now();

-- ── Special offers (brochure "Special Offers — LIMITED") ──────────────────
-- Stable UUIDs so re-runs don't duplicate; kept active for ~1 year by default,
-- adjust via /admin → Offers if plans change.
insert into public.offers (id, title, description, discount_percent, plan_ids, starts_on, ends_on, active) values
  ('4a000000-0000-0000-0000-000000000001'::uuid, 'Freebies for the first 100 members',
     'Walk-in offer for the first 100 memberships at Phoenix Gym Vita.',
     null, array['annual', 'womens-special', 'couple'],
     '2026-12-01'::date, '2027-06-30'::date, true),
  ('4a000000-0000-0000-0000-000000000002'::uuid, '300 days attendance in a year: 5 members get full fees back',
     'Show up for 300 days in a membership year and you could be one of five members who get the full fee refunded.',
     null, array['annual', 'womens-special', 'couple'],
     '2026-12-01'::date, '2027-12-31'::date, true),
  ('4a000000-0000-0000-0000-000000000003'::uuid, 'Special discount for police personnel',
     'Valid ID required at the front desk.',
     null, array[]::text[],
     '2026-12-01'::date, '2027-12-31'::date, true)
on conflict (id) do nothing;

-- ── Opening hours: brochure morning / evening / batch / steam bath rows ──
update public.site_settings
set hours = '[
  { "days": "Mon – Sat (Morning)",   "hours": "5:00 AM – 11:00 AM" },
  { "days": "Mon – Sat (Evening)",   "hours": "3:00 PM – 10:00 PM" },
  { "days": "Yoga batch",            "hours": "7:00 AM – 8:00 AM" },
  { "days": "Meditation batch",      "hours": "8:00 AM – 9:00 AM" },
  { "days": "Women''s special batch","hours": "3:00 PM – 5:00 PM" },
  { "days": "Steam bath — Men",      "hours": "Wed & Thu · 7–10 AM, 6–9 PM" },
  { "days": "Steam bath — Women",    "hours": "Saturday · 7–10 AM, 6–9 PM" }
]'::jsonb,
    launch_status = 'prebooking-open',   -- the site goes live on the day pre-booking opens
    updated_at = now()
where id = 1;
