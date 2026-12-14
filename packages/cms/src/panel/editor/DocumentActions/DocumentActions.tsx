'use client'
import './DocumentActions.sass'
import { useRouter } from 'next/navigation'
import { InputSwitch } from 'primereact/inputswitch'
import { Menu } from 'primereact/menu'
import { useRef, useState } from 'react'
import { useCms, usePaths, useT, useTextContext } from '../../client/context'
import { NETWORK_ERROR, orFailure } from '../../client/orFailure'
import { useConfirm } from '../../primitives/ConfirmAction/ConfirmAction'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import { useNotify } from '../../providers/notify'
import EditorMoreMenu, { useEditorMenu } from '../EditorMoreMenu/EditorMoreMenu'
import { useEditorSave } from '../editorSave'
import type { Route } from 'next'
import type { MenuItem } from 'primereact/menuitem'

interface Props {
  entryId: string
  documentId: string
  title?: string
  visible?: boolean
  // Reference-only collections (authors, categories) are always shown.
  canHide?: boolean
  // Icon-only, for table rows.
  compact?: boolean
}

const DocumentActions = ({ entryId, documentId, title, visible = true, canHide = true, compact = false }: Props) => {
  const { t } = useT()
  const { actions } = useCms()
  const { translator } = useTextContext()
  const paths = usePaths()
  const router = useRouter()
  const notify = useNotify()
  const confirm = useConfirm()
  const name = title ? `"${title}"` : t('editor.document.thisContent')
  const [shown, setShown] = useState(visible)
  const [duplicating, setDuplicating] = useState(false)
  const menuRef = useRef<Menu>(null)
  const editorMenu = useEditorMenu()
  const editorSave = useEditorSave()

  const toggleVisibility = async (next: boolean) => {
    setShown(next)
    const result = await orFailure(actions.setDocumentVisibility(entryId, documentId, next), { ok: false as const, error: NETWORK_ERROR })
    if (!result.ok) {
      setShown(!next)
      notify({ severity: 'error', summary: t('editor.document.visibilityFailed') })
      return
    }
    notify({
      severity: 'info',
      summary: next ? t('editor.document.willShow') : t('editor.document.willHide'),
      detail: t('editor.document.nextPublish')
    })
    router.refresh()
  }

  // The action redirects to the copy; the button stays busy meanwhile so a second click can't make another.
  const duplicate = async () => {
    if (duplicating) return
    setDuplicating(true)
    try {
      if (editorSave && !(await editorSave.settle())) return
      const result = await orFailure(actions.duplicateDocument(entryId, documentId), { ok: false as const, error: NETWORK_ERROR })
      if (!result.ok) notify({ severity: 'error', summary: t('editor.document.duplicateFailed'), detail: translator.translate(result.error) })
    } finally {
      setDuplicating(false)
    }
  }

  const askTrash = async () => {
    // Without the usage list the trash still works: the publish screen repeats the warning.
    const usage = (await actions.getDocumentUsage(documentId).catch(() => [])).filter(place => !place.trashed)
    confirm({
      header: t('editor.document.trashHeader'),
      message: (
        <div className='DocumentActions__Confirm'>
          <p>{t('editor.document.trashMessage', { name })}</p>
          {usage.length > 0 && (
            <>
              <p>{t('editor.document.usedBy')}</p>
              <ul className='DocumentActions__Usage'>
                {usage.map(place => <li key={place.documentId}>{place.label}</li>)}
              </ul>
            </>
          )}
        </div>
      ),
      acceptLabel: t('editor.document.trashHeader'),
      tone: 'danger',
      scrollable: usage.length > 0,
      accept: async () => {
        await editorSave?.flush()
        const result = await orFailure(actions.trashDocument(entryId, documentId), { ok: false as const, error: NETWORK_ERROR })
        if (!result.ok) {
          notify({ severity: 'error', summary: t('editor.document.trashFailed') })
          return
        }
        notify({ severity: 'success', summary: t('editor.document.trashed') })
        if (compact) router.refresh()
        else router.push(paths.collection(entryId) as Route)
      }
    })
  }

  // Rows show two quiet icons on a wide screen and one menu on a phone; red is kept for the trash's hover and focus.
  if (compact) {
    return (
      <div className='DocumentActions DocumentActions--Compact'>
        <span className='DocumentActions__Icons'>
          <CustomButton
            type='button'
            variant='ghost'
            size='md'
            iconOnly
            icon='pi pi-copy'
            className='DocumentActions__Icon'
            tooltip={t('editor.document.duplicate')}
            aria-label={title ? t('editor.document.duplicateNamed', { name: title }) : t('editor.document.duplicate')}
            loading={duplicating}
            onClick={duplicate}
          />
          <CustomButton
            type='button'
            variant='ghost'
            size='md'
            iconOnly
            icon='pi pi-trash'
            className='DocumentActions__Icon DocumentActions__Icon--Trash'
            tooltip={t('editor.document.trashHeader')}
            aria-label={t('editor.document.trashNamed', { name: title ?? t('editor.document.thisContent') })}
            onClick={askTrash}
          />
        </span>
        <CustomButton
          type='button'
          variant='ghost'
          size='md'
          iconOnly
          icon='pi pi-ellipsis-h'
          className='DocumentActions__More'
          aria-label={t('listColumns.actionsFor', { title: title ?? t('editor.document.thisContent') })}
          aria-haspopup='menu'
          onClick={event => menuRef.current?.toggle(event)}
        />
        <Menu
          popup
          ref={menuRef}
          model={[
            { label: t('editor.document.duplicate'), icon: 'pi pi-copy', disabled: duplicating, command: () => void duplicate() },
            { label: t('editor.document.trashHeader'), icon: 'pi pi-trash', className: 'CmsMenuDanger', command: () => void askTrash() }
          ]}
        />
      </div>
    )
  }

  const documentItems: MenuItem[] = [
    { label: t('editor.document.duplicate'), icon: 'pi pi-copy', disabled: duplicating, command: () => void duplicate() },
    { label: t('editor.document.trashHeader'), icon: 'pi pi-trash', className: 'CmsMenuDanger', command: () => void askTrash() }
  ]

  return (
    <div className='DocumentActions'>
      {canHide && (
        <div className='DocumentActions__Visibility' data-tour='visibility'>
          <InputSwitch inputId={`${documentId}-visible`} checked={shown} onChange={event => toggleVisibility(!!event.value)} />
          <label htmlFor={`${documentId}-visible`} className='DocumentActions__Label'>{t('editor.document.showOnSite')}</label>
        </div>
      )}
      <CustomButton type='button' variant='secondary' size='sm' className='DocumentActions__Wide' loading={duplicating} onClick={duplicate}>
        <i className='pi pi-copy' aria-hidden='true' />
        {t('editor.document.duplicate')}
      </CustomButton>
      <CustomButton type='button' variant='danger-ghost' size='sm' className='DocumentActions__Wide' onClick={askTrash}>
        <i className='pi pi-trash' aria-hidden='true' />
        {t('editor.document.trash')}
      </CustomButton>
      {editorMenu && <EditorMoreMenu items={[...editorMenu, ...documentItems]} />}
      {editorMenu && <EditorMoreMenu tablet items={documentItems} />}
    </div>
  )
}

export default DocumentActions
