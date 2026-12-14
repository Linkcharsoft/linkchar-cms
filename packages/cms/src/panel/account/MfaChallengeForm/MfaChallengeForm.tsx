'use client'
import { useFormik } from 'formik'
import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import { useEffect, useRef, useState } from 'react'
import { validateMfaCode } from '../../../core/forms'
import { safePanelPath } from '../../../core/paths'
import { useCms, useT } from '../../client/context'
import { NETWORK_ERROR, orFailure } from '../../client/orFailure'
import { useBrowserSupabase } from '../../client/supabase'
import { submitWithFocus, useFormValidation } from '../../forms/formik'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import InputContainer from '../../primitives/InputContainer/InputContainer'
import Notice from '../../primitives/Notice/Notice'
import type { MfaCodeFormType } from '../../../core/forms'
import type { MfaDeviceType } from '../../../core/roles'

interface Props {
  devices: MfaDeviceType[]
  next?: string
  // The submit button lives elsewhere (a dialog's footer) and points at this form by its id.
  formId?: string
  // Checks the code elsewhere and stays on the screen: the editor signing in again keeps what was typed. Answers an error text.
  verify?: (values: MfaCodeFormType) => Promise<string | null>
}

const MfaChallengeForm = ({ devices, next, formId, verify }: Props) => {
  const { t, translate } = useT()
  const { actions, config } = useCms()
  const supabase = useBrowserSupabase()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [navigating, setNavigating] = useState(false)
  const codeInput = useRef<HTMLInputElement>(null)

  const challenge = async (values: MfaCodeFormType) => {
    const { error } = await supabase.auth.mfa.challengeAndVerify(values)
    if (!error) return null
    return error.code === 'over_request_rate_limit' ? t('auth.mfa.rateLimit') : t('auth.mfa.wrongCode')
  }

  // The code is the only thing this screen asks for.
  useEffect(() => codeInput.current?.focus(), [])

  const formik = useFormik<MfaCodeFormType>({
    initialValues: { factorId: devices[0]?.id ?? '', code: '' },
    validate: useFormValidation(validateMfaCode),
    validateOnChange: true,
    validateOnBlur: false,
    onSubmit: async values => {
      setSubmitError(null)
      const code = { factorId: values.factorId, code: values.code.trim() }
      const failed = verify ? await verify(code) : await challenge(code)
      if (failed) {
        codeInput.current?.focus()
        codeInput.current?.select()
        return setSubmitError(failed)
      }
      if (verify) return
      const result = await orFailure(actions.completeSecondFactor(), { error: NETWORK_ERROR, redirectTo: undefined })
      if (result.error) return setSubmitError(translate(result.error))
      // Full load: the client router cache still holds the redirects it got while the session was aal1.
      if (result.redirectTo) {
        setNavigating(true)
        window.location.replace(safePanelPath(next, config) ?? result.redirectTo)
      }
    }
  })

  return (
    <>
      {submitError && (
        <Notice tone='error'>{submitError}</Notice>
      )}

      <form id={formId} className='DashboardAuthLayout__Form' onSubmit={submitWithFocus(formik, ['factorId', 'code'])} noValidate>
        {devices.length > 1 && (
          <InputContainer label={t('auth.mfa.device')} htmlFor='factorId' error={formik.touched.factorId ? formik.errors.factorId : undefined}>
            <Dropdown
              inputId='factorId'
              className='DashboardAuthLayout__Input'
              value={formik.values.factorId}
              options={devices.map(device => ({ label: device.name, value: device.id }))}
              onChange={event => formik.setFieldValue('factorId', event.value)}
            />
          </InputContainer>
        )}

        <InputContainer label={t('auth.mfa.code')} htmlFor='code' error={formik.touched.code ? formik.errors.code : undefined}>
          <InputText
            ref={codeInput}
            id='code'
            name='code'
            inputMode='numeric'
            autoComplete='one-time-code'
            maxLength={6}
            className='DashboardAuthLayout__Input'
            value={formik.values.code}
            onChange={formik.handleChange}
            invalid={!!(formik.touched.code && formik.errors.code)}
          />
        </InputContainer>

        {!formId && (
          <CustomButton type='submit' className='DashboardAuthLayout__Submit' loading={formik.isSubmitting || navigating}>
            {t('auth.mfa.submit')}
          </CustomButton>
        )}
      </form>
    </>
  )
}

export default MfaChallengeForm
