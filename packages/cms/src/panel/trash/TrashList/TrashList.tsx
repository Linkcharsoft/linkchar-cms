'use client'
import './TrashList.sass'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Column } from 'primereact/column'
import { DataTable } from 'primereact/datatable'
import { Menu } from 'primereact/menu'
import { Paginator } from 'primereact/paginator'
import { Tag } from 'primereact/tag'
import { useRef, useState } from 'react'
import { useCms, useFormatDate, useT } from '../../client/context'
import { NETWORK_ERROR, orFailure } from '../../client/orFailure'
import DocumentStatusTag from '../../lists/DocumentStatusTag/DocumentStatusTag'
import { useConfirm } from '../../primitives/ConfirmAction/ConfirmAction'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import DashboardToolbar from '../../primitives/DashboardToolbar/DashboardToolbar'
import DateCell from '../../primitives/DateCell/DateCell'
import EmptyState from '../../primitives/EmptyState/EmptyState'
import SearchInput from '../../primitives/SearchInput/SearchInput'
import { useNotify } from '../../providers/notify'
import type { TrashItemType } from '../../../server/documents'
import type { Route } from 'next'

interface Props {
  items: TrashItemType[]
  total: number
  page: number
  pageSize: number
  search: string
  canPurge: boolean
}

const TrashList = ({ items, total, page, pageSize, search, canPurge }: Props) => {
  const { t, translate } = useT()
  const { actions } = useCms()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const notify = useNotify()
  const confirm = useConfirm()
  const [busy, setBusy] = useState<string | null>(null)
  const formatDate = useFormatDate()
  const menuRef = useRef<Menu>(null)
  const [menuFor, setMenuFor] = useState<TrashItemType | null>(null)

  const updateQuery = (changes: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(changes).forEach(([key, value]) => (value ? params.set(key, value) : params.delete(key)))
    const query = params.toString()
    router.push(`${pathname}${query ? `?${query}` : ''}` as Route)
  }

  const restore = async (item: TrashItemType) => {
    setBusy(item.id)
    const result = await orFailure(actions.restoreDocument(item.id), { ok: false as const, error: NETWORK_ERROR })
    setBusy(null)
    if (!result.ok) {
      notify({ severity: 'error', summary: t('trashList.restoreFailed'), detail: translate(result.error) })
      return
    }
    notify({ severity: 'success', summary: t('trashList.restored'), detail: t('trashList.restoredDetail', { title: item.title, entry: item.entryLabel }) })
    router.refresh()
  }

  const askPurge = (item: TrashItemType) => confirm({
    header: t('trashList.purgeHeader'),
    message: t('trashList.purgeMessage', { title: item.title }),
    acceptLabel: t('trashList.purge'),
    tone: 'danger',
    accept: async () => {
      setBusy(item.id)
      const result = await orFailure(actions.purgeDocument(item.id), { ok: false as const, error: NETWORK_ERROR })
      setBusy(null)
      if (!result.ok) {
        notify({ severity: 'error', summary: t('trashList.purgeFailed'), detail: translate(result.error), life: 6000 })
        return
      }
      notify({ severity: 'success', summary: t('trashList.purged') })
      router.refresh()
    }
  })

  const titleTemplate = (item: TrashItemType) => (
    <span className='TrashList__Title'>
      <span className='TrashList__Name'>{item.title}</span>{' '}
      <span className='TrashList__Meta'>{item.entryLabel}</span>
    </span>
  )

  const dateTemplate = (item: TrashItemType) => (
    <>
      <span className='TrashList__DateLong'><DateCell value={item.deletedAt} /></span>
      <span className='TrashList__DateShort'>{t('trashList.trashedSince', { date: formatDate(item.deletedAt, 'dayMonth') })}</span>
    </>
  )

  const statusTemplate = (item: TrashItemType) => (item.published
    ? <DocumentStatusTag status='unpublishing' />
    : <Tag value={t('trashList.offSite')} severity='secondary' />)

  const actionsTemplate = (item: TrashItemType) => (
    <div className='TrashList__Actions'>
      <CustomButton type='button' variant='secondary' size='sm' loading={busy === item.id} disabled={busy !== null && busy !== item.id} onClick={() => restore(item)}>
        <i className='pi pi-replay' aria-hidden='true' />
        {t('trashList.restore')}
      </CustomButton>
      {canPurge && (
        <>
          <CustomButton
            type='button'
            variant='ghost'
            size='sm'
            iconOnly
            icon='pi pi-trash'
            className='TrashList__Purge'
            tooltip={t('trashList.purge')}
            aria-label={t('trashList.purgeNamed', { title: item.title })}
            disabled={busy !== null}
            onClick={() => askPurge(item)}
          />
          <CustomButton
            type='button'
            variant='ghost'
            size='md'
            iconOnly
            icon='pi pi-ellipsis-h'
            className='TrashList__More'
            aria-label={t('listColumns.actionsFor', { title: item.title })}
            aria-haspopup='menu'
            disabled={busy !== null}
            onClick={event => {
              setMenuFor(item)
              menuRef.current?.toggle(event)
            }}
          />
        </>
      )}
    </div>
  )

  return (
    <div className='TrashList'>
      {(total > 0 || search) && (
        <DashboardToolbar>
          <SearchInput
            key={search}
            initialValue={search || undefined}
            placeholder={t('trashList.searchPlaceholder')}
            onChange={value => updateQuery({ q: value?.trim() || undefined, page: undefined })}
          />
        </DashboardToolbar>
      )}

      <DataTable
        responsiveLayout='stack'
        breakpoint='767px'
        value={items}
        dataKey='id'
        emptyMessage={search
          ? <EmptyState compact icon='pi pi-filter-slash' title={t('trashList.noResults')} />
          : <EmptyState compact icon='pi pi-trash' title={t('trashList.empty')} />}
        className='TrashList__Table'
      >
        <Column header={t('trashList.content')} body={titleTemplate} bodyClassName='TrashList__TitleCell' />
        <Column header={t('listColumns.status')} body={statusTemplate} bodyClassName='TrashList__StatusCell' />
        <Column header={t('trashList.trashedAt')} body={dateTemplate} bodyClassName='TrashList__DateCell' />
        <Column header={<span className='sr-only'>{t('listColumns.actions')}</span>} body={actionsTemplate} bodyClassName='TrashList__ActionsCell' />
      </DataTable>
      <Menu
        popup
        ref={menuRef}
        model={menuFor ? [{ label: t('trashList.purge'), icon: 'pi pi-trash', className: 'CmsMenuDanger', command: () => askPurge(menuFor) }] : []}
      />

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

export default TrashList
