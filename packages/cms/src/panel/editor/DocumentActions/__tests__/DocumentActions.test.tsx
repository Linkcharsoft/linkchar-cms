import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../../__tests__/render'
import { EditorMenuContext } from '../../EditorMoreMenu/EditorMoreMenu'
import DocumentActions from '../DocumentActions'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))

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

  it('keeps no menu of its own outside the editor', () => {
    renderPanel(<DocumentActions entryId='posts' documentId='p1' />)
    expect(screen.queryByRole('button', { name: 'Más acciones' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Duplicar' })).toBeTruthy()
  })
})
