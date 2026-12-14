'use client'
import './SessionDialog.sass'
import { Dialog } from 'primereact/dialog'
import { Password } from 'primereact/password'
import { useEffect, useState } from 'react'
import MfaChallengeForm from '../../account/MfaChallengeForm/MfaChallengeForm'
import { useCms, usePaths, useT } from '../../client/context'
import { useConfirm } from '../../primitives/ConfirmAction/ConfirmAction'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import DialogFooter from '../../primitives/DialogFooter/DialogFooter'
import { focusField } from '../../primitives/DialogFooter/focusField'
import InputContainer from '../../primitives/InputContainer/InputContainer'
import Notice from '../../primitives/Notice/Notice'
import type { MfaCodeFormType } from '../../../core/forms'
import type { MfaDeviceType } from '../../../core/roles'
import type { ReauthFailureType } from '../../../server/session'

interface Props {
  email: string
  userId: string
  // The account this browser is signed in with now, when it isn't the editor's.
  other: string | null
  onSignedIn: () => void
  onHide: () => void
}

type ErrorType = Exclude<ReauthFailureType, 'wrongCode'> | 'network'

const PASSWORD_ID = 'session-password'
const MFA_FORM_ID = 'session-mfa-form'

const SessionDialog = ({ email, userId, other, onSignedIn, onHide }: Props) => {
  const { t } = useT()
  const { actions } = useCms()
  const paths = usePaths()
  const confirm = useConfirm()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<ErrorType | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [devices, setDevices] = useState<MfaDeviceType[] | null>(null)

  const messages: Record<ErrorType, string> = {
    wrongPassword: t('editor.session.wrongPassword'),
    rateLimit: t('errors.auth.rateLimit'),
    inactive: t('editor.session.inactive'),
    network: t('editor.session.network')
  }

  const submit = async () => {
    if (submitting || error === 'inactive') return
    if (!password) return focusField(PASSWORD_ID)
    setSubmitting(true)
    setError(null)
    try {
      const result = await actions.reauthenticate({ email, password, userId })
      if (!result.ok) {
        setError(result.reason === 'wrongCode' ? 'wrongPassword' : result.reason)
        focusField(PASSWORD_ID)
        return
      }
      if (result.devices.length > 0) setDevices(result.devices)
      else onSignedIn()
    } catch {
      setError('network')
    } finally {
      setSubmitting(false)
    }
  }

  const verifyCode = async (code: MfaCodeFormType) => {
    setSubmitting(true)
    try {
      const result = await actions.reauthenticate({ email, password, userId, ...code })
      if (result.ok) {
        onSignedIn()
        return null
      }
      if (result.reason === 'wrongCode') return t('auth.mfa.wrongCode')
      if (result.reason === 'rateLimit') return t('auth.mfa.rateLimit')
      setDevices(null)
      setError(result.reason)
      return null
    } catch {
      return messages.network
    } finally {
      setSubmitting(false)
    }
  }

  // A dialog closing behind this one (the leave question) hands the focus back to what opened it.
  useEffect(() => {
    const keep = (event: FocusEvent) => {
      if (event.target instanceof Element && !event.target.closest('.p-dialog')) {
        window.document.querySelector<HTMLElement>('.SessionDialog input:not([type=hidden])')?.focus()
      }
    }
    window.document.addEventListener('focusin', keep)
    return () => window.document.removeEventListener('focusin', keep)
  }, [])

  const askOtherAccount = () => confirm({
    header: t('editor.session.otherHeader'),
    message: t('editor.session.otherMessage'),
    acceptLabel: t('auth.mfa.otherAccount'),
    rejectLabel: t('editor.session.back'),
    tone: 'danger',
    accept: () => window.location.assign(`${paths.login}?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`)
  })

  // In the content, not the dialog's footer: it scrolls with the fields, so a phone's keyboard never covers it.
  const footer = (
    <DialogFooter>
      <CustomButton type='button' variant='secondary' onClick={onHide}>{t('ui.close')}</CustomButton>
      {devices
        ? <CustomButton type='submit' form={MFA_FORM_ID} loading={submitting}>{t('editor.session.verify')}</CustomButton>
        : <CustomButton type='submit' form='session-form' loading={submitting} disabled={error === 'inactive'}>{t('editor.session.submit')}</CustomButton>}
    </DialogFooter>
  )

  return (
    <Dialog
      visible
      modal
      header={devices ? t('auth.mfa.title') : t('editor.session.title')}
      className='SessionDialog'
      draggable={false}
      focusOnShow={false}
      onShow={() => focusField(PASSWORD_ID)}
      onHide={onHide}
      pt={{ root: { 'aria-describedby': 'session-body' } }}
    >
      {devices ? (
        <div className='SessionDialog__Body'>
          <p id='session-body'>{t('auth.mfa.subtitle')}</p>
          <MfaChallengeForm devices={devices} formId={MFA_FORM_ID} verify={verifyCode} />
          <details className='SessionDialog__Help'>
            <summary>{t('auth.mfa.lostDevice')}</summary>
            <p>{t('auth.mfa.lostDeviceHelp')} {t('editor.session.copyFirst')}</p>
          </details>
          {footer}
        </div>
      ) : (
        <div className='SessionDialog__Body'>
          <p id='session-body'>{t('editor.session.body')}</p>
          {other && <Notice tone='warning'>{t('editor.session.otherOpen', { other, email })}</Notice>}
          <p className='SessionDialog__Account'>{t('editor.session.account', { email })}</p>
          <form
            id='session-form'
            noValidate
            onSubmit={event => {
              event.preventDefault()
              void submit()
            }}
          >
            <InputContainer label={t('auth.password')} htmlFor={PASSWORD_ID} error={error ? messages[error] : undefined}>
              <Password
                inputId={PASSWORD_ID}
                name='password'
                autoComplete='current-password'
                className='SessionDialog__Password'
                inputClassName='SessionDialog__Password'
                value={password}
                onChange={event => setPassword(event.target.value)}
                onFocus={event => event.target.scrollIntoView?.({ block: 'nearest' })}
                invalid={!!error && error !== 'network'}
                feedback={false}
                toggleMask
              />
            </InputContainer>
          </form>
          <div className='SessionDialog__Links'>
            <a href={paths.passwordRecovery} target='_blank' rel='noopener noreferrer' className='SessionDialog__Link'>
              {t('auth.login.forgot')}
              <i className='pi pi-external-link' aria-hidden='true' />
            </a>
            <button type='button' className='SessionDialog__Link' onClick={askOtherAccount}>{t('auth.mfa.otherAccount')}</button>
          </div>
          {footer}
        </div>
      )}
    </Dialog>
  )
}

export default SessionDialog
