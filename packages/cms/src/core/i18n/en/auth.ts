import type es from '../es/auth'
import type { CatalogType } from '../types'

const auth = {
  auth: {
    email: 'Email',
    password: 'Password',
    newPassword: 'New password',
    confirmPassword: 'Repeat the password',
    fullName: 'Full name',
    passwordRules: 'At least {min} characters, with letters and numbers.',
    backToLogin: 'Back to sign in',
    login: {
      title: 'Sign in',
      subtitle: 'Sign in with your account\'s email and password.',
      submit: 'Sign in',
      forgot: 'Forgot your password?'
    },
    urlErrors: {
      inactivo: 'Your account is deactivated. Contact an administrator.',
      sesion: 'Your session ended. Sign in again.',
      'link-invalido': 'The link isn\'t valid. Ask for a new one.',
      'link-vencido': 'The link expired or was already used. Ask for a new one.'
    },
    recovery: {
      title: 'Recover your password',
      subtitle: 'Enter your email and we will send you a link to choose a new password.',
      sent: 'If this email has an account, you\'ll get a link in a few minutes. Check your spam folder too.',
      submit: 'Send link'
    },
    reset: {
      title: 'Choose a new password',
      subtitle: 'Use at least {min} characters, with letters and numbers.',
      submit: 'Save password'
    },
    confirm: {
      title: 'Confirm the link',
      submit: 'Continue',
      newLink: 'Get a new link',
      invite: {
        title: 'Your invitation to the panel',
        subtitle: 'Press the button to create your account. The link only activates when you press it.',
        expired: 'The link expired or was already used. Ask whoever invited you to resend the invitation.'
      },
      recovery: {
        title: 'Change your password',
        subtitle: 'Press the button to choose a new password. The link only activates when you press it.',
        expired: 'The link expired or was already used. Ask for a new one from "Forgot your password?".'
      }
    },
    invite: {
      title: 'Welcome',
      subtitle: 'To finish creating your account, tell us your name and choose a password.',
      email: 'Your email',
      submit: 'Create my account'
    },
    mfa: {
      title: 'Two-step verification',
      subtitle: 'Open the authenticator app on your phone and enter the 6-digit code.',
      device: 'Phone',
      code: 'Code',
      submit: 'Verify',
      otherAccount: 'Use another account',
      lostDevice: 'I don\'t have my phone',
      lostDeviceHelp: 'Ask an administrator to reset your two-step verification from Users: you\'ll be able to sign in with just your password and set it up again with another phone.',
      rateLimit: 'Too many attempts. Wait a few minutes.',
      wrongCode: 'The code is wrong or expired. Try the one the app shows now.'
    }
  }
} satisfies CatalogType<typeof es>

export default auth
