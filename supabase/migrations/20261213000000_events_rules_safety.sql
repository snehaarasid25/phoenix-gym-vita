-- Owner-editable brochure content: monthly events, gym rules, safety & technology features.
-- Public (anon) can READ what's visible; only admins can write. Any change triggers a rebuild.

-- ── Monthly events (trekking, cricket, badminton, challenges, webinars, attendance comps) ──
create table if not exists public.events (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  sort int not null default 0,
  title text not null check (char_length(title) between 1 and 60),
  description text check (description is null or char_length(description) <= 300),
  icon text check (icon is null or char_length(icon) <= 40),   -- Phosphor icon name, e.g. 'Mountains'
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ── Gym rules (house rules shown on About / FAQ) ──────────────────────────
create table if not exists public.gym_rules (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  sort int not null default 0,
  text text not null check (char_length(text) between 1 and 200),
  icon text check (icon is null or char_length(icon) <= 40),
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ── Safety & technology features (CCTV, first-aid, app, sanitisation…) ────
create table if not exists public.safety_features (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  sort int not null default 0,
  title text not null check (char_length(title) between 1 and 80),
  icon text check (icon is null or char_length(icon) <= 40),
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ── Row-level security ───────────────────────────────────────────────────
alter table public.events enable row level security;
alter table public.gym_rules enable row level security;
alter table public.safety_features enable row level security;

create policy "public reads visible events" on public.events for select to anon, authenticated using (visible or public.is_admin());
create policy "public reads visible rules" on public.gym_rules for select to anon, authenticated using (visible or public.is_admin());
create policy "public reads visible safety" on public.safety_features for select to anon, authenticated using (visible or public.is_admin());

create policy "admins write events" on public.events for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins write rules" on public.gym_rules for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins write safety" on public.safety_features for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke insert, update, delete on public.events, public.gym_rules, public.safety_features from anon;

-- ── Auto-publish: changes ping the Netlify build hook (function from 20261125010000) ──
drop trigger if exists rebuild_on_events on public.events;
drop trigger if exists rebuild_on_rules on public.gym_rules;
drop trigger if exists rebuild_on_safety on public.safety_features;
create trigger rebuild_on_events after insert or update or delete on public.events for each statement execute function private.trigger_rebuild();
create trigger rebuild_on_rules after insert or update or delete on public.gym_rules for each statement execute function private.trigger_rebuild();
create trigger rebuild_on_safety after insert or update or delete on public.safety_features for each statement execute function private.trigger_rebuild();

-- ── Seed from the owner's brochure ────────────────────────────────────────
insert into public.events (id, sort, title, description, icon) values
  ('trekking',       1, 'Trekking',                            'Quarterly group treks around Sangli for a change of scenery, cardio, teamwork and recovery.', 'Mountains'),
  ('cricket',        2, 'Cricket',                             'Friendly gym cricket matches: conditioning dressed up as a weekend game.',                  'Baseball'),
  ('badminton',      3, 'Badminton',                           'Court sessions for agility, reflex and cross-training.',                                     'Shuttlecock'),
  ('fitness-challenges', 4, 'Fitness Challenges',              'Monthly challenges (plank, push-up, step counts and more) with small prizes.',             'Trophy'),
  ('guest-sessions', 5, 'Guest Sessions & Fitness Webinars',   'Guest coaches, nutritionists and doctors drop in for live sessions and online webinars.',    'ChalkboardTeacher'),
  ('attendance-comp', 6, 'Attendance Competitions',            'Show up and win: top attendance each month earns gym gifts.',                               'Medal')
on conflict (id) do nothing;

insert into public.gym_rules (id, sort, text, icon) values
  ('clean-shoes',    1, 'Separate clean shoes are a must',                                        'Sneaker'),
  ('napkin',         2, 'Always use a napkin',                                                    'HandWaving'),
  ('rerack-weights', 3, 'Put weights back where you picked them from',                            'Barbell'),
  ('no-smoking',     4, 'No smoking or tobacco',                                                  'Prohibit'),
  ('no-steroids',    5, 'No steroids allowed',                                                    'Pill'),
  ('respect-women',  6, 'Any misbehaviour, especially with women, leads to suspension or termination of membership', 'ShieldWarning')
on conflict (id) do nothing;

insert into public.safety_features (id, sort, title, icon) values
  ('cctv',           1, '24×7 CCTV Surveillance',                     'VideoCamera'),
  ('first-aid',      2, 'First-Aid Kit & Emergency Medical Kit',      'FirstAid'),
  ('gym-app',        3, 'Gym Application & Mobile App Facility',      'DeviceMobile'),
  ('sanitisation',   4, 'Weekly Sanitization of Gym Equipment',       'SprayBottle'),
  ('music-ambience', 5, 'Premium Music & Ambience',                   'MusicNote')
on conflict (id) do nothing;
