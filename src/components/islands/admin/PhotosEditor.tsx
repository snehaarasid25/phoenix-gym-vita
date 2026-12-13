import { useCallback, useEffect, useState } from 'react'
import { ArrowCounterClockwise, ArrowDown, ArrowUp, Camera, Crosshair, ImageSquare } from '@phosphor-icons/react'
import { field, LIVE_NOTE, supabase } from './client'
import { DeleteBtn, Field, Panel, SaveBtn, Toggle, useTable, type Notify } from './ContentEditors'
import { defaultImages, IMAGE_SLOTS } from '../../../config/images'
import type { GalleryImage, ImageAsset } from '../../../types'
import { sized } from '../../../utils/image'
import { cn } from '../../../utils/cn'

/* ── Upload: resize in the browser into a few WebP widths (fast pages, no EXIF/location data) ── */
const BUCKET = 'site-photos'
const TARGET_WIDTHS = [640, 1080, 1600, 2400]
const MAX_FILE = 25 * 1024 * 1024

/** Uploads `<uuid>-<w>.webp` for each width; returns src as `…/<uuid>-{w:640,1080,…}.webp` (see utils/image.ts). */
async function uploadPhoto(file: File): Promise<{ src: string; ratio: number; small: boolean }> {
  if (!file.type.startsWith('image/')) throw new Error(`${file.name} isn’t a photo.`)
  if (file.size > MAX_FILE) throw new Error(`${file.name} is over 25 MB.`)
  const bmp = await createImageBitmap(file)
  const { width: W, height: H } = bmp
  const top = Math.min(W, TARGET_WIDTHS.at(-1)!)
  const widths = [...TARGET_WIDTHS.filter((w) => w < top), top]
  const id = crypto.randomUUID()
  try {
    for (const w of widths) {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = Math.round((H * w) / W)
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not process the photo.'))), 'image/webp', 0.82))
      const { error } = await supabase!.storage.from(BUCKET).upload(`${id}-${w}.webp`, blob, { contentType: 'image/webp', cacheControl: '31536000' })
      if (error) throw error
    }
  } catch (e) {
    await removeFiles(`/${BUCKET}/${id}-{w:${widths.join(',')}}.webp`)
    throw e
  } finally {
    bmp.close()
  }
  const first = supabase!.storage.from(BUCKET).getPublicUrl(`${id}-${widths[0]}.webp`).data.publicUrl
  return { src: first.replace(`-${widths[0]}.webp`, `-{w:${widths.join(',')}}.webp`), ratio: Math.round((W / H) * 1000) / 1000, small: W < 1200 }
}

/** Storage paths behind a src, if it is one of our uploads (built-in and Unsplash photos are left alone). */
function storedPaths(src: string | null | undefined): string[] {
  const name = src?.split(`/${BUCKET}/`)[1]
  if (!name) return []
  const m = name.match(/\{w:([\d,]+)\}/)
  return m ? m[1].split(',').map((w) => name.replace(m[0], w)) : [name]
}
async function removeFiles(...srcs: (string | null | undefined)[]) {
  const paths = srcs.flatMap(storedPaths)
  if (paths.length) await supabase!.storage.from(BUCKET).remove(paths)
}

/* ── Preview with a click-to-set focal point (CSS object-position) ── */
const parsePos = (p?: string | null) => {
  const m = p?.match(/^(\d{1,3})% (\d{1,3})%$/)
  return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 50, y: 50 }
}
function FocalPreview({ src, alt, position, onPick }: { src: string; alt: string; position: string | null; onPick?: (pos: string) => void }) {
  const { x, y } = parsePos(position)
  return (
    <div className="relative overflow-hidden rounded-xl bg-ash-950/60">
      <img
        src={sized(src, 640)}
        alt={alt}
        className={cn('block h-auto w-full', onPick && 'cursor-crosshair')}
        onClick={(e) => {
          if (!onPick) return
          const r = e.currentTarget.getBoundingClientRect()
          const px = Math.round(((e.clientX - r.left) / r.width) * 100)
          const py = Math.round(((e.clientY - r.top) / r.height) * 100)
          onPick(`${Math.min(100, Math.max(0, px))}% ${Math.min(100, Math.max(0, py))}%`)
        }}
      />
      {onPick && (
        <span
          aria-hidden
          className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-500/60 shadow-[0_0_0_2px_rgba(0,0,0,0.5)]"
          style={{ left: `${x}%`, top: `${y}%` }}
        />
      )}
    </div>
  )
}

function UploadBtn({ onFiles, busy, multiple, children }: { onFiles: (files: File[]) => void; busy?: boolean; multiple?: boolean; children: React.ReactNode }) {
  return (
    <label
      className={cn(
        'inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-500/50 px-5 font-mono text-xs font-semibold tracking-[0.14em] text-brand-300 uppercase hover:border-brand-400 hover:bg-brand-500/10',
        busy && 'pointer-events-none opacity-60',
      )}
    >
      <Camera className="size-4" weight="bold" /> {busy ? 'Uploading…' : children}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
    </label>
  )
}

/* ── Website photos: fixed slots (hero, about, facilities…) ──────────────── */
interface SlotRow {
  key: string
  src: string
  alt: string
  ratio: number | null
  position: string | null
}
type SlotKey = (typeof IMAGE_SLOTS)[number]['key']

function SlotsEditor({ notify }: { notify: Notify }) {
  const [saved, setSaved] = useState<Record<string, SlotRow> | null>(null)
  const [setupError, setSetupError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, SlotRow>>({})
  const [busy, setBusy] = useState<string | null>(null)

  const reload = useCallback(() => {
    supabase!
      .from('site_images')
      .select('key,src,alt,ratio,position')
      .then(({ data, error }) => {
        if (error) {
          notify(error.message, true)
          // Table/relation missing (42P01) or policy issue — render empty state so the owner isn't stuck on "Loading…"
          const missing = /relation.*does not exist|42P01/i.test(error.message)
          setSetupError(missing ? 'The Photos tables are not set up yet. Ask the developer to apply migration “20261213010000_photos.sql” in Supabase.' : error.message)
          setSaved({})
          setDrafts({})
          return
        }
        setSetupError(null)
        setSaved(Object.fromEntries((data ?? []).map((r) => [r.key, r as SlotRow])))
        setDrafts({})
      })
  }, [notify])
  useEffect(() => reload(), [reload])

  /** What the site shows for a slot when it has no replacement of its own. */
  const fallback = (key: SlotKey): SlotRow => {
    if (key === 'heroMobile' && saved?.hero) return { ...saved.hero, key }
    const d: ImageAsset = defaultImages[key]
    return { key, src: d.src, alt: d.alt, ratio: d.ratio ?? null, position: d.position ?? null }
  }
  const current = (key: SlotKey) => drafts[key] ?? saved?.[key] ?? fallback(key)
  const patch = (key: SlotKey, p: Partial<SlotRow>) => setDrafts((ds) => ({ ...ds, [key]: { ...current(key), ...p } }))

  const upload = async (key: SlotKey, file: File) => {
    setBusy(key)
    try {
      const { src, ratio, small } = await uploadPhoto(file)
      const prev = drafts[key]
      if (prev && prev.src !== saved?.[key]?.src) await removeFiles(prev.src) // an earlier unsaved upload
      setDrafts((ds) => ({ ...ds, [key]: { key, src, ratio, alt: '', position: '50% 50%' } }))
      notify(small ? 'Photo uploaded, but it’s quite small (under 1200px wide) and may look soft. Describe it, then tap Save.' : 'Photo uploaded. Describe it, then tap Save to publish.')
    } catch (e) {
      notify((e as Error).message, true)
    }
    setBusy(null)
  }
  const cancel = async (key: SlotKey) => {
    const d = drafts[key]
    if (d && d.src !== saved?.[key]?.src && d.src !== fallback(key).src) await removeFiles(d.src)
    setDrafts((ds) => {
      const next = { ...ds }
      delete next[key]
      return next
    })
  }
  const save = async (key: SlotKey) => {
    const d = current(key)
    if (!d.alt.trim()) return notify('Add a short description of the photo (for Google and screen readers).', true)
    setBusy(key)
    const { error } = await supabase!.from('site_images').upsert({ ...d, key, alt: d.alt.trim(), updated_at: new Date().toISOString() })
    setBusy(null)
    if (error) return notify(error.message, true)
    const old = saved?.[key]?.src
    if (old && old !== d.src) await removeFiles(old)
    notify(LIVE_NOTE)
    reload()
  }
  const restore = async (key: SlotKey, label: string) => {
    if (!window.confirm(`Put the original photo back for “${label}”?`)) return
    setBusy(key)
    const { error } = await supabase!.from('site_images').delete().eq('key', key)
    setBusy(null)
    if (error) return notify(error.message, true)
    await removeFiles(saved?.[key]?.src, drafts[key]?.src)
    notify(LIVE_NOTE)
    reload()
  }

  if (!saved) return <p className="text-sm text-ash-400">Loading…</p>
  return (
    <div className="space-y-4">
      {setupError && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          <p className="font-semibold">Photos tab isn’t ready yet</p>
          <p className="mt-1 text-amber-100/85">{setupError}</p>
        </div>
      )}
      <p className="text-sm text-ash-400">
        Every photo on the website pages. Upload a new one to replace it, and tap the photo to choose the spot that must stay in view when it’s cropped (on phones, for example). Landscape photos at least 1600px wide work best.
      </p>
      {IMAGE_SLOTS.map(({ key, label, where }) => {
        const d = current(key)
        const replaced = !!saved[key]
        const dirty = !!drafts[key]
        return (
          <Panel key={key}>
            <div className="grid gap-5 sm:grid-cols-[minmax(0,15rem)_1fr]">
              <div>
                <FocalPreview src={d.src} alt={d.alt} position={d.position} onPick={(position) => patch(key, { position })} />
                <p className="mt-2 flex items-center gap-1.5 text-xs text-ash-400">
                  <Crosshair className="size-3.5" /> Tap the photo to set the focus point
                </p>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-bone">{label}</h3>
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 font-mono text-[0.6rem] tracking-[0.14em] uppercase',
                      dirty ? 'border-amber-400/50 text-amber-200' : replaced ? 'border-emerald-400/50 text-emerald-200' : 'border-bone/15 text-ash-400',
                    )}
                  >
                    {dirty ? 'Unsaved' : replaced ? 'Replaced' : 'Original'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-ash-400">{where}</p>
                <Field label="Describe the photo" className="mt-4">
                  <input className={field} maxLength={200} value={d.alt} onChange={(e) => patch(key, { alt: e.target.value })} placeholder="e.g. Members training on the strength floor at Phoenix Gym" />
                </Field>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <UploadBtn busy={busy === key} onFiles={([f]) => upload(key, f)}>
                    Upload new photo
                  </UploadBtn>
                  {dirty && (
                    <>
                      <SaveBtn onClick={() => save(key)} busy={busy === key} />
                      <button type="button" onClick={() => cancel(key)} className="h-11 px-3 text-sm text-ash-400 underline underline-offset-4 hover:text-bone">
                        Cancel
                      </button>
                    </>
                  )}
                  {replaced && !dirty && (
                    <button
                      type="button"
                      onClick={() => restore(key, label)}
                      className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-ash-400 hover:bg-bone/5 hover:text-bone"
                    >
                      <ArrowCounterClockwise className="size-4" /> Restore original
                    </button>
                  )}
                </div>
              </div>
            </div>
          </Panel>
        )
      })}
    </div>
  )
}

/* ── Gallery: add / edit / reorder / hide / delete ───────────────────────── */
type Category = GalleryImage['category']
const CATEGORIES: Category[] = ['Interior', 'Equipment', 'Training', 'Lifestyle']
const GENERIC_ALT = 'Inside Phoenix Gym, Vita'

interface GalleryRow {
  id: string
  sort: number
  src: string
  alt: string
  category: Category
  ratio: number
  visible: boolean
  /** Replaced-but-unsaved: the src the database still has (its files are removed after saving). */
  _oldSrc?: string
}

function GalleryEditor({ notify }: { notify: Notify }) {
  const [rows, setRows, reload] = useTable<GalleryRow>('gallery_images', 'sort', notify)
  const [busy, setBusy] = useState<string | null>(null)
  const [cat, setCat] = useState<Category>('Interior')
  const patch = (id: string, p: Partial<GalleryRow>) => setRows((rs) => rs!.map((r) => (r.id === id ? { ...r, ...p } : r)))

  const addPhotos = async (files: File[]) => {
    setBusy('add')
    const done: { src: string; ratio: number }[] = []
    let small = 0
    for (const [i, file] of files.entries()) {
      notify(`Uploading ${i + 1} of ${files.length}…`)
      try {
        const up = await uploadPhoto(file)
        done.push(up)
        if (up.small) small++
      } catch (e) {
        notify((e as Error).message, true)
      }
    }
    if (done.length) {
      const start = Math.max(0, ...(rows ?? []).map((r) => r.sort)) + 1
      const { error } = await supabase!
        .from('gallery_images')
        .insert(done.map((d, i) => ({ ...d, sort: start + i, alt: GENERIC_ALT, category: cat, visible: true })))
      if (error) {
        await removeFiles(...done.map((d) => d.src))
        notify(error.message, true)
      } else {
        notify(`Added ${done.length} photo${done.length > 1 ? 's' : ''} to ${cat}.${small ? ` ${small} ${small > 1 ? 'are' : 'is'} small and may look soft.` : ''} Give each a short description below. ${LIVE_NOTE}`)
        reload()
      }
    }
    setBusy(null)
  }
  const replace = async (r: GalleryRow, file: File) => {
    setBusy(r.id)
    try {
      const { src, ratio } = await uploadPhoto(file)
      if (r._oldSrc) await removeFiles(r.src) // an earlier unsaved replacement
      patch(r.id, { src, ratio, _oldSrc: r._oldSrc ?? r.src })
      notify('Photo replaced. Tap Save to publish it.')
    } catch (e) {
      notify((e as Error).message, true)
    }
    setBusy(null)
  }
  const save = async (r: GalleryRow) => {
    if (!r.alt.trim()) return notify('Add a short description of the photo.', true)
    setBusy(r.id)
    const { id, _oldSrc, ...rest } = r
    const { error } = await supabase!.from('gallery_images').update({ ...rest, alt: r.alt.trim() }).eq('id', id)
    setBusy(null)
    if (error) return notify(error.message, true)
    if (_oldSrc) await removeFiles(_oldSrc)
    notify(LIVE_NOTE)
    reload()
  }
  const remove = async (r: GalleryRow) => {
    if (!window.confirm('Delete this photo from the gallery? (Tip: untick “Show on website” to hide it instead.)')) return
    const { error } = await supabase!.from('gallery_images').delete().eq('id', r.id)
    if (error) return notify(error.message, true)
    await removeFiles(r.src, r._oldSrc)
    notify(LIVE_NOTE)
    reload()
  }
  /** Swap a photo with its neighbour inside the same section (the list shown). */
  const move = async (list: GalleryRow[], i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= list.length) return
    const a = list[i]
    const b = list[j]
    // Only the order changes: unsaved edits on either card are not published by reordering
    const setSort = (id: string, sort: number) => supabase!.from('gallery_images').update({ sort }).eq('id', id)
    const results = await Promise.all([setSort(a.id, b.sort === a.sort ? a.sort + dir : b.sort), setSort(b.id, a.sort)])
    const error = results.find((r) => r.error)?.error
    if (error) notify(error.message, true)
    else reload()
  }

  if (!rows) return <p className="text-sm text-ash-400">Loading…</p>
  const shown = rows.filter((r) => r.visible).length
  const list = rows.filter((r) => r.category === cat)
  const count = (c: Category) => rows.filter((r) => r.category === c).length
  return (
    <div className="space-y-4">
      <p className="text-sm text-ash-400">
        The “Inside the fire” gallery on the home page, grouped by section. Visitors can filter by these sections; a section with no photos is hidden. {rows.length} photo{rows.length === 1 ? '' : 's'} in total, {shown} shown.
      </p>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Gallery sections">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={cat === c}
            onClick={() => setCat(c)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full border px-4 font-mono text-xs font-semibold tracking-[0.14em] uppercase transition-colors',
              cat === c ? 'border-brand-400 bg-brand-500/20 text-brand-200' : 'border-bone/15 text-ash-300 hover:border-brand-400 hover:text-bone',
            )}
          >
            {c}
            <span className={cn('rounded-full px-2 py-0.5 text-[0.65rem]', cat === c ? 'bg-brand-400/25' : 'bg-bone/10')}>{count(c)}</span>
          </button>
        ))}
      </div>

      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ash-300">
          <span className="font-medium text-bone">{cat}</span>: {list.length} photo{list.length === 1 ? '' : 's'}, {list.filter((r) => r.visible).length} shown
        </p>
        <UploadBtn multiple busy={busy === 'add'} onFiles={addPhotos}>
          Add photos to {cat}
        </UploadBtn>
      </Panel>

      {list.length === 0 && (
        <p className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-bone/15 p-6 text-sm text-ash-400">
          <ImageSquare className="size-5" /> No {cat} photos yet. This section is hidden on the website until you add some.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((r, i) => (
          <Panel key={r.id} className={cn('flex flex-col p-4 sm:p-4', !r.visible && 'opacity-70')}>
            <label className="group relative block cursor-pointer overflow-hidden rounded-xl bg-ash-950/60" title="Replace photo">
              <img src={sized(r.src, 640)} alt={r.alt} className="block h-auto w-full" style={{ aspectRatio: r.ratio }} />
              <span className="absolute inset-0 grid place-items-center bg-ash-950/60 font-mono text-xs tracking-[0.14em] text-bone uppercase opacity-0 transition-opacity group-hover:opacity-100">
                {busy === r.id ? 'Uploading…' : 'Replace photo'}
              </span>
              <span className="absolute top-2 left-2 rounded-full bg-ash-950/80 px-2.5 py-0.5 font-mono text-[0.6rem] tracking-[0.14em] text-bone">#{i + 1}</span>
              {r._oldSrc && <span className="absolute top-2 right-2 rounded-full bg-amber-500/90 px-2.5 py-0.5 font-mono text-[0.6rem] tracking-[0.14em] text-ink uppercase">Unsaved</span>}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) replace(r, f)
                }}
              />
            </label>
            <div className="mt-3 space-y-3">
              <Field label="Describe the photo">
                <input className={cn(field, r.alt === GENERIC_ALT && 'border-amber-400/50')} maxLength={200} value={r.alt} onChange={(e) => patch(r.id, { alt: e.target.value })} />
              </Field>
              {r.alt === GENERIC_ALT && <p className="-mt-1.5 text-xs text-amber-200">Say what’s in the photo, e.g. “Dumbbell rack by the mirror wall”.</p>}
              <Field label="Move to section">
                <select className={field} value={r.category} onChange={(e) => patch(r.id, { category: e.target.value as Category })}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-ash-900">
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              {r.category !== cat && <p className="-mt-1.5 text-xs text-amber-200">Tap Save to move it to {r.category}.</p>}
              <Toggle checked={r.visible} onChange={(v) => patch(r.id, { visible: v })} label="Show on website" />
            </div>
            <div className="mt-auto flex items-center gap-2 pt-4">
              <SaveBtn onClick={() => save(r)} busy={busy === r.id} />
              <button type="button" onClick={() => move(list, i, -1)} disabled={i === 0} aria-label="Move earlier" className="grid size-10 place-items-center rounded-full border border-bone/15 text-ash-300 hover:border-brand-400 disabled:opacity-30">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => move(list, i, 1)} disabled={i === list.length - 1} aria-label="Move later" className="grid size-10 place-items-center rounded-full border border-bone/15 text-ash-300 hover:border-brand-400 disabled:opacity-30">
                <ArrowDown className="size-4" />
              </button>
              <span className="ml-auto">
                <DeleteBtn onClick={() => remove(r)} label="Delete photo" />
              </span>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  )
}

/* ── Tab ──────────────────────────────────────────────────────────────── */
export function PhotosEditor({ notify }: { notify: Notify }) {
  const [view, setView] = useState<'pages' | 'gallery'>('pages')
  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-full border border-bone/15 p-1" role="group" aria-label="Which photos">
        {(
          [
            ['pages', 'Website photos'],
            ['gallery', 'Gallery'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={cn('h-10 rounded-full px-5 font-mono text-xs font-semibold tracking-[0.14em] uppercase transition-colors', view === id ? 'bg-bone text-ash-950' : 'text-ash-300 hover:text-bone')}
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'pages' ? <SlotsEditor notify={notify} /> : <GalleryEditor notify={notify} />}
    </div>
  )
}
