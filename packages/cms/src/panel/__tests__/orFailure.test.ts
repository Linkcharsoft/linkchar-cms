import { describe, expect, it } from 'vitest'
import { orFailure } from '../client/orFailure'

describe('orFailure', () => {
  it('passes the answer through', async () => {
    expect(await orFailure(Promise.resolve({ ok: true }), { ok: false })).toEqual({ ok: true })
  })

  it('answers the failure when the action never arrives', async () => {
    expect(await orFailure(Promise.reject(new TypeError('Failed to fetch')), { ok: false })).toEqual({ ok: false })
  })

  it('lets a redirect of the action reach the router', async () => {
    const redirect = Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;replace;/dashboard/login;307;' })
    await expect(orFailure(Promise.reject(redirect), { ok: false })).rejects.toBe(redirect)
  })
})
