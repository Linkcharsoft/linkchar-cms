import type es from '../es/lists'
import type { CatalogType } from '../types'

const lists = {
  listColumns: {
    status: 'Status',
    edited: 'Last edited',
    actions: 'Actions',
    reorder: 'Reorder'
  },
  pagesList: {
    subtitle: 'Every page of the site with all its content: open one to edit its sections and how it shows up on Google.',
    page: 'Page',
    alsoShows: 'Also shows',
    viewOnSite: '(view on the site, opens in a new tab)',
    systemPage: 'No URL of its own',
    noContent: 'No content',
    useCount: '{label} ({count})',
    edit: 'Edit',
    editNamed: 'Edit {name}'
  },
  collectionList: {
    fallbackTitle: 'Collection',
    count: { one: '{count} item', other: '{count} items' },
    sections: '{name} sections',
    title: 'Title',
    searchPlaceholder: 'Search by title',
    sortBy: 'Sort by',
    filterStatus: 'Filter by status',
    allStatuses: 'All statuses',
    sorts: {
      manual: 'Manual order',
      updated: 'Recently edited',
      title: 'Title'
    },
    reorderFailed: 'We couldn\'t save the order',
    moveUp: 'Move {title} up',
    moveDown: 'Move {title} down',
    reorderHint: 'To reorder, clear the search and the filters and pick "Manual order".',
    backToManual: 'Show in manual order',
    reorderPageOnly: 'Reordering happens within this page; the others keep their order.',
    createFailed: 'We couldn\'t create it',
    noResults: 'No results match those filters.',
    empty: 'There is no content yet.',
    emptyHelp: 'To get started, use the button above.'
  },
  publishPanel: {
    title: 'Publish changes',
    subtitle: 'What you edit is saved as a draft. When changes are published, the site is updated with all of them together in about 5 minutes.',
    pending: 'Pending changes',
    allLive: 'Everything in the panel is already on the site.',
    ready: { one: '{count} change ready to publish', other: '{count} changes ready to publish' },
    summary: '{ready}.',
    summaryIncomplete: '{ready} · {incomplete}.',
    incomplete: { one: '{count} incomplete', other: '{count} incomplete' },
    publish: 'Publish changes',
    publishCount: 'Publish changes ({count})',
    cannotPublish: 'You can edit but not publish. An administrator can publish these changes or give you permission.',
    include: 'Include "{title}" when publishing',
    selectAll: 'Select all',
    selectNone: 'Clear selection',
    noneSelected: 'Select at least one change to publish.',
    buildingNoticeNow: 'The site is updating with the changes that were just published. You can publish the new changes once it finishes.',
    buildingNotice: { one: 'The site is updating with the changes published {count} minute ago. You can publish the new changes once it finishes.', other: 'The site is updating with the changes published {count} minutes ago. You can publish the new changes once it finishes.' },
    groups: {
      new: 'New on the site',
      changed: 'With changes',
      removed: 'Removed from the site'
    },
    sectionsChanged: 'Changed: {sections}',
    urlChange: 'The URL changes from {from} to {to}. Old links will redirect to the new one.',
    problems: 'Not published until these are filled in: {fields}.',
    urlTaken: '"{name}" uses the URL {path} on the site. Change the URL of one of them.',
    urlFreedBy: '"{name}" uses the URL {path} on the site: select it too so they go live together.',
    conflictDetail: 'Check: {names}.',
    confirm: {
      publishes: 'To be published:',
      removes: 'To be removed from the site:',
      item: '{title} ({entry})',
      more: 'and {count} more',
      accept: 'Publish'
    },
    eta: 'The site updates in about 5 minutes.',
    failed: 'Not published',
    done: 'Changes published',
    buildNotStarted: 'But we couldn\'t start the site update. Contact support.',
    history: 'Publish history',
    historyEmpty: 'Nothing has been published yet.',
    published: { one: '{count} published', other: '{count} published' },
    removed: { one: '{count} removed from the site', other: '{count} removed from the site' },
    removedItem: 'Removed: {title}',
    errorReason: 'Reason: {reason}',
    errorDetail: 'For support: {detail}',
    retry: 'Retry',
    retryOf: 'Retry',
    simulated: 'Test',
    console: 'See the technical log (for support)',
    circuitUnconfirmed: 'We haven\'t received any confirmation from the site yet: changes marked as published may not have reached it. Contact support.',
    retrying: 'Retrying the site update',
    retryFailed: 'We couldn\'t retry',
    allInActivity: 'See all in Activity'
  },
  trashList: {
    subtitle: 'Content stays here for {days} days and is then deleted automatically. Images and files have their own trash in {media}.',
    content: 'Content',
    searchPlaceholder: 'Search by title',
    noResults: 'Nothing matches that search.',
    trashedAt: 'In the trash since',
    offSite: 'Off the site',
    empty: 'The trash is empty.',
    restore: 'Restore',
    restoreFailed: 'We couldn\'t restore it',
    restored: 'Restored',
    restoredDetail: '"{title}" is back in {entry}.',
    purgeHeader: 'Delete forever',
    purgeMessage: '"{title}" is deleted forever, along with its history. This can\'t be undone.',
    purge: 'Delete forever',
    purgeNamed: 'Delete {title} forever',
    purgeFailed: 'We couldn\'t delete it',
    purged: 'Deleted forever'
  }
} satisfies CatalogType<typeof es>

export default lists
