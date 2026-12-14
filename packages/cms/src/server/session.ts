import { validateAcceptInvite, validateLogin, validatePasswordRecovery, validatePasswordReset } from '../core/forms'
import { isRecord } from '../core/kinds/shared'
import { emailLinkTarget, isEmailLinkType, panelPaths } from '../core/paths'
import { needsSecondFactor, verifiedDevices } from '../core/roles'
import { logActivity } from './activity'
import { getCurrentProfile, openedFromEmailLink, requireRole } from './auth'
import { CmsRedirect } from './context'
import type { CmsContextType } from './context'
import type { MessageKeyType } from '../core/i18n/types'
import type { EmailLinkType } from '../core/paths'
import type { MfaDeviceType } from '../core/roles'

export interface SessionResultType {
  error?: MessageKeyType
  // Navigated by the client: a redirect() inside a form submit surfaces as an unhandled NEXT_REDIRECT.
  redirectTo?: string
}

export const passwordError = (code: string | undefined): MessageKeyType => {
  if (code === 'weak_password') return 'errors.account.weakPassword'
  if (code === 'same_password') return 'errors.account.samePassword'
  return 'errors.account.passwordFailed'
}

export const login = async (ctx: CmsContextType, values: unknown): Promise<SessionResultType> => {
  const { value: credentials } = validateLogin(values)
  if (!credentials) return { error: 'errors.invalidData' }

  const { data, error } = await ctx.db.auth.signInWithPassword(credentials)
  if (error) {
    if (error.code === 'over_request_rate_limit') return { error: 'errors.auth.rateLimit' }
    if (error.code === 'user_banned') return { error: 'errors.auth.inactive' }
    return { error: 'errors.auth.wrongCredentials' }
  }

  const { data: profile } = await ctx.db.from('profiles').select('active').eq('id', data.user.id).maybeSingle()
  if (!profile?.active) {
    await ctx.db.auth.signOut()
    return { error: 'errors.auth.inactive' }
  }

  const paths = panelPaths(ctx.config)
  // With MFA the session has no role until the second step (RLS), so the login is logged after the code.
  if (needsSecondFactor(data.user.factors, 'aal1')) return { redirectTo: paths.mfaVerify }

  await logActivity(ctx, 'auth.login', null)
  return { redirectTo: paths.home }
}

export type ReauthFailureType = 'wrongPassword' | 'rateLimit' | 'inactive' | 'wrongCode'

export type ReauthResultType = { ok: true, devices: MfaDeviceType[] } | { ok: false, reason: ReauthFailureType }

const signInFailure = (code: string | undefined): ReauthFailureType =>
  code === 'over_request_rate_limit' ? 'rateLimit' : code === 'user_banned' ? 'inactive' : 'wrongPassword'

// The editor's dialog after the session ended mid-edit: the same account only, and no redirect, so nothing typed is lost.
// Checked without cookies: an action that writes them re-renders the page, which redirects a session short of its second step.
// `devices` asks for that step; the dialog sends the password again with the code.
export const reauthenticate = async (ctx: CmsContextType, values: unknown): Promise<ReauthResultType> => {
  const userId = isRecord(values) && typeof values.userId === 'string' ? values.userId : null
  const { value: credentials } = validateLogin(values)
  if (!credentials || !userId) return { ok: false, reason: 'wrongPassword' }
  const second = isRecord(values) && typeof values.factorId === 'string' && typeof values.code === 'string'
    ? { factorId: values.factorId, code: values.code.trim() }
    : null

  const probe = ctx.anonymous()
  const { data, error } = await probe.auth.signInWithPassword(credentials)
  if (error) return { ok: false, reason: signInFailure(error.code) }
  const fail = async (reason: ReauthFailureType): Promise<ReauthResultType> => {
    await probe.auth.signOut({ scope: 'local' })
    return { ok: false, reason }
  }
  if (data.user.id !== userId) return fail('wrongPassword')

  const { data: profile } = await probe.from('profiles').select('active').eq('id', userId).maybeSingle()
  if (!profile?.active) return fail('inactive')

  let session = data.session
  if (needsSecondFactor(data.user.factors, 'aal1')) {
    if (!second) {
      await probe.auth.signOut({ scope: 'local' })
      return { ok: true, devices: verifiedDevices(data.user.factors) }
    }
    const verified = await probe.auth.mfa.challengeAndVerify(second)
    if (verified.error) return fail(verified.error.code === 'over_request_rate_limit' ? 'rateLimit' : 'wrongCode')
    session = verified.data
  }

  const { error: stored } = await ctx.db.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
  if (stored) return fail('wrongPassword')
  await logActivity(ctx, 'auth.login', null, second ? { mfa: true } : undefined)
  return { ok: true, devices: [] }
}

// Whose session this browser holds, past the second step, without redirecting: an editor waiting to sign in again asks.
export const getSessionUser = async (ctx: CmsContextType): Promise<{ id: string } | null> => {
  const { user, mfaPending } = await getCurrentProfile(ctx)
  return user && !mfaPending ? { id: user.id } : null
}

// Always reports success so the form can't be used to find out which emails have an account.
export const requestPasswordReset = async (ctx: CmsContextType, values: unknown): Promise<SessionResultType> => {
  const { value } = validatePasswordRecovery(values)
  if (!value) return { error: 'errors.invalidData' }

  const { error } = await ctx.db.auth.resetPasswordForEmail(value.email)
  if (error) ctx.logger.error('[auth] resetPasswordForEmail:', error.code ?? error.message)
  return {}
}

export const updatePassword = async (ctx: CmsContextType, values: unknown): Promise<SessionResultType> => {
  await requireRole(ctx)
  if (!await openedFromEmailLink(ctx)) return { error: 'errors.auth.linkRequired' }

  const { value } = validatePasswordReset(values)
  if (!value) return { error: 'errors.invalidData' }

  const { error } = await ctx.db.auth.updateUser({ password: value.password })
  if (error) return { error: passwordError(error.code) }
  return { redirectTo: panelPaths(ctx.config).home }
}

const isEmailLink = (values: unknown): values is { tokenHash: string, type: EmailLinkType } =>
  isRecord(values) && typeof values.tokenHash === 'string' && !!values.tokenHash && isEmailLinkType(values.type)

// Spends the token of an invite or recovery email: the page shows a button so a mail scanner can't use it up first.
export const confirmLink = async (ctx: CmsContextType, values: unknown): Promise<SessionResultType> => {
  if (!isEmailLink(values)) return { error: 'auth.urlErrors.link-invalido' }
  const { error } = await ctx.db.auth.verifyOtp({ type: values.type, token_hash: values.tokenHash })
  if (error) return { error: 'auth.urlErrors.link-vencido' }
  return { redirectTo: emailLinkTarget(ctx.config, values.type) }
}

export const acceptInvite = async (ctx: CmsContextType, values: unknown): Promise<SessionResultType> => {
  const { user } = await requireRole(ctx)
  if (!await openedFromEmailLink(ctx)) return { error: 'errors.auth.linkRequired' }

  const { value } = validateAcceptInvite(values)
  if (!value) return { error: 'errors.invalidData' }

  const { error } = await ctx.db.auth.updateUser({ password: value.password })
  if (error) return { error: passwordError(error.code) }

  const { error: profileError } = await ctx.db.from('profiles').update({ name: value.name }).eq('id', user.id)
  if (profileError) return { error: 'errors.auth.nameFailed' }
  return { redirectTo: panelPaths(ctx.config).home }
}

// Called by the browser right after it verified the code (the session cookies are already aal2).
export const completeSecondFactor = async (ctx: CmsContextType): Promise<SessionResultType> => {
  await requireRole(ctx)
  await logActivity(ctx, 'auth.login', null, { mfa: true })
  return { redirectTo: panelPaths(ctx.config).home }
}

// Only this browser: Supabase's default scope ends every session of the user. The account page closes the others.
export const logout = async (ctx: CmsContextType): Promise<never> => {
  await ctx.db.auth.signOut({ scope: 'local' })
  throw new CmsRedirect(panelPaths(ctx.config).login)
}
