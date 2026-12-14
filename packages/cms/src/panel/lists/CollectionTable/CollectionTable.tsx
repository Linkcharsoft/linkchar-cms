'use client'
import './CollectionTable.sass'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Column } from 'primereact/column'
import { DataTable } from 'primereact/datatable'
import { Dropdown } from 'primereact/dropdown'
import { Paginator } from 'primereact/paginator'
import { Tag } from 'primereact/tag'
import { useState } from 'react'
import { useCms, useT } from '../../client/context'
import { NETWORK_ERROR, orFailure } from '../../client/orFailure'
import DocumentActions from '../../editor/DocumentActions/DocumentActions'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import DashboardToolbar from '../../primitives/DashboardToolbar/DashboardToolbar'
import DateCell from '../../primitives/DateCell/DateCell'
import EmptyState from '../../primitives/EmptyState/EmptyState'
import SearchInput from '../../primitives/SearchInput/SearchInput'
import { useNotify } from '../../providers/notify'
import { DOCUMENT_SEVERITIES, DOCUMENT_STATUS_LIST } from '../documentStatus'
import DocumentStatusTag from '../DocumentStatusTag/DocumentStatusTag'
import type { DocumentDisplayStatusType } from '../../../core/status'
import type { CollectionItemType, CollectionSortType } from '../../../server/documents'
import type { Route } from 'next'

interface Props {
  entryId: string
  orderable: boolean
  items: CollectionItemType[]
  total: number
  page: number
  pageSize: number
  sort: CollectionSortType
  search: string
  status: DocumentDisplayStatusType | null
}

// PrimeReact shows an empty Dropdown for '', so "no filter" needs its own value.
const ALL = 'all'

const CollectionTable = ({ entryId, orderable, items, total, page, pageSize, sort, search, status }: Props) => {
  const { t, translate } = useT()
  const { actions } = useCms()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const notify = useNotify()
  // A new order shows at once and gives way to the next list the server sends.
  const [reorder, setReorder] = useState<{ items: CollectionItemType[], rows: CollectionItemType[] } | null>(null)
  const rows = reorder?.items === items ? reorder.rows : items
  const setRows = (next: CollectionItemType[]) => setReorder({ items, rows: next })
  const [saving, setSaving] = useState(false)

  const statusOptions = [
    { label: t('collectionList.allStatuses'), value: ALL },
    ...DOCUMENT_STATUS_LIST.map(value => ({ label: t(`documentStatus.${value}`), value }))
  ]
  // The filter doubles as the legend: each status with what it means for the site.
  const statusOption = (option: { label: string, value: DocumentDisplayStatusType | typeof ALL }) => (option.value === ALL ? option.label : (
    <span className='CollectionTable__StatusOption'>
      <Tag value={option.label} severity={DOCUMENT_SEVERITIES[option.value]} />
      <span className='CollectionTable__StatusHelp'>{t(`documentStatusHelp.${option.value}`)}</span>
    </span>
  ))
  const sortOptions = [
    ...(orderable ? [{ label: t('collectionList.sorts.manual'), value: 'manual' }] : []),
    { label: t('collectionList.sorts.updated'), value: 'updated' },
    { label: t('collectionList.sorts.title'), value: 'title' }
  ]
  const canReorder = orderable && sort === 'manual' && !search && !status
  const activeFilters = (status ? 1 : 0) + (sort !== (orderable ? 'manual' : 'updated') ? 1 : 0)
  const clearAll = () => updateQuery({ q: undefined, sort: undefined, status: undefined, page: undefined })

  const updateQuery = (changes: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(changes).forEach(([key, value]) => (value ? params.set(key, value) : params.delete(key)))
    const query = params.toString()
    router.push(`${pathname}${query ? `?${query}` : ''}` as Route)
  }

  // Shown at once; back to the previous order when the server refuses.
  const applyOrder = async (reordered: CollectionItemType[]) => {
    const previous = rows
    setRows(reordered)
    setSaving(true)
    const result = await orFailure(actions.reorderCollection(entryId, reordered.map(row => row.id), (page - 1) * pageSize), { ok: false as const, error: NETWORK_ERROR })
    setSaving(false)
    if (!result.ok) {
      setRows(previous)
      notify({ severity: 'error', summary: t('collectionList.reorderFailed'), detail: translate(result.error) })
    }
  }

  const move = (item: CollectionItemType, delta: -1 | 1) => {
    const index = rows.indexOf(item)
    const target = index + delta
    if (index < 0 || target < 0 || target >= rows.length) return
    const reordered = [...rows]
    reordered.splice(index, 1)
    reordered.splice(target, 0, item)
    void applyOrder(reordered)
  }

  const titleTemplate = (item: CollectionItemType) => (
    <Link href={item.href as Route} className='CollectionTable__Title'>{item.title}</Link>
  )

  const statusTemplate = (item: CollectionItemType) => (
    <DocumentStatusTag status={item.status} />
  )

  // A phone's card has room for the short date only ("13/12, 19:50").
  const dateTemplate = (item: CollectionItemType) => (
    <>
      <span className='CollectionTable__DateLong'><DateCell value={item.updatedAt} /></span>
      <span className='CollectionTable__DateShort'><DateCell value={item.updatedAt} style='shortDateTime' /></span>
    </>
  )

  const actionsTemplate = (item: CollectionItemType) => (
    <div className='CollectionTable__ActionsCell'>
      {canReorder && (
        <span className='CollectionTable__Move'>
          <CustomButton type='button' variant='ghost' size='sm' iconOnly icon='pi pi-arrow-up' aria-label={t('collectionList.moveUp', { title: item.title })} disabled={saving || rows.indexOf(item) === 0} onClick={() => move(item, -1)} />
          <CustomButton type='button' variant='ghost' size='sm' iconOnly icon='pi pi-arrow-down' aria-label={t('collectionList.moveDown', { title: item.title })} disabled={saving || rows.indexOf(item) === rows.length - 1} onClick={() => move(item, 1)} />
        </span>
      )}
      <DocumentActions entryId={item.entryId} documentId={item.id} title={item.title} compact />
    </div>
  )

  // An empty collection has nothing to search, sort or filter: only the way to start.
  if (total === 0 && !search && !status) {
    return (
      <div className='CollectionTable'>
        <EmptyState icon='pi pi-file' title={t('collectionList.empty')} description={t('collectionList.emptyHelp')} />
      </div>
    )
  }

  return (
    <div className='CollectionTable'>
      <DashboardToolbar
        activeFilters={activeFilters}
        onClearFilters={() => updateQuery({ sort: undefined, status: undefined, page: undefined })}
        filters={(
          <>
            <Dropdown
              inputId={`${entryId}-sort`}
              aria-label={t('collectionList.sortBy')}
              value={sort}
              options={sortOptions}
              onChange={event => updateQuery({ sort: event.value, page: undefined })}
            />
            <Dropdown
              inputId={`${entryId}-status`}
              aria-label={t('collectionList.filterStatus')}
              value={status ?? ALL}
              options={statusOptions}
              itemTemplate={statusOption}
              scrollHeight='min(640px, calc(100dvh - 96px))'
              onChange={event => updateQuery({ status: event.value === ALL ? undefined : event.value, page: undefined })}
            />
          </>
        )}
      >
        <SearchInput
          key={search}
          initialValue={search || undefined}
          placeholder={t('collectionList.searchPlaceholder')}
          onChange={value => updateQuery({ q: value?.trim() || undefined, page: undefined })}
        />
      </DashboardToolbar>

      {orderable && !canReorder && (
        <p className='CollectionTable__Hint'>
          {t('collectionList.reorderHint')}
          <CustomButton type='button' variant='ghost' size='xs' onClick={clearAll}>
            {t('collectionList.backToManual')}
          </CustomButton>
        </p>
      )}
      {canReorder && total > pageSize && <p className='CollectionTable__Hint'>{t('collectionList.reorderPageOnly')}</p>}

      <DataTable
        value={rows}
        dataKey='id'
        responsiveLayout='stack'
        breakpoint='767px'
        reorderableRows={canReorder}
        onRowReorder={event => void applyOrder(event.value as CollectionItemType[])}
        emptyMessage={search || status
          ? (
            <EmptyState
              compact
              icon='pi pi-filter-slash'
              title={t('collectionList.noResults')}
              action={<CustomButton type='button' variant='secondary' size='sm' onClick={clearAll}>{t('ui.clearSearchAndFilters')}</CustomButton>}
            />
          )
          : (
            <EmptyState
              compact
              icon='pi pi-file'
              title={t('collectionList.empty')}
              description={t('collectionList.emptyHelp')}
            />
          )}
        className='CollectionTable__Table'
        pt={{ bodyRow: { 'data-tour': 'collection-row' } }}
      >
        {canReorder && <Column rowReorder className='CollectionTable__Handle' header={<span className='sr-only'>{t('listColumns.reorder')}</span>} />}
        <Column header={t('collectionList.title')} body={titleTemplate} bodyClassName='CollectionTable__TitleCell' />
        <Column header={t('listColumns.status')} body={statusTemplate} bodyClassName='CollectionTable__StatusCell' />
        <Column header={t('listColumns.edited')} body={dateTemplate} bodyClassName='CollectionTable__DateCell' />
        <Column header={<span className='sr-only'>{t('listColumns.actions')}</span>} body={actionsTemplate} className='CollectionTable__Actions' />
      </DataTable>

      {total > pageSize && (
        <Paginator
          first={(page - 1) * pageSize}
          rows={pageSize}
          totalRecords={total}
          onPageChange={event => updateQuery({ page: event.page > 0 ? String(event.page + 1) : undefined })}
        />
      )}
    </div>
  )
}

export default CollectionTable
