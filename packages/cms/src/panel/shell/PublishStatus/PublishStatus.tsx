'use client'
import './PublishStatus.sass'
import { usePathname } from 'next/navigation'
import { Tag } from 'primereact/tag'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { headerPublishStatus, publishHelpKey } from '../../../core/publish'
import { useCms, usePaths, useT } from '../../client/context'
import { orFailure } from '../../client/orFailure'
import { onSaved } from '../../client/savedEvent'
import { useViewer } from '../../client/viewer'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import type { PublishDisplayStatusType } from '../../../core/publish'
import type { PendingCountsType, PublishRecordType } from '../../../server/publish'

export const PUBLISH_SEVERITIES: Record<PublishDisplayStatusType, 'info' | 'success' | 'warning' | 'danger'> = {
  building: 'info',
  deploying: 'info',
  success: 'success',
  failed: 'danger',
  unconfirmed: 'warning'
}

interface Props {
  latest: PublishRecordType | null
  counts: PendingCountsType
}

type SnapshotType = { latest: PublishRecordType | null, counts: PendingCountsType }

const POLL_INTERVAL_MS = 10_000

const sameCounts = (a: PendingCountsType, b: PendingCountsType) => a.ready === b.ready && a.incomplete === b.incomplete

// The panel layout doesn't re-render on client navigation, so the counter refreshes itself.
const PublishStatus = ({ latest: initialLatest, counts: initialCounts }: Props) => {
  const { t } = useT()
  const { actions } = useCms()
  const { canPublish } = useViewer()
  const paths = usePaths()
  const pathname = usePathname()
  const [polled, setPolled] = useState<{ over: SnapshotType, snapshot: SnapshotType } | null>(null)

  // A poll only stands until the layout brings newer props, e.g. router.refresh() after publishing.
  const { latest, counts } = polled && polled.over.latest === initialLatest && sameCounts(polled.over.counts, initialCounts)
    ? polled.snapshot
    : { latest: initialLatest, counts: initialCounts }

  const shown = latest ? headerPublishStatus(latest) : null
  const status = shown?.status ?? null
  const onlyIncomplete = counts.ready === 0 && counts.incomplete > 0
  const help = shown ? t(`publishStatusHelp.${publishHelpKey(shown.status, canPublish)}`) : ''

  const label = () => {
    if (!shown) return ''
    if (shown.status !== 'building') return t(`publishStatus.${shown.status}`)
    return shown.minutes < 1 ? t('publishStatus.buildingStarted') : t('publishStatus.buildingFor', { minutes: shown.minutes })
  }

  // A slow answer that arrives after a newer one would bring back an old count.
  const asked = useRef(0)
  const refresh = useEffectEvent(async () => {
    const over = { latest: initialLatest, counts: initialCounts }
    const request = ++asked.current
    const snapshot = await orFailure(actions.getPublishStatus(), null)
    if (snapshot && request === asked.current) setPolled({ over, snapshot })
  })

  useEffect(() => {
    void refresh()
  }, [pathname])

  useEffect(() => onSaved(() => void refresh()), [])

  useEffect(() => {
    if (status !== 'building' && status !== 'deploying') return
    const interval = setInterval(() => void refresh(), POLL_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [status])

  return (
    <div className='PublishStatus' data-tour='publish'>
      {shown && (
        <CustomButton
          href={paths.publish}
          variant='ghost'
          size='xs'
          className='PublishStatus__State'
          aria-label={`${label()}. ${help}`}
          tooltip={help}
        >
          <Tag value={label()} severity={PUBLISH_SEVERITIES[shown.status]} aria-live='polite' data-testid='build-status' />
        </CustomButton>
      )}
      <CustomButton
        href={paths.publish}
        size='sm'
        className='PublishStatus__Publish'
        variant={canPublish && counts.ready > 0 ? 'primary' : 'secondary'}
        tooltip={onlyIncomplete ? t('shell.incompleteChanges', { count: counts.incomplete }) : undefined}
      >
        {/* On a phone only the icon shows: a plane would read as "send" to someone who can't publish. */}
        <i className={canPublish ? 'pi pi-send' : 'pi pi-clock'} aria-hidden='true' />
        <span className='PublishStatus__Label'>{canPublish ? t('shell.publish') : t('shell.pending')}</span>
        {counts.ready > 0 && (
          <span className='PublishStatus__Count' aria-label={t('shell.pendingChanges', { count: counts.ready })} data-testid='publish-count'>{counts.ready}</span>
        )}
        {onlyIncomplete && <span className='sr-only'>{t('shell.incompleteChanges', { count: counts.incomplete })}</span>}
        {/* Below 768 px the status chip doesn't fit: a failed publish still shows, as a dot. */}
        {status === 'failed' && <span className='PublishStatus__Failed' role='img' aria-label={`${label()}. ${help}`} />}
      </CustomButton>
    </div>
  )
}

export default PublishStatus
