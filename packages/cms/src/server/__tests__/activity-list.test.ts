import { beforeEach, describe, expect, it } from 'vitest'
import { listActivity } from '../activity'
import { createFakeDb, fakeContext, signIn } from './fakeSupabase'
import type { FakeDbType } from './fakeSupabase'

const ADMIN = '6f1c3b2a-3333-4c1d-9e0f-000000000001'
const EDITOR = '6f1c3b2a-3333-4c1d-9e0f-000000000002'

const entry = (id: number, action: string, userId: string, day: string) =>
  ({ id, action, user_id: userId, details: {}, document_id: null, created_at: `2026-12-${day}T1${id}:00:00Z` })

let db: FakeDbType

beforeEach(() => {
  db = createFakeDb({
    activity_log: [
      entry(1, 'auth.login', EDITOR, '10'),
      entry(2, 'document.update', EDITOR, '10'),
      entry(3, 'auth.login', ADMIN, '11'),
      entry(4, 'auth.password_change', EDITOR, '11'),
      entry(5, 'auth.login', EDITOR, '12')
    ]
  })
  signIn(db, { id: ADMIN, role: 'admin' })
})

describe('listActivity', () => {
  it('leaves sign-ins out unless they are asked for', async () => {
    const ctx = fakeContext(db)
    const without = await listActivity(ctx)
    expect(without.items.map(item => item.id)).toEqual([4, 2])
    expect(without.total).toBe(2)
    expect(without.loginsHidden).toBe(false)

    const all = await listActivity(ctx, { logins: true })
    expect(all.items.map(item => item.id)).toEqual([5, 4, 3, 2, 1])
    expect((await listActivity(ctx, { group: 'account', logins: true })).items.map(item => item.id)).toEqual([5, 4, 3, 1])
  })

  it('says when an empty list only has sign-ins in it, within the same person and days', async () => {
    const ctx = fakeContext(db)
    const day = await listActivity(ctx, { from: '2026-12-12', to: '2026-12-12' })
    expect(day.items).toEqual([])
    expect(day.loginsHidden).toBe(true)

    expect((await listActivity(ctx, { from: '2026-12-12', to: '2026-12-12', userId: ADMIN })).loginsHidden).toBe(false)
    expect((await listActivity(ctx, { group: 'content', from: '2026-12-12', to: '2026-12-12' })).loginsHidden).toBe(false)
  })
})
