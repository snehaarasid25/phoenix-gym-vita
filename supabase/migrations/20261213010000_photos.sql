-- Owner-editable photos: the fixed photo slots on the pages (hero, about, facilities…) and the gallery.
-- Public (anon) can READ; only admins can write. Any change triggers a rebuild (private.trigger_rebuild).

-- ── Fixed photo slots: one row per replaced slot; no row = the site's built-in photo ──
create table if not exists public.site_images (
  key text primary key check (key ~ '^[A-Za-z0-9]{1,40}$'),            -- e.g. 'hero', 'aboutPrimary', 'strength'
  src text not null check (char_length(src) between 1 and 500),
  alt text not null check (char_length(alt) between 1 and 200),
  ratio real check (ratio is null or ratio between 0.2 and 5),          -- width / height
  position text check (position is null or position ~ '^\d{1,3}% \d{1,3}%$'), -- CSS object-position (focal point)
  updated_at timestamptz not null default now()
);

-- ── Gallery ──────────────────────────────────────────────────────────────
create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  sort int not null default 0,
  src text not null check (char_length(src) between 1 and 500),
  alt text not null check (char_length(alt) between 1 and 200),
  category text not null default 'Interior' check (category in ('Interior', 'Equipment', 'Training', 'Lifestyle')),
  ratio real not null default 1.5 check (ratio between 0.2 and 5),
  visible boolean not null default true,
  created_at timestamptz not null default now()
);

-- ── Row-level security ───────────────────────────────────────────────────
alter table public.site_images enable row level security;
alter table public.gallery_images enable row level security;

create policy "public reads site images" on public.site_images for select to anon, authenticated using (true);
create policy "public reads visible gallery" on public.gallery_images for select to anon, authenticated using (visible or public.is_admin());

create policy "admins write site images" on public.site_images for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins write gallery" on public.gallery_images for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke insert, update, delete on public.site_images, public.gallery_images from anon;

-- ── Photo storage (public bucket; only admins upload/replace/delete) ──────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-photos', 'site-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "admins upload site photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-photos' and public.is_admin());
create policy "admins update site photos" on storage.objects for update to authenticated
  using (bucket_id = 'site-photos' and public.is_admin());
create policy "admins delete site photos" on storage.objects for delete to authenticated
  using (bucket_id = 'site-photos' and public.is_admin());

-- ── Auto-publish ─────────────────────────────────────────────────────────
drop trigger if exists rebuild_on_site_images on public.site_images;
drop trigger if exists rebuild_on_gallery on public.gallery_images;
create trigger rebuild_on_site_images after insert or update or delete on public.site_images for each statement execute function private.trigger_rebuild();
create trigger rebuild_on_gallery after insert or update or delete on public.gallery_images for each statement execute function private.trigger_rebuild();

-- ── Seed the gallery with the website's current photos ───────────────────
insert into public.gallery_images (sort, src, alt, category, ratio)
select * from (values
  (1,  'https://images.unsplash.com/photo-1637666062717-1c6bcfa4a4df', 'Moody gym interior with red accent lighting and weight racks', 'Interior', 1.5),
  (2,  'https://images.unsplash.com/photo-1605296867304-46d5465a13f1', 'Athlete setting up for a heavy deadlift in a dark gym', 'Training', 0.75),
  (3,  'https://images.unsplash.com/photo-1593079831268-3381b0db4a77', 'Wide view of a gym floor with warm lighting', 'Interior', 1.5),
  (4,  'https://images.unsplash.com/photo-1620188526357-ff08e03da266', 'Close-up of a barbell plate on the gym floor', 'Equipment', 1),
  (5,  'https://images.unsplash.com/photo-1550345332-09e3ac987658', 'Focused athlete between sets, black and white', 'Lifestyle', 0.75),
  (6,  'https://images.unsplash.com/photo-1517963879433-6ad2b056d712', 'Lifter setting up for a barbell deadlift', 'Training', 1.5),
  (7,  'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5', 'Athlete gripping a barbell in a squat rack', 'Training', 0.75),
  (8,  'https://images.unsplash.com/photo-1576678927484-cc907957088c', 'Rows of dumbbells with shallow depth of field', 'Equipment', 1.5),
  (9,  'https://images.unsplash.com/photo-1567013127542-490d757e51fc', 'Athlete training with intensity in a strength gym', 'Training', 1),
  (10, 'https://images.unsplash.com/photo-1549060279-7e168fcee0c2', 'Hand gripping a barbell in warm gym light', 'Equipment', 0.75),
  (11, 'https://images.unsplash.com/photo-1623874514711-0f321325f318', 'Industrial-style gym with high ceilings and racks', 'Interior', 1.5),
  (12, 'https://images.unsplash.com/photo-1554284126-aa88f22d8b74', 'Members training with dumbbells, black and white', 'Lifestyle', 1)
) as v(sort, src, alt, category, ratio)
where not exists (select 1 from public.gallery_images);
