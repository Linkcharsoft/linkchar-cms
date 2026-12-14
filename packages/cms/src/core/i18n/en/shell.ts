import type es from '../es/shell'
import type { CatalogType } from '../types'

const shell = {
  nav: {
    overview: 'Overview',
    pages: 'Pages',
    media: 'Media',
    users: 'Users',
    activity: 'Activity',
    trash: 'Trash',
    groups: {
      content: 'Content',
      site: 'Site',
      admin: 'Administration'
    }
  },
  shell: {
    brandTag: 'CMS',
    skipToContent: 'Skip to content',
    tagline: 'Content panel',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    sections: 'Panel sections',
    viewSite: 'View site',
    viewSiteNewTab: 'View site (opens in a new tab)',
    account: 'My account',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
    someone: 'User',
    publish: 'Publish',
    pending: 'Pending',
    pendingChanges: { one: '{count} pending change', other: '{count} pending changes' },
    incompleteChanges: { one: '{count} incomplete change: it won\'t be published until it\'s complete', other: '{count} incomplete changes: they won\'t be published until they\'re complete' },
    loading: 'Loading…',
    notFound: {
      title: 'We couldn\'t find this screen',
      description: 'The link may be misspelled, or the content no longer exists.',
      home: 'Go to the overview'
    },
    error: {
      title: 'Something went wrong',
      description: 'We couldn\'t show this screen. Try again; if it keeps happening, contact support.',
      reference: 'Support code: {digest}',
      retry: 'Retry',
      home: 'Go to the overview'
    }
  }
} satisfies CatalogType<typeof es>

export default shell
