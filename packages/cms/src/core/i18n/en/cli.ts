import type es from '../es/cli'
import type { CatalogType } from '../types'

const cli = {
  emails: {
    invite: {
      subject: 'You\'re invited to the content panel',
      title: 'You\'re invited to the content panel',
      body: 'To create your account, choose your password from this link:',
      action: 'Create my account',
      ignore: 'If you didn\'t expect this invitation, ignore this email.'
    },
    recovery: {
      subject: 'Choose a new password',
      title: 'Choose a new password',
      body: 'You asked to recover your password for the content panel. Use this link to choose a new one:',
      action: 'Choose a new password',
      ignore: 'If it wasn\'t you, ignore this email: your password stays the same.'
    }
  },
  starter: {
    settings: 'Site settings',
    siteName: 'Site name',
    tagline: 'Short description',
    shareImage: 'Share image',
    home: 'Home',
    hero: 'Hero',
    title: 'Title',
    intro: 'Introduction',
    folder: 'Site',
    notFound: 'We couldn\'t find this page'
  }
} satisfies CatalogType<typeof es>

export default cli
