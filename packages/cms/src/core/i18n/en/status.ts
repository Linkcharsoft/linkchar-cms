import type es from '../es/status'
import type { CatalogType } from '../types'

const status = {
  documentStatus: {
    hidden: 'Hidden',
    new: 'Ready to publish',
    incomplete: 'Incomplete',
    published: 'Published',
    changed: 'Unpublished changes',
    changedIncomplete: 'Published · incomplete',
    unpublishing: 'Removed on publish'
  },
  documentStatusHelp: {
    hidden: 'Not shown on the site. To show it, turn on "Show on the site".',
    new: 'Not on the site yet. It goes live the next time changes are published.',
    incomplete: 'Not on the site yet: required fields are missing.',
    published: 'It\'s on the site, same as here.',
    changed: 'It\'s on the site. The changes go live the next time changes are published.',
    changedIncomplete: 'It\'s on the site as it was. The changes won\'t go live until what\'s missing is filled in.',
    unpublishing: 'It\'s on the site and will be removed the next time changes are published.'
  },
  publishStatus: {
    building: 'Publishing',
    buildingStarted: 'Publishing · just started',
    buildingFor: 'Publishing · {minutes} min ago',
    deploying: 'Publishing · almost done',
    success: 'Done',
    failed: 'Publishing failed',
    unconfirmed: 'Unconfirmed'
  },
  publishStatusHelp: {
    building: 'The site is updating. It usually takes about 5 minutes.',
    deploying: 'Your changes are ready and going live. It usually takes 2 or 3 more minutes; no need to retry.',
    success: 'The site already shows these changes.',
    failed: 'We couldn\'t update the site, so it still shows the previous version. Retry from Publish; if it fails again, contact support.',
    failedNoPublish: 'We couldn\'t update the site, so it still shows the previous version. An administrator can retry it from Publish.',
    failedHere: 'We couldn\'t update the site, so it still shows the previous version. Retry it; if it fails again, contact support.',
    unconfirmed: 'We didn\'t get confirmation that the site was updated. Check the site: if you don\'t see the changes, contact support.'
  },
  roles: {
    editor: 'Editor',
    admin: 'Administrator',
    superadmin: 'Technical team'
  },
  roleHelp: {
    editor: 'Can edit content; can publish only if you allow it.',
    admin: 'Can edit, publish, see the activity and manage users.',
    superadmin: 'Everything, including technical settings. Only for the team that maintains the site.'
  },
  userStatus: {
    active: 'Active',
    invited: 'Invitation pending',
    inactive: 'Deactivated'
  }
} satisfies CatalogType<typeof es>

export default status
