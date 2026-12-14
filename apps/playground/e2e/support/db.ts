import { createHmac } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const secretKey = process.env.SUPABASE_SECRET_KEY ?? ''
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

// The suite writes freely: it refuses anything but the local Supabase.
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error(`E2E only runs against a local Supabase, not "${url}"`)
if (!secretKey) throw new Error('SUPABASE_SECRET_KEY is missing: run `pnpm db:status` and copy it to .env.local')

export const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } })

export const PASSWORD = 'QaLocal12345'

export const QA = {
  super: { id: 'a0000000-0000-0000-0000-000000000001', email: 'qa-super@local.test', name: 'QA Super' },
  editor: { id: 'a0000000-0000-0000-0000-000000000002', email: 'qa-editor@local.test', name: 'QA Editor' }
} as const

export const TOUR_IDS = ['welcome', 'pages', 'page-editor', 'site', 'document', 'collection', 'media', 'publish', 'account']

// Back to the seed: password, name, role, tours seen and no two-step devices.
export const resetQaUsers = async () => {
  for (const user of Object.values(QA)) {
    await admin.auth.admin.updateUserById(user.id, { password: PASSWORD, ban_duration: 'none' })
    const { data } = await admin.auth.admin.mfa.listFactors({ userId: user.id })
    for (const factor of data?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: user.id, id: factor.id })
    await admin.from('profiles').update({
      name: user.name,
      active: true,
      avatar: null,
      seen_tours: TOUR_IDS,
      role: user === QA.super ? 'superadmin' : 'editor',
      can_publish: false
    }).eq('id', user.id)
  }
}

// Documents and media the suites created are recognizable by this prefix.
export const E2E_PREFIX = 'E2E'

// RFC 6238 code of a base32 secret, as an authenticator app shows it.
export const totp = (secret: string, at = Date.now()) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...secret.replace(/=+$/, '').toUpperCase()].map(char => alphabet.indexOf(char).toString(2).padStart(5, '0')).join('')
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map(byte => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)))
  const digest = createHmac('sha1', key).update(counter).digest()
  const offset = digest[digest.length - 1] & 0xf
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

// A verified two-step device for the user, enrolled as the panel does it; resetQaUsers removes it.
export const enrollTotp = async (email: string) => {
  const client = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
  await client.auth.signInWithPassword({ email, password: PASSWORD })
  const { data: factor, error } = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'E2E' })
  if (error) throw error
  const { data: challenge } = await client.auth.mfa.challenge({ factorId: factor.id })
  const { error: verifyError } = await client.auth.mfa.verify({ factorId: factor.id, challengeId: challenge!.id, code: totp(factor.totp.secret) })
  if (verifyError) throw verifyError
  return factor.totp.secret
}
