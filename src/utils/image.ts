const UNSPLASH = 'images.unsplash.com'

export const isUnsplash = (src: string) => src.includes(UNSPLASH)

/**
 * Responsive variants use a width placeholder in the file name:
 *  - `{w}`           local images from photos/enhance.py, e.g. '/images/phoenix/hero-gym-{w}.webp' (LOCAL_WIDTHS)
 *  - `{w:640,1080}`  photos uploaded in /admin, which lists the widths it actually created
 */
const LOCAL_WIDTHS = [640, 960, 1280, 1600, 2000, 2560, 3200]
const VARIANT = /\{w(?::([\d,]+))?\}/

function variant(src: string) {
  const m = src.match(VARIANT)
  if (!m) return null
  const widths = m[1] ? m[1].split(',').map(Number).filter(Boolean).sort((a, b) => a - b) : LOCAL_WIDTHS
  return { widths, at: (w: number) => src.replace(VARIANT, String(w)) }
}

/** URL for an image at (at least) the requested display width. */
export function sized(src: string, width: number, quality = 72) {
  const v = variant(src)
  if (v) return v.at(v.widths.find((x) => x >= width) ?? v.widths[v.widths.length - 1])
  if (!isUnsplash(src)) return src
  const url = new URL(src)
  url.searchParams.set('auto', 'format')
  url.searchParams.set('fit', 'crop')
  url.searchParams.set('w', String(width))
  url.searchParams.set('q', String(quality))
  return url.toString()
}

const DEFAULT_WIDTHS = [480, 768, 1080, 1440, 1920]

export function srcSet(src: string, widths = DEFAULT_WIDTHS, quality?: number) {
  const v = variant(src)
  if (v) return v.widths.map((w) => `${v.at(w)} ${w}w`).join(', ')
  if (!isUnsplash(src)) return undefined
  return widths.map((w) => `${sized(src, w, quality)} ${w}w`).join(', ')
}
