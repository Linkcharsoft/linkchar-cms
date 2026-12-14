'use client'
import './MediaGrid.sass'
import Image from 'next/image'
import { classNames } from 'primereact/utils'
import { languageInSentence } from '../../../core/i18n/translator'
import { formatDuration, isImageMime, mediaTypeOf, missingAltLocales } from '../../../core/media'
import { useCms, useT } from '../../client/context'
import { useMediaText } from '../mediaText'
import type { MediaItemType } from '../../../core/media'

interface Props {
  items: MediaItemType[]
  selectable?: boolean
  selectedIds?: string[]
  // Replaced files the site doesn't show yet: they go out with the next publish.
  replacedIds?: ReadonlySet<string>
  onActivate: (item: MediaItemType) => void
}

const MediaGrid = ({ items, selectable = false, selectedIds = [], replacedIds, onActivate }: Props) => {
  const { t } = useT()
  const { config } = useCms()
  const mediaText = useMediaText()
  const firstLacking = items.find(item => isImageMime(item.mime) && missingAltLocales(config, item.alt).length > 0)?.id

  return (
    <ul className='MediaGrid' data-tour='media-grid'>
      {items.map(item => {
        const selected = selectedIds.includes(item.id)
        const alt = mediaText(item.alt)
        const lacking = isImageMime(item.mime) ? missingAltLocales(config, item.alt) : []
        const missingIn = t('media.library.altMissingIn', { languages: lacking.map(code => languageInSentence(code, config.panelLocale)).join(', ') })
        return (
          <li key={item.id}>
            <button
              type='button'
              aria-pressed={selectable ? selected : undefined}
              className={classNames('MediaGrid__Item', { 'MediaGrid__Item--Selected': selected })}
              onClick={() => onActivate(item)}
            >
              <span className='MediaGrid__Thumb'>
                {isImageMime(item.mime) ? (
                  <Image
                    src={item.url}
                    alt={alt}
                    fill
                    sizes='(min-width: 1024px) 180px, 45vw'
                    placeholder={item.blurDataUrl ? 'blur' : 'empty'}
                    blurDataURL={item.blurDataUrl ?? undefined}
                    className='MediaGrid__Image'
                  />
                ) : mediaTypeOf(item.mime) === 'video' ? (
                  <>
                    {item.posterUrl
                      ? <Image src={item.posterUrl} alt='' fill sizes='(min-width: 1024px) 180px, 45vw' className='MediaGrid__Image' />
                      : <i className='pi pi-video MediaGrid__Video' aria-hidden='true' />}
                    {item.duration !== null && <span className='MediaGrid__Duration'>{formatDuration(item.duration)}</span>}
                  </>
                ) : (
                  <i className='pi pi-file-pdf MediaGrid__Pdf' aria-hidden='true' />
                )}
                {selected && <i className='pi pi-check MediaGrid__Check' aria-hidden='true' />}
              </span>
              <span className='MediaGrid__Name'>{item.filename || alt || t('media.untitled')}</span>
              {replacedIds?.has(item.id) && <span className='MediaGrid__Replaced'>{t('media.replace.tag')}</span>}
              {lacking.length > 0 && (
                <span className='MediaGrid__Missing' title={missingIn} data-tour={item.id === firstLacking ? 'media-alt' : undefined}>
                  <span aria-hidden='true'>{t('media.library.altMissingShort')}</span>
                  <span className='sr-only'>{missingIn}</span>
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export default MediaGrid
