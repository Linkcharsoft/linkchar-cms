import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../../__tests__/render'
import { EditorMenuContext } from '../../EditorMoreMenu/EditorMoreMenu'
import { EditorSaveContext } from '../../editorSave'
import DocumentActions from '../DocumentActions'
import type { EditorSaveType } from '../../editorSave'
import type { ConfirmDialogProps } from 'primereact/confirmdialog'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))

const confirmDialog = vi.hoisted(() => vi.fn())
vi.mock('primereact/confirmdialog', () => ({ confirmDialog, ConfirmDialog: () => null }))

afterEach(cleanup)

describe('DocumentActions in the editor', () => {
  it('adds duplicate and trash after the editor\'s own items in the phone menu', async () => {
    const preview = vi.fn()
    renderPanel(
      <EditorMenuContext.Provider value={[{ label: 'Vista previa', command: preview }]}>
        <DocumentActions entryId='posts' documentId='p1' />
      </EditorMenuContext.Provider>
    )
    const [phone] = screen.getAllByRole('button', { name: 'Más acciones' })
    expect(phone.closest('.EditorMoreMenu--Tablet')).toBeNull()
    fireEvent.click(phone)
    const items = await screen.findAllByRole('menuitem', { hidden: true })
    expect(items.map(item => item.textContent)).toEqual(['Vista previa', 'Duplicar', 'Mandar a la papelera'])
    fireEvent.click(items[0].querySelector('a') ?? items[0])
    expect(preview).toHaveBeenCalledTimes(1)
  })

  it('folds only duplicate and trash into the tablet menu, preview and history stay in the bar', async () => {
    renderPanel(
      <EditorMenuContext.Provider value={[{ label: 'Vista previa', command: vi.fn() }]}>
        <DocumentActions entryId='posts' documentId='p1' />
      </EditorMenuContext.Provider>
    )
    const tablet = screen.getAllByRole('button', { name: 'Más acciones' }).find(button => button.closest('.EditorMoreMenu--Tablet'))
    fireEvent.click(tablet!)
    const items = await screen.findAllByRole('menuitem', { hidden: true })
    expect(items.map(item => item.textContent)).toEqual(['Duplicar', 'Mandar a la papelera'])
  })

  const inEditor = (save: EditorSaveType, actions: object) => renderPanel(
    <EditorSaveContext.Provider value={save}>
      <EditorMenuContext.Provider value={[]}>
        <DocumentActions entryId='posts' documentId='p1' />
      </EditorMenuContext.Provider>
    </EditorSaveContext.Provider>,
    { actions: actions as never }
  )

  it('duplicates only after the pending edits are saved', async () => {
    const order: string[] = []
    const settle = async () => { order.push('settle'); return true }
    const duplicateDocument = async () => { order.push('duplicate'); return { ok: true } }
    inEditor({ flush: vi.fn(), settle }, { duplicateDocument })
    fireEvent.click(screen.getByRole('button', { name: 'Duplicar' }))
    await waitFor(() => expect(order).toEqual(['settle', 'duplicate']))
  })

  it('stays in the editor without duplicating when a field could not be saved', async () => {
    const settle = vi.fn(async () => false)
    const duplicateDocument = vi.fn()
    inEditor({ flush: vi.fn(), settle }, { duplicateDocument })
    fireEvent.click(screen.getByRole('button', { name: 'Duplicar' }))
    await waitFor(() => expect(settle).toHaveBeenCalledOnce())
    expect(duplicateDocument).not.toHaveBeenCalled()
  })

  it('saves what it can before trashing, and trashes although a field stays unsaved', async () => {
    const order: string[] = []
    const flush = async () => { order.push('flush'); return false }
    const trashDocument = async () => { order.push('trash'); return { ok: true } }
    inEditor({ flush, settle: vi.fn() }, { getDocumentUsage: async () => [], trashDocument })
    fireEvent.click(screen.getByRole('button', { name: 'Papelera' }))
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled())
    await (confirmDialog.mock.lastCall![0] as ConfirmDialogProps).accept!()
    expect(order).toEqual(['flush', 'trash'])
  })

  it('keeps no menu of its own outside the editor', () => {
    renderPanel(<DocumentActions entryId='posts' documentId='p1' />)
    expect(screen.queryByRole('button', { name: 'Más acciones' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Duplicar' })).toBeTruthy()
  })
})
