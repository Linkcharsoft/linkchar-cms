'use client'
import MfaChallengeForm from '../../account/MfaChallengeForm/MfaChallengeForm'
import { useCms, useT } from '../../client/context'
import type { MfaDeviceType } from '../../../core/roles'

interface Props {
  devices: MfaDeviceType[]
  next?: string
}

const MfaVerifyPage = ({ devices, next }: Props) => {
  const { t } = useT()
  const { actions } = useCms()

  return (
    <main id='main' className='DashboardAuthLayout__Card'>
      <div className='DashboardAuthLayout__Header'>
        <h1 className='DashboardAuthLayout__Title'>{t('auth.mfa.title')}</h1>
        <p className='DashboardAuthLayout__Subtitle'>{t('auth.mfa.subtitle')}</p>
      </div>

      <MfaChallengeForm devices={devices} next={next} />

      <details className='DashboardAuthLayout__Details'>
        <summary>{t('auth.mfa.lostDevice')}</summary>
        <p>{t('auth.mfa.lostDeviceHelp')}</p>
      </details>

      <form action={actions.logout} className='flex justify-center'>
        <button type='submit' className='DashboardAuthLayout__Link'>{t('auth.mfa.otherAccount')}</button>
      </form>
    </main>
  )
}

export default MfaVerifyPage
