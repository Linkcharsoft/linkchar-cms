import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSessionUser, reauthenticate } from '../session'
import { createFakeDb, fakeContext, signIn } from './fakeSupabase'
import type { FakeDbType } from './fakeSupabase'
import type { Mock } from 'vitest'

const EDITOR = 'u-editor'
const CREDENTIALS = { email: 'ana@acme.test', password: 'secreta123', userId: EDITOR }
const FACTOR = { id: 'f1', factor_type: 'totp', status: 'verified', friendly_name: 'Celular', created_at: '2026-10-01T00:00:00Z' }
const SESSION = { access_token: 'aal1-access', refresh_token: 'aal1-refresh' }
const VERIFIED = { access_token: 'aal2-access', refresh_token: 'aal2-refresh' }

let db: FakeDbType
let setSession: Mock
let challengeAndVerify: Mock

const answer = (user: { id: string, factors?: unknown[] } | null, code?: string) => {
  db.authApi.signInWithPassword = async () => (code ? { data: { user: null, session: null }, error: { code } } : { data: { user: { factors: [], ...user }, session: SESSION }, error: null })
}

beforeEach(() => {
  db = createFakeDb()
  db.user = null
  setSession = vi.fn(async () => ({ data: {}, error: null }))
  challengeAndVerify = vi.fn(async () => ({ data: VERIFIED, error: null }))
  db.authApi.setSession = setSession
  Object.assign(db.authApi, { mfa: { challengeAndVerify } })
  db.tables.profiles.push({ id: EDITOR, name: 'Ana', avatar: null, role: 'editor', can_publish: false, active: true, seen_tours: [] })
})

describe('reauthenticate', () => {
  it('signs the same account in again without leaving the screen, and logs the sign-in', async () => {
    answer({ id: EDITOR })
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: true, devices: [] })
    expect(setSession).toHaveBeenCalledWith(SESSION)
    expect(db.tables.activity_log).toEqual([expect.objectContaining({ action: 'auth.login' })])
  })

  it('asks for the second step of an account that has one, and stores the session only once the code is right', async () => {
    answer({ id: EDITOR, factors: [FACTOR] })
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: true, devices: [{ id: 'f1', name: 'Celular', createdAt: FACTOR.created_at }] })
    expect(setSession).not.toHaveBeenCalled()
    expect(db.tables.activity_log).toEqual([])

    challengeAndVerify.mockResolvedValueOnce({ data: null, error: { code: 'mfa_verification_failed' } })
    expect(await reauthenticate(fakeContext(db), { ...CREDENTIALS, factorId: 'f1', code: '000000' })).toEqual({ ok: false, reason: 'wrongCode' })
    expect(setSession).not.toHaveBeenCalled()

    expect(await reauthenticate(fakeContext(db), { ...CREDENTIALS, factorId: 'f1', code: ' 123456 ' })).toEqual({ ok: true, devices: [] })
    expect(challengeAndVerify).toHaveBeenLastCalledWith({ factorId: 'f1', code: '123456' })
    expect(setSession).toHaveBeenCalledWith(VERIFIED)
    expect(db.tables.activity_log).toEqual([expect.objectContaining({ action: 'auth.login' })])
  })

  it('says why it could not sign in', async () => {
    answer(null, 'invalid_credentials')
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: false, reason: 'wrongPassword' })
    answer(null, 'over_request_rate_limit')
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: false, reason: 'rateLimit' })
    answer(null, 'user_banned')
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: false, reason: 'inactive' })
    expect(await reauthenticate(fakeContext(db), { email: 'ana@acme.test', password: '' })).toEqual({ ok: false, reason: 'wrongPassword' })
  })

  it('never stores a session of another account or of a deactivated one', async () => {
    const signOut = vi.fn(async () => ({ error: null }))
    db.authApi.signOut = signOut
    answer({ id: 'u-other' })
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: false, reason: 'wrongPassword' })
    db.tables.profiles[0].active = false
    answer({ id: EDITOR })
    expect(await reauthenticate(fakeContext(db), CREDENTIALS)).toEqual({ ok: false, reason: 'inactive' })
    expect(signOut).toHaveBeenCalledTimes(2)
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(setSession).not.toHaveBeenCalled()
  })
})

describe('getSessionUser', () => {
  it('names the account of this browser past its second step, and nobody without a session', async () => {
    expect(await getSessionUser(fakeContext(db))).toBeNull()
    signIn(db, { id: EDITOR })
    expect(await getSessionUser(fakeContext(db))).toEqual({ id: EDITOR })
    db.user = { id: EDITOR, factors: [FACTOR] }
    expect(await getSessionUser(fakeContext(db))).toBeNull()
  })
})
