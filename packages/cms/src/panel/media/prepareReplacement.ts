import { isVideoMime, maxBytesFor, MEDIA_MIME_TYPES, mediaTypeOf } from '../../core/media'
import { sha256Hex } from './hashBlob'
import { probeVideo } from './probeVideo'
import processImage from './processImage'
import { MAX_MB, rejectReason } from './uploadChecks'
import type { TranslatorType } from '../../core/i18n/types'
import type { MediaItemType } from '../../core/media'

export interface ReplacementType {
  file: File
  // What goes up: images are re-encoded like any upload, PDFs and videos as they are.
  blob: Blob
  mime: string
  width: number | null
  height: number | null
  blurDataUrl: string | null
  duration: number | null
  hash: string | null
}

export type PreparedReplacementType = { ok: true, replacement: ReplacementType } | { ok: false, message: string }

// "imagen", "PDF", "video": what the error asks for.
export const replaceTypeLabel = (mime: string, { t }: Pick<TranslatorType, 't'>) => t(`media.replace.types.${mediaTypeOf(mime)}`)

// The checks and processing of an upload, plus the kind of the file it replaces.
export const prepareReplacement = async (file: File, current: MediaItemType, { t, translate }: Pick<TranslatorType, 't' | 'translate'>): Promise<PreparedReplacementType> => {
  const kind = mediaTypeOf(current.mime)
  if (!MEDIA_MIME_TYPES.includes(file.type) || mediaTypeOf(file.type) !== kind) {
    return { ok: false, message: t('errors.media.replaceType', { type: replaceTypeLabel(current.mime, { t }) }) }
  }
  const reason = rejectReason(file, kind)
  if (reason) return { ok: false, message: translate(reason.key, { max: reason.max ?? MAX_MB }) }

  const hash = await sha256Hex(file).catch(() => null)
  if (isVideoMime(file.type)) {
    const probe = await probeVideo(file).catch(() => null)
    if (probe?.fastStart !== true) return { ok: false, message: t(probe ? 'media.uploader.errors.notFastStart' : 'media.uploader.errors.unreadableVideo') }
    return { ok: true, replacement: { file, blob: file, mime: file.type, width: probe.width, height: probe.height, blurDataUrl: null, duration: probe.duration, hash } }
  }

  try {
    const processed = await processImage(file)
    if (processed.blob.size > maxBytesFor(processed.mime)) return { ok: false, message: t('media.uploader.errors.tooLargeCompressed', { max: MAX_MB }) }
    return { ok: true, replacement: { file, ...processed, duration: null, hash } }
  } catch {
    return { ok: false, message: t('media.uploader.errors.unreadable') }
  }
}

// More than 10 % off: the site's crops and aspect boxes may show it differently.
export const changesShape = (current: Pick<MediaItemType, 'width' | 'height'>, next: Pick<ReplacementType, 'width' | 'height'>) => {
  if (!current.width || !current.height || !next.width || !next.height) return false
  return Math.abs((next.width / next.height) / (current.width / current.height) - 1) > 0.1
}
