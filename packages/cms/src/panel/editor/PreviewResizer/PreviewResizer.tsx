'use client'
import './PreviewResizer.sass'
import { useT } from '../../client/context'
import type { KeyboardEvent, PointerEvent } from 'react'

export const PREVIEW_SHARE = { min: 0.3, max: 0.7, step: 0.05, initial: 0.5 }

const clamp = (share: number) => Math.min(PREVIEW_SHARE.max, Math.max(PREVIEW_SHARE.min, share))

interface Props {
  // The preview's share of the row, between PREVIEW_SHARE.min and max.
  share: number
  onChange: (share: number) => void
  onDragging: (dragging: boolean) => void
}

const KEYS: Record<string, (share: number) => number> = {
  ArrowLeft: share => share + PREVIEW_SHARE.step,
  ArrowRight: share => share - PREVIEW_SHARE.step,
  Home: () => PREVIEW_SHARE.max,
  End: () => PREVIEW_SHARE.min
}

// The line between the form and the preview, from 1280 px where they sit side by side.
const PreviewResizer = ({ share, onChange, onDragging }: Props) => {
  const { t } = useT()

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const row = event.currentTarget.parentElement?.getBoundingClientRect()
    if (row?.width) onChange(clamp((row.right - event.clientX) / row.width))
  }

  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = KEYS[event.key]
    if (!next) return
    event.preventDefault()
    onChange(clamp(next(share)))
  }

  return (
    // A focusable separator is a widget (the WAI-ARIA window splitter); jsx-a11y only knows the static one.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      role='separator'
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-orientation='vertical'
      aria-label={t('editor.previewPane.resize')}
      aria-valuemin={PREVIEW_SHARE.min * 100}
      aria-valuemax={PREVIEW_SHARE.max * 100}
      aria-valuenow={Math.round(share * 100)}
      className='PreviewResizer'
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId)
        onDragging(true)
      }}
      onPointerMove={move}
      onPointerUp={() => onDragging(false)}
      onPointerCancel={() => onDragging(false)}
      onKeyDown={key}
    />
  )
}

export default PreviewResizer
