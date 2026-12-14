'use client'
import './PublishPanel.sass'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Checkbox } from 'primereact/checkbox'
import { Tag } from 'primereact/tag'
import { classNames } from 'primereact/utils'
import { useEffect, useState } from 'react'
import { formatList } from '../../../core/i18n/translator'
import { isImageMime, mediaTypeOf } from '../../../core/media'
import { publishDisplayStatus, publishHelpKey, publishMinutes } from '../../../core/publish'
import { selectionWarnings } from '../../../core/publishSelection'
import { useCms, useFormatDate, useT } from '../../client/context'
import { NETWORK_ERROR, orFailure } from '../../client/orFailure'
import { useViewer } from '../../client/viewer'
import { useConfirm } from '../../primitives/ConfirmAction/ConfirmAction'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import EmptyState from '../../primitives/EmptyState/EmptyState'
import InlineList, { fillTemplate } from '../../primitives/InlineList/InlineList'
import Notice from '../../primitives/Notice/Notice'
import { useNotify } from '../../providers/notify'
import { PUBLISH_SEVERITIES } from '../../shell/PublishStatus/PublishStatus'
import type { PublishCircuitType } from '../../../core/publish'
import type { ReplacedMediaType } from '../../../server/media'
import type { PendingChangeType, PublishRecordType } from '../../../server/publish'
import type { Route } from 'next'

interface Props {
  changes: PendingChangeType[]
  // Files replaced in Media: no checkbox, any publish takes them since the site reads Media live.
  replaced?: ReplacedMediaType[]
  history: PublishRecordType[]
  // Whether a real build ever reported back; the technical roles see when none did.
  circuit?: PublishCircuitType
  highlight?: string
  // The activity screen filtered to publishes, for the roles that may open it.
  activityHref?: string
}

const POLL_INTERVAL_MS = 10_000

// The confirmation names what goes out; past this many it summarizes the rest.
const MAX_CONFIRM_LISTED = 8

const GROUPS = [
  { id: 'new', filter: (change: PendingChangeType) => change.status === 'new' },
  { id: 'changed', filter: (change: PendingChangeType) => change.status === 'changed' },
  { id: 'removed', filter: (change: PendingChangeType) => change.action === 'unpublish' }
] as const

const changeId = (id: string) => `change-${id}`

const selectId = (id: string) => `select-${id}`

interface ChangeItemProps {
  change: PendingChangeType
  highlighted: boolean
  conflicted: boolean
  warnings: string[]
  // Only changes the publish can take are ticked; incomplete ones show why they are not.
  checked: boolean | null
  // Who can't publish reads the list: no checkboxes, and a tag on what is ready.
  selectable: boolean
  onToggle: () => void
}

const ChangeItem = ({ change, highlighted, conflicted, warnings, checked, selectable, onToggle }: ChangeItemProps) => {
  const { t } = useT()
  const formatDate = useFormatDate()
  const meta = [change.entryLabel !== change.title && change.entryLabel, change.updatedBy, formatDate(change.updatedAt, 'shortDateTime')]
  const missing = [...new Map(change.missing.map(item => [item.label, item])).values()]
  const stuck = change.urlConflicts.filter(conflict => !conflict.freed)
  const blockers = `${changeId(change.id)}-blockers`
  const describedBy = [missing.length > 0 && `${blockers}-missing`, ...stuck.map((_, index) => `${blockers}-${index}`)].filter(Boolean).join(' ')

  return (
    <li id={changeId(change.id)} className={classNames('PublishPanel__Item', { 'PublishPanel__Item--Highlight': highlighted, 'PublishPanel__Item--Skipped': checked === false, 'PublishPanel__Item--Conflict': conflicted })}>
      <div className='PublishPanel__ItemMain'>
        {selectable && (
          <span className='PublishPanel__Select'>
            <Checkbox
              inputId={selectId(change.id)}
              checked={checked ?? false}
              disabled={checked === null}
              onChange={onToggle}
              aria-describedby={checked === null && describedBy ? describedBy : undefined}
            />
            <label htmlFor={selectId(change.id)} className='sr-only'>{t('publishPanel.include', { title: change.title })}</label>
          </span>
        )}
        <span className='PublishPanel__ItemText'>
          <Link href={change.href as Route} className='PublishPanel__ItemTitle'>{change.title}</Link>
          <span className='PublishPanel__Meta'>{meta.filter(Boolean).join(' · ')}</span>
        </span>
        {!selectable && change.action === 'publish' && checked !== null && (
          <span className='PublishPanel__ItemTags'><Tag value={t('publishPanel.readyTag')} severity='info' /></span>
        )}
      </div>
      {change.sections.length > 0 && (
        <p className='PublishPanel__Sections'>
          {fillTemplate(t('publishPanel.sectionsChanged', { sections: '{sections}' }), {
            sections: <InlineList items={change.sections} label={section => section.label} render={section => <Link href={section.href as Route} className='PublishPanel__SectionLink'>{section.label}</Link>} />
          })}
        </p>
      )}
      {change.urlChanges.map(urlChange => (
        <p key={urlChange.locale} className='PublishPanel__Note'>
          <i className='pi pi-directions' aria-hidden='true' />
          {t('publishPanel.urlChange', urlChange)}
        </p>
      ))}
      {missing.length > 0 && (
        <p id={`${blockers}-missing`} className='PublishPanel__Problem PublishPanel__Problem--Missing'>
          <i className='pi pi-exclamation-triangle' aria-hidden='true' />
          <span>
            {fillTemplate(t('publishPanel.problems', { fields: '{fields}' }), {
              fields: <InlineList items={missing} label={item => item.label} render={item => <Link href={item.href as Route} className='PublishPanel__MissingLink'>{item.label}</Link>} />
            })}
          </span>
        </p>
      )}
      {stuck.map((conflict, index) => (
        <p key={conflict.path} id={`${blockers}-${index}`} className='PublishPanel__Problem'>
          <i className='pi pi-exclamation-triangle' aria-hidden='true' />
          {t('publishPanel.urlTaken', { path: conflict.path, name: conflict.takenBy.name })}
        </p>
      ))}
      {warnings.map(warning => (
        <p key={warning} className='PublishPanel__Warning'>
          <i className='pi pi-exclamation-triangle' aria-hidden='true' />
          {warning}
        </p>
      ))}
    </li>
  )
}

const REPLACED_ICONS = { image: 'pi pi-image', document: 'pi pi-file-pdf', video: 'pi pi-video' } as const

// "Inicio, Casa Patio y 1 más": two names, then how many more.
const usedIn = (places: string[], locale: string, more: (count: number) => string) =>
  (places.length <= 2 ? formatList(locale, places) : `${places.slice(0, 2).join(', ')} ${more(places.length - 2)}`)

const ReplacedItem = ({ item }: { item: ReplacedMediaType }) => {
  const { t, locale } = useT()
  const formatDate = useFormatDate()
  const thumb = isImageMime(item.mime) ? item.url : item.posterUrl
  const places = usedIn(item.places, locale, count => t('publishPanel.confirm.more', { count }))
  return (
    <li className='PublishPanel__Item'>
      <div className='PublishPanel__ItemMain'>
        <span className='PublishPanel__Thumb'>
          {thumb
            ? <Image src={thumb} alt='' fill sizes='40px' className='PublishPanel__ThumbImage' />
            : <i className={REPLACED_ICONS[mediaTypeOf(item.mime)]} aria-hidden='true' />}
        </span>
        <span className='PublishPanel__ItemText'>
          <span className='PublishPanel__ItemTitle'>{item.filename}</span>
          <span className='PublishPanel__Meta'>{[t('publishPanel.usedIn', { places }), item.replacedBy, formatDate(item.replacedAt, 'shortDateTime')].filter(Boolean).join(' · ')}</span>
        </span>
      </div>
    </li>
  )
}

const ConfirmList = ({ items, title }: { items: PendingChangeType[], title: string }) => {
  const { t } = useT()
  if (items.length === 0) return null
  const extra = items.length - MAX_CONFIRM_LISTED
  return (
    <>
      <p className='PublishPanel__ConfirmTitle'>{title}</p>
      <ul className='PublishPanel__ConfirmList'>
        {items.slice(0, MAX_CONFIRM_LISTED).map(change => (
          <li key={change.id}>
            {change.entryLabel !== change.title ? t('publishPanel.confirm.item', { title: change.title, entry: change.entryLabel }) : change.title}
          </li>
        ))}
        {extra > 0 && <li>{t('publishPanel.confirm.more', { count: extra })}</li>}
      </ul>
    </>
  )
}

interface HistoryItemProps {
  record: PublishRecordType
  // The later publish that retried this one: its result stands in for this one's problem.
  retriedBy?: PublishRecordType
  onRetry?: () => Promise<void>
}

const HistoryItem = ({ record, retriedBy, onRetry }: HistoryItemProps) => {
  const { t } = useT()
  const { canPublish, technical } = useViewer()
  const [retrying, setRetrying] = useState(false)
  const formatDate = useFormatDate()
  const displayed = publishDisplayStatus(record)
  const minutes = publishMinutes(record.requestedAt)
  const statusLabel = displayed !== 'building' ? t(`publishStatus.${displayed}`) : minutes < 1 ? t('publishStatus.buildingStarted') : t('publishStatus.buildingFor', { minutes })
  const problem = displayed === 'failed' || displayed === 'unconfirmed'
  // A retry speaks for this publish first; otherwise a later successful build already shipped its content.
  const resolvedAt = retriedBy ? null : record.resolvedAt ?? null
  const superseded = problem && (retriedBy !== undefined || resolvedAt !== null)
  const support = technical && (record.errorDetail || record.consoleUrl)
  const replaced = record.replaced ?? []

  return (
    <li className='PublishPanel__Item'>
      <span className='PublishPanel__ItemTitle'>
        {[formatDate(record.requestedAt), record.requestedBy].filter(Boolean).join(' · ')}
      </span>
      <details className='PublishPanel__Details'>
        {/* The chips ride on the summary so they never squeeze the name into two lines. */}
        <summary className='PublishPanel__Meta'>
          {[
            (record.published > 0 || (record.removed === 0 && replaced.length === 0)) && t('publishPanel.published', { count: record.published }),
            record.removed > 0 && t('publishPanel.removed', { count: record.removed }),
            replaced.length > 0 && t('publishPanel.replaced', { count: replaced.length })
          ].filter(Boolean).join(' · ')}
          <span className='PublishPanel__SummaryTags'>
            {record.retryOf !== null && <Tag value={t('publishPanel.retryOf')} severity='secondary' />}
            {record.simulated && technical && <Tag value={t('publishPanel.simulated')} severity='secondary' />}
            <Tag value={statusLabel} severity={superseded ? 'secondary' : PUBLISH_SEVERITIES[displayed]} />
          </span>
        </summary>
        <ul className='PublishPanel__Detail'>
          {record.items.map(item => {
            const title = item.title ?? t('diff.deleted')
            return <li key={`${item.action}-${item.id}`}>{item.action === 'unpublish' ? t('publishPanel.removedItem', { title }) : title}</li>
          })}
          {replaced.map(file => <li key={`media-${file.id}`}>{t('publishPanel.replacedItem', { name: file.name })}</li>)}
        </ul>
      </details>
      {superseded && retriedBy ? (
        <p className='PublishPanel__Note'>
          <i className={publishDisplayStatus(retriedBy) === 'success' ? 'pi pi-check' : 'pi pi-refresh'} aria-hidden='true' />
          {t(publishDisplayStatus(retriedBy) === 'success' ? 'publishPanel.resolvedByRetry' : 'publishPanel.retriedAt', { time: formatDate(retriedBy.requestedAt, 'time') })}
        </p>
      ) : superseded && resolvedAt ? (
        <p className='PublishPanel__Note'>
          <i className='pi pi-check' aria-hidden='true' />
          {t('publishPanel.resolvedByLater', { time: formatDate(resolvedAt, 'time') })}
        </p>
      ) : (
        <>
          {problem && (
            <p className={displayed === 'failed' ? 'PublishPanel__Problem' : 'PublishPanel__Warning'}>
              <i className='pi pi-info-circle' aria-hidden='true' />
              {t(`publishStatusHelp.${displayed === 'failed' && canPublish ? 'failedHere' : publishHelpKey(displayed, canPublish)}`)}
            </p>
          )}
          {record.errorCode && <p className='PublishPanel__Note'>{t('publishPanel.errorReason', { reason: t(`errors.build.${record.errorCode}`) })}</p>}
          {support && (
            <details className='PublishPanel__Support'>
              <summary>{t('publishPanel.forSupport')}</summary>
              {record.errorDetail && <p className='PublishPanel__SupportDetail'>{record.errorDetail}</p>}
              {record.consoleUrl && (
                <a href={record.consoleUrl} target='_blank' rel='noreferrer' className='PublishPanel__SectionLink'>
                  {t('publishPanel.console')}
                  <i className='pi pi-external-link' aria-hidden='true' />
                </a>
              )}
            </details>
          )}
        </>
      )}
      {onRetry && (
        <CustomButton
          type='button'
          size='sm'
          variant='secondary'
          className='PublishPanel__Retry'
          loading={retrying}
          onClick={async () => {
            setRetrying(true)
            await onRetry()
            setRetrying(false)
          }}
        >
          <i className='pi pi-refresh' aria-hidden='true' />
          {t('publishPanel.retry')}
        </CustomButton>
      )}
    </li>
  )
}

const PublishPanel = ({ changes, replaced = [], history, circuit, highlight, activityHref }: Props) => {
  const { t, translate, locale } = useT()
  const { canPublish, technical } = useViewer()
  const { actions } = useCms()
  const router = useRouter()
  const notify = useNotify()
  const confirm = useConfirm()
  const [publishing, setPublishing] = useState(false)
  // Both sides of a URL the last publish failed on, until the list is refreshed.
  const [conflicted, setConflicted] = useState<ReadonlySet<string>>(new Set())
  // Ticked by default: the ids the user left out of this publish.
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set())

  const takeable = (change: PendingChangeType) => change.action === 'unpublish' || (change.problems.length === 0 && change.urlConflicts.every(conflict => conflict.freed))
  const ready = changes.filter(change => change.action === 'publish' && change.problems.length === 0)
  const removals = changes.filter(change => change.action === 'unpublish')
  const incomplete = changes.length - ready.length - removals.length
  const total = ready.length + removals.length + replaced.length
  const selected = new Set(changes.filter(change => takeable(change) && !excluded.has(change.id)).map(change => change.id))
  const going = selected.size + replaced.length
  const selectedReady = ready.filter(change => selected.has(change.id))
  const selectedRemovals = removals.filter(change => selected.has(change.id))
  const latestDisplayed = history[0] ? publishDisplayStatus(history[0]) : null
  const building = latestDisplayed === 'building' || latestDisplayed === 'deploying'
  const buildingMinutes = history[0] ? publishMinutes(history[0].requestedAt) : 0

  useEffect(() => {
    if (highlight) window.document.getElementById(changeId(highlight))?.scrollIntoView({ block: 'center' })
  }, [highlight])

  useEffect(() => {
    if (!building) return
    const interval = setInterval(() => router.refresh(), POLL_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [building, router])

  const toggle = (id: string) => setExcluded(previous => {
    const next = new Set(previous)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const setGroup = (items: PendingChangeType[], included: boolean) => setExcluded(previous => {
    const next = new Set(previous)
    for (const change of items) {
      if (included) next.delete(change.id)
      else next.add(change.id)
    }
    return next
  })

  const publish = async () => {
    setPublishing(true)
    const result = await orFailure(actions.publishChanges({
      publish: selectedReady.map(({ id, revision }) => ({ id, revision })),
      remove: selectedRemovals.map(change => change.id)
    }), { ok: false as const, error: NETWORK_ERROR, conflicts: [] })
    setPublishing(false)

    if (!result.ok) {
      const ids = new Set((result.conflicts ?? []).flatMap(conflict => [conflict.id, conflict.takenBy]))
      const names = changes.filter(change => ids.has(change.id)).map(change => change.title)
      setConflicted(ids)
      notify({
        severity: 'error',
        summary: t('publishPanel.failed'),
        detail: names.length > 0 ? `${translate(result.error)} ${t('publishPanel.conflictDetail', { names: formatList(locale, names) })}` : translate(result.error),
        life: 8000
      })
      // Without a connection a refresh would leave the panel for the browser's offline page.
      if (result.error !== NETWORK_ERROR) router.refresh()
      return
    }

    setConflicted(new Set())
    setExcluded(new Set())
    notify(result.buildStatus === 'failed'
      ? { severity: 'warn', summary: t('publishPanel.done'), detail: t('publishPanel.buildNotStarted'), life: 8000 }
      : { severity: 'success', summary: t('publishPanel.done'), detail: t('publishPanel.eta') })
    router.refresh()
  }

  const retry = async (publishId: number) => {
    const result = await orFailure(actions.retryPublish(publishId), { ok: false as const, error: NETWORK_ERROR })
    if (!result.ok) {
      notify({ severity: 'error', summary: t('publishPanel.retryFailed'), detail: translate(result.error), life: 6000 })
      if (result.error === NETWORK_ERROR) return
    } else {
      notify(result.buildStatus === 'failed'
        ? { severity: 'warn', summary: t('publishPanel.retryFailed'), detail: t('publishPanel.buildNotStarted'), life: 8000 }
        : { severity: 'success', summary: t('publishPanel.retrying'), detail: t('publishPanel.eta') })
    }
    router.refresh()
  }

  const askPublish = () => confirm({
    header: t('publishPanel.title'),
    message: (
      <div className='PublishPanel__Confirm'>
        <ConfirmList items={selectedReady} title={t('publishPanel.confirm.publishes')} />
        <ConfirmList items={selectedRemovals} title={t('publishPanel.confirm.removes')} />
        {replaced.length > 0 && (
          <>
            <p className='PublishPanel__ConfirmTitle'>{t('publishPanel.confirm.replaces')}</p>
            <ul className='PublishPanel__ConfirmList'>
              {replaced.slice(0, MAX_CONFIRM_LISTED).map(item => <li key={item.id}>{item.filename}</li>)}
              {replaced.length > MAX_CONFIRM_LISTED && <li>{t('publishPanel.confirm.more', { count: replaced.length - MAX_CONFIRM_LISTED })}</li>}
            </ul>
          </>
        )}
        <p>{t('publishPanel.eta')}</p>
      </div>
    ),
    acceptLabel: t('publishPanel.confirm.accept'),
    scrollable: true,
    accept: publish
  })

  const readyText = t('publishPanel.ready', { count: total })
  const summary = incomplete > 0
    ? t('publishPanel.summaryIncomplete', { ready: readyText, incomplete: t('publishPanel.incomplete', { count: incomplete }) })
    : t('publishPanel.summary', { ready: readyText })

  return (
    <div className='PublishPanel'>
      <section className='PublishPanel__Card' aria-labelledby={canPublish ? 'pending-title' : undefined} data-tour='publish-pending'>
        <div className='PublishPanel__Header' data-tour='publish-summary'>
          <div>
            {/* Without permission the page's h1 already says it: the card starts with the summary. */}
            {canPublish && <h2 id='pending-title' className='PublishPanel__CardTitle'>{t('publishPanel.pending')}</h2>}
            <p className='PublishPanel__Meta'>{changes.length + replaced.length === 0 ? t('publishPanel.allLive') : summary}</p>
          </div>
          {canPublish && (
            <CustomButton type='button' onClick={askPublish} loading={publishing} disabled={going === 0 || building} data-tour='publish-button'>
              <i className='pi pi-send' aria-hidden='true' />
              {going > 0 ? t('publishPanel.publishCount', { count: going }) : t('publishPanel.publish')}
            </CustomButton>
          )}
        </div>

        {!canPublish && <Notice icon='pi pi-lock'>{t('publishPanel.cannotPublish')}</Notice>}
        {canPublish && building && total > 0 && <Notice icon='pi pi-spin pi-spinner' role='status'>{buildingMinutes < 1 ? t('publishPanel.buildingNoticeNow') : t('publishPanel.buildingNotice', { count: buildingMinutes })}</Notice>}
        {canPublish && total > 0 && going === 0 && <Notice tone='warning'>{t('publishPanel.noneSelected')}</Notice>}

        {GROUPS.map(group => {
          const items = changes.filter(group.filter)
          if (items.length === 0) return null
          const selectable = items.filter(takeable)
          return (
            <div key={group.id} className='PublishPanel__Group'>
              <div className='PublishPanel__GroupHead'>
                <p className='PublishPanel__GroupTitle'>{t(`publishPanel.groups.${group.id}`)}</p>
                {canPublish && selectable.length > 1 && (
                  <span className='PublishPanel__GroupActions'>
                    <CustomButton type='button' variant='ghost' size='xs' onClick={() => setGroup(selectable, true)}>{t('publishPanel.selectAll')}</CustomButton>
                    <CustomButton type='button' variant='ghost' size='xs' onClick={() => setGroup(selectable, false)}>{t('publishPanel.selectNone')}</CustomButton>
                  </span>
                )}
              </div>
              <ul className='PublishPanel__List'>
                {items.map(change => (
                  <ChangeItem
                    key={change.id}
                    change={change}
                    highlighted={change.id === highlight}
                    conflicted={conflicted.has(change.id)}
                    warnings={canPublish ? selectionWarnings(change, selected, t) : []}
                    checked={takeable(change) ? selected.has(change.id) : null}
                    selectable={canPublish}
                    onToggle={() => toggle(change.id)}
                  />
                ))}
              </ul>
            </div>
          )
        })}

        {replaced.length > 0 && (
          <div className='PublishPanel__Group'>
            <div className='PublishPanel__GroupHead'>
              <p className='PublishPanel__GroupTitle'>
                {t('publishPanel.groups.replaced')}
                <span className='PublishPanel__GroupNote'> · {t('publishPanel.replacedNote')}</span>
              </p>
            </div>
            <ul className='PublishPanel__List'>
              {replaced.map(item => <ReplacedItem key={item.id} item={item} />)}
            </ul>
          </div>
        )}
      </section>

      <section className='PublishPanel__Card' aria-labelledby='history-title' data-tour='publish-history'>
        <h2 id='history-title' className='PublishPanel__CardTitle' data-tour='publish-log'>{t('publishPanel.history')}</h2>
        {technical && circuit === 'unconfirmed' && <Notice tone='warning'>{t('publishPanel.circuitUnconfirmed')}</Notice>}
        {history.length === 0
          ? <EmptyState compact icon='pi pi-send' title={t('publishPanel.historyEmpty')} />
          : (
            <ul className='PublishPanel__List'>
              {history.map((record, index) => {
                const displayed = publishDisplayStatus(record)
                const retryable = (displayed === 'failed' && record.errorCode !== 'target_missing') || displayed === 'unconfirmed'
                return (
                  <HistoryItem
                    key={record.id}
                    record={record}
                    retriedBy={history.find(later => later.retryOf === record.id)}
                    onRetry={index === 0 && canPublish && retryable ? () => retry(record.id) : undefined}
                  />
                )
              })}
            </ul>
          )}
        {activityHref && history.length > 0 && (
          <Link href={activityHref as Route} className='PublishPanel__More'>
            {t('publishPanel.allInActivity')}
            <i className='pi pi-arrow-right' aria-hidden='true' />
          </Link>
        )}
      </section>
    </div>
  )
}

export default PublishPanel
