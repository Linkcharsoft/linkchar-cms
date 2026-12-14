'use client'
import './ReplaceMediaDialog.sass'
import Image from 'next/image'
import { Dialog } from 'primereact/dialog'
import { ProgressBar } from 'primereact/progressbar'
import { useEffect, useRef, useState } from 'react'
import { buildMediaPath, formatBytes, isImageMime, isVideoMime, maxBytesFor, mediaTypeOf } from '../../../core/media'
import { useCms, useT } from '../../client/context'
import { useBrowserSupabase } from '../../client/supabase'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import DialogFooter from '../../primitives/DialogFooter/DialogFooter'
import Notice from '../../primitives/Notice/Notice'
import { changesShape, replaceTypeLabel } from '../prepareReplacement'
import { UPLOAD_ERRORS } from '../uploadChecks'
import uploadToStorage, { UploadError } from '../uploadToStorage'
import type { MediaItemType, MediaTypeType } from '../../../core/media'
import type { ReplaceMediaResultType } from '../../../server/media'
import type { ReplacementType } from '../prepareReplacement'

interface Props {
  item: MediaItemType
  replacement: ReplacementType
  // Places that use it; null when the lookup failed.
  usageCount: number | null
  onHide: () => void
  onReplaced: (result: Extract<ReplaceMediaResultType, { ok: true }>) => void
}

const ICONS: Record<MediaTypeType, string> = { image: 'pi pi-image', document: 'pi pi-file-pdf', video: 'pi pi-video' }

interface FileCardProps {
  label: string
  name: string
  meta: string
  mime: string
  src: string | null
  // Blob previews can't go through the image optimizer.
  local?: boolean
}

const FileCard = ({ label, name, meta, mime, src, local = false }: FileCardProps) => (
  <figure className='ReplaceMediaDialog__File'>
    <span className='ReplaceMediaDialog__Thumb'>
      {src
        ? <Image src={src} alt='' fill sizes='200px' unoptimized={local} className='ReplaceMediaDialog__Image' />
        : <i className={`${ICONS[mediaTypeOf(mime)]} ReplaceMediaDialog__Icon`} aria-hidden='true' />}
    </span>
    <figcaption className='ReplaceMediaDialog__Caption'>
      <span className='sr-only'>{label}: </span>
      <span className='ReplaceMediaDialog__Name'>{name}</span>
      <span className='ReplaceMediaDialog__Meta'>{meta}</span>
    </figcaption>
  </figure>
)

const ReplaceMediaDialog = ({ item, replacement, usageCount, onHide, onReplaced }: Props) => {
  const { t, translate } = useT()
  const { actions, supabase } = useCms()
  const browserSupabase = useBrowserSupabase()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string>()
  const upload = useRef<AbortController | null>(null)
  const isVideo = isVideoMime(item.mime)
  const busy = progress !== null || isSaving

  useEffect(() => {
    if (!isImageMime(replacement.mime)) return
    const url = URL.createObjectURL(replacement.blob)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [replacement])

  useEffect(() => () => upload.current?.abort(), [])

  const metaOf = (size: number, width: number | null, height: number | null) =>
    [width && height ? t('media.details.dimensions', { width, height }) : null, formatBytes(size)].filter(Boolean).join(' · ')

  const cancel = () => {
    upload.current?.abort()
    onHide()
  }

  // The current file stays as it is until the new one is up and the library points to it.
  const replace = async () => {
    setError(undefined)
    setProgress(0)
    const controller = new AbortController()
    upload.current = controller
    try {
      const { data } = await browserSupabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) {
        setError(t('media.uploader.errors.sessionExpired'))
        return
      }
      const path = buildMediaPath(item.folder, replacement.mime)
      await uploadToStorage({ supabase, path, blob: replacement.blob, accessToken: token, onProgress: setProgress, signal: controller.signal })
      upload.current = null
      setProgress(null)
      setIsSaving(true)
      const result = await actions.replaceMedia(item.id, {
        path,
        filename: replacement.file.name,
        mime: replacement.mime,
        size: replacement.blob.size,
        width: replacement.width,
        height: replacement.height,
        blurDataUrl: replacement.blurDataUrl,
        hash: replacement.hash,
        duration: replacement.duration
      })
      if (!result.ok) {
        setError(translate(result.error, { type: replaceTypeLabel(item.mime, { t }), max: maxBytesFor(replacement.mime) / 1024 / 1024 }))
        return
      }
      onReplaced(result)
    } catch (caught) {
      if (controller.signal.aborted) return
      setError(t(caught instanceof UploadError ? UPLOAD_ERRORS[caught.reason] : 'media.uploader.errors.failed'))
    } finally {
      setProgress(null)
      setIsSaving(false)
    }
  }

  const percent = Math.round((progress ?? 0) * 100)
  const inUse = usageCount !== 0

  return (
    <Dialog
      visible
      header={t('media.replace.title', { name: item.filename || t('media.details.fallbackTitle') })}
      modal
      className='ReplaceMediaDialog'
      closable={!isSaving}
      onHide={cancel}
      footer={(
        <DialogFooter>
          <CustomButton type='button' variant='secondary' disabled={isSaving} onClick={cancel}>{t('ui.cancel')}</CustomButton>
          <CustomButton type='button' loading={busy} onClick={replace}>{t('media.replace.accept')}</CustomButton>
        </DialogFooter>
      )}
    >
      <div className='ReplaceMediaDialog__Body'>
        <div className='ReplaceMediaDialog__Files'>
          <FileCard
            label={t('media.replace.current')}
            name={item.filename || t('media.details.fallbackTitle')}
            meta={metaOf(item.size, item.width, item.height)}
            mime={item.mime}
            src={isImageMime(item.mime) ? item.url : item.posterUrl}
          />
          <i className='pi pi-arrow-right ReplaceMediaDialog__Arrow' aria-hidden='true' />
          <FileCard
            label={t('media.replace.next')}
            name={replacement.file.name}
            meta={metaOf(replacement.blob.size, replacement.width, replacement.height)}
            mime={replacement.mime}
            src={previewUrl}
            local
          />
        </div>
        <p className='ReplaceMediaDialog__Text'>{inUse && usageCount !== null ? t('media.replace.body', { count: usageCount }) : t('media.replace.bodyUnused')}</p>
        <Notice>{inUse ? t('media.replace.siteLine') : t('media.replace.unusedLine')}</Notice>
        {changesShape(item, replacement) && <Notice tone='warning'>{t(isVideo ? 'media.replace.shapeVideo' : 'media.replace.shapeImage')}</Notice>}
        {isVideo && item.posterId && <p className='ReplaceMediaDialog__Text'>{t('media.replace.posterKept')}</p>}
        {progress !== null && (
          <div className='ReplaceMediaDialog__Progress' role='status'>
            <p className='ReplaceMediaDialog__Text'>{t('media.replace.uploading', { percent })}</p>
            <ProgressBar value={percent} showValue={false} aria-label={t('media.replace.uploading', { percent })} />
          </div>
        )}
        {error && <Notice tone='error'>{error}</Notice>}
      </div>
    </Dialog>
  )
}

export default ReplaceMediaDialog
