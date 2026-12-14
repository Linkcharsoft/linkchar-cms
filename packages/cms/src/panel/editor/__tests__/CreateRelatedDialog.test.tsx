import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderPanel } from '../../__tests__/render'
import CreateRelatedDialog from '../CreateRelatedDialog/CreateRelatedDialog'

afterEach(cleanup)

describe('CreateRelatedDialog', () => {
  it('creates one document however many times Enter is pressed while it saves', async () => {
    let finish: (value: { id: string, title: string }) => void = () => undefined
    const createRelated = vi.fn(() => new Promise(resolve => { finish = resolve }))
    const onCreated = vi.fn()
    renderPanel(<CreateRelatedDialog entryId='team' initialTitle='Ana' onCreated={onCreated} onHide={vi.fn()} />, { actions: { createRelated } as never })
    const form = document.querySelector('.CreateRelatedDialog__Form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    finish({ id: 'new', title: 'Ana' })
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1))
    expect(createRelated).toHaveBeenCalledTimes(1)
    expect(screen.getByDisplayValue('Ana')).toBeTruthy()
  })
})
