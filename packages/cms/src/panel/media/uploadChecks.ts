import { MAX_MEDIA_BYTES, MAX_RAW_IMAGE_BYTES, MAX_VIDEO_BYTES, MEDIA_MIME_TYPES, mediaTypeOf } from '../../core/media'
import type { MessageKeyType } from '../../core/i18n/types'
import type { MediaTypeType } from '../../core/media'

export const MAX_MB = MAX_MEDIA_BYTES / 1024 / 1024

export const MAX_RAW_IMAGE_MB = MAX_RAW_IMAGE_BYTES / 1024 / 1024

export const MAX_VIDEO_MB = MAX_VIDEO_BYTES / 1024 / 1024

export const ACCEPT: Record<MediaTypeType | 'any', string> = {
  image: 'image/jpeg,image/png,image/webp,image/avif,image/gif',
  document: 'application/pdf',
  video: 'video/mp4,video/webm',
  any: MEDIA_MIME_TYPES.join(',')
}

const ONLY: Record<MediaTypeType, MessageKeyType> = {
  image: 'media.uploader.errors.onlyImages',
  document: 'media.uploader.errors.onlyDocuments',
  video: 'media.uploader.errors.onlyVideos'
}

export const UPLOAD_ERRORS = {
  tooLarge: 'media.uploader.errors.storageTooLarge',
  failed: 'media.uploader.errors.failed',
  network: 'media.uploader.errors.network'
} as const

// Why a file can't go up, checked before reading it; the size limits are the uploader's.
export const rejectReason = (file: File, accept: MediaTypeType | 'any'): { key: MessageKeyType, max?: number } | null => {
  if (!MEDIA_MIME_TYPES.includes(file.type)) return { key: 'media.uploader.errors.invalidType' }
  const type = mediaTypeOf(file.type)
  if (accept !== 'any' && accept !== type) return { key: ONLY[accept] }
  if (type === 'image' && file.size > MAX_RAW_IMAGE_BYTES) return { key: 'media.uploader.errors.tooLarge', max: MAX_RAW_IMAGE_MB }
  if (type === 'video' && file.size > MAX_VIDEO_BYTES) return { key: 'media.uploader.errors.videoTooLarge', max: MAX_VIDEO_MB }
  if (type === 'document' && file.size > MAX_MEDIA_BYTES) return { key: 'media.uploader.errors.tooLarge', max: MAX_MB }
  return null
}
