import type es from '../es/editor'
import type { CatalogType } from '../types'

const editor = {
  editor: {
    preview: 'Preview',
    previewNeedsUrl: 'Fill in the URL to see the preview',
    previewNeedsUrlIn: 'Fill in the URL in {language} to see the preview',
    reviewAndPublish: 'Review and publish',
    noChangesToPublish: 'No changes to publish',
    closePreview: 'Close preview',
    moreActions: 'More actions',
    seeMissing: 'See what\'s missing',
    missing: 'To publish, fill in:',
    missingMore: ' and {count} more',
    resolveFirst: 'Some changes haven\'t been saved yet. Wait until it says "Saved" (or press Retry) and try again.',
    session: {
      title: 'Your session expired',
      body: 'Your changes are still on screen, but they won\'t be saved until you sign in again.',
      account: 'Signing in as {email}',
      submit: 'Sign in and save',
      verify: 'Verify and save',
      copyFirst: 'Without the verification we can\'t save: copy your changes before leaving.',
      wrongPassword: 'The password is wrong.',
      inactive: 'Your account is deactivated, so we can\'t save. Copy your changes and contact an administrator.',
      network: 'We couldn\'t connect. Check your connection and try again.',
      otherOpen: 'The account {other} is now signed in on this browser. To save these changes, sign in again as {email}.',
      leaveHeader: 'Leave without saving?',
      leaveMessage: 'Your session expired and your latest changes weren\'t saved. If you leave, they\'re lost.',
      leave: 'Leave without saving',
      otherHeader: 'Use another account?',
      otherMessage: 'The unsaved changes on this screen will be lost. If you need them, copy them first.',
      back: 'Back',
      saved: 'Your changes are saved'
    },
    trashedWhileEditing: {
      title: 'Couldn\'t save: it was moved to the trash',
      detail: 'Your latest changes are still on screen but weren\'t saved: copy them before leaving. To keep editing, restore it from {trash}.'
    },
    unsavedOnLeave: {
      title: { one: '{fields} wasn\'t saved in "{title}"', other: '{fields} weren\'t saved in "{title}"' },
      detail: { one: '{reason} Open it again and re-enter it.', other: 'Open it again and re-enter them.' }
    },
    someoneSaved: 'Someone else saved changes',
    reloadAndRetry: 'Reload the page and try again.',
    couldNotFinish: 'We couldn\'t finish',
    language: 'Language',
    languageHelp: 'Texts are entered per language. Images and files reuse the original ones unless you pick others; links and options are the same in all of them.',
    languageMissing: { one: '{count} missing', other: '{count} missing' },
    languageComplete: 'complete',
    discardSection: {
      header: 'Back to published: {label}',
      message: '{label} goes back to what is published. The rest of the page doesn\'t change and what is there now stays in the history.',
      accept: 'Back to published',
      done: '{label}: changes discarded'
    },
    autosave: {
      idle: 'All saved',
      pending: 'Unsaved changes',
      saving: 'Saving…',
      saved: 'Saved',
      savedAt: 'Saved at {time}',
      partial: 'Saved, except the URL: another item already uses it',
      invalid: 'Some fields need fixing',
      conflict: 'Someone else saved changes',
      trashed: 'In the trash: no longer saving',
      signedOut: 'Session expired: not saved',
      signIn: 'Sign in again',
      error: 'Couldn\'t save',
      retry: 'Retry'
    },
    conflict: {
      header: 'Someone else saved changes',
      loadCurrent: 'Load the current version',
      text: 'While you were editing, someone else saved changes{parts}{time}. To avoid overwriting their work, your latest changes weren\'t applied.',
      parts: ' in {parts}',
      time: ' ({time})',
      kept: 'Your version was saved in the content history, so nothing is lost.',
      textNamed: '{name} saved changes{parts}{time} while you were editing. To avoid overwriting their work, your latest changes weren\'t applied.',
      seeMine: 'See my version in the history'
    },
    document: {
      thisContent: 'This content',
      visibilityFailed: 'We couldn\'t change whether it shows on the site. Check your connection and try again.',
      willShow: 'It will be shown on the site',
      willHide: 'It will be hidden from the site',
      nextPublish: 'This takes effect the next time changes are published.',
      trashHeader: 'Move to the trash',
      trashMessage: '{name} goes to the trash. You can restore it from there for 30 days. If it\'s published, it\'s removed from the site the next time changes are published.',
      usedBy: 'These items use it and will be left without it once changes are published:',
      trashFailed: 'We couldn\'t move it to the trash. Check your connection and try again.',
      trashed: 'Moved to the trash',
      duplicateFailed: 'We couldn\'t duplicate it',
      duplicate: 'Duplicate',
      duplicateNamed: 'Duplicate {name}',
      trash: 'Trash',
      trashNamed: 'Move {name} to the trash',
      showOnSite: 'Show on the site'
    },
    page: {
      backToPublished: 'Back to published',
      outline: 'Page sections',
      outlineTitle: 'On this page',
      goTo: 'Go to a section',
      goToLabel: 'Go to a section of the page',
      missing: 'Incomplete',
      changed: 'Changed',
      changedUnpublished: 'With unpublished changes',
      hidden: 'Hidden',
      hiddenOnSite: 'Hidden on the site',
      marksMissing: 'incomplete',
      missingIn: { one: '{count} missing in {language}', other: '{count} missing in {language}' },
      marksChanged: 'changed',
      marksHidden: 'hidden',
      hiddenNotice: 'This section isn\'t shown on the site. Turn on "Show on the site" to show it again.',
      usesBefore: 'It also shows content from ',
      usesAfter: ', edited separately.',
      and: ' and '
    },
    previewPane: {
      size: 'Screen size',
      resize: 'Preview width',
      open: 'Open in a new tab',
      frame: 'Preview of the site with the unpublished changes',
      frameIn: 'Preview of the site in {language} with the unpublished changes',
      devices: { desktop: 'Desktop', tablet: 'Tablet', mobile: 'Phone' }
    },
    seoPreview: {
      group: 'Google preview',
      label: 'How it looks on Google',
      titleMissing: 'The title is missing',
      descriptionMissing: 'Google will pick a text from the page.',
      fallback: 'What you leave empty is filled in from the page content.'
    },
    history: {
      open: 'History',
      now: 'Now',
      version: 'Version',
      reasons: {
        publish: 'Published version',
        restore: 'Draft before restoring',
        discard: 'Draft before discarding changes',
        conflict: 'Your version, kept aside (someone else edited at the same time)',
        checkpoint: 'Automatic save'
      },
      thePage: 'The page',
      theDraft: 'The draft',
      restorePageHeader: 'Restore the whole page',
      restoreHeader: 'Restore version',
      restoreMessage: '{scope} goes back to the version from {date}. What\'s there now stays in the history.',
      restore: 'Restore',
      restoreAll: 'Restore all',
      restored: 'Version restored to the draft',
      restoreSectionHeader: 'Restore {label}',
      restoreSectionMessage: '{label} goes back to the version from {date}. The rest of the page doesn\'t change, and what\'s there now stays in the history.',
      restoreSection: 'Restore section',
      sectionRestored: '{label}: version restored to the draft',
      discardHeader: 'Discard changes',
      discardMessage: '{scope} goes back to what is published. What is there now stays in the history.',
      discard: 'Discard changes',
      discarded: 'Changes discarded',
      unpublished: 'There are unpublished changes.',
      empty: 'There are no versions yet.',
      emptyHelp: 'One is saved when publishing and another every 15 minutes while you edit.',
      showChanges: 'See changes',
      loadMore: 'Load more',
      loadFailed: 'We couldn\'t load the history.',
      retryLoad: 'Retry',
      same: 'It is the same as the current draft.',
      today: 'Today',
      yesterday: 'Yesterday'
    }
  },
  fields: {
    locale: {
      shared: 'Same in every language',
      sharedItems: 'Adding, removing or reordering items changes every language; here you translate their texts.',
      originalEmpty: 'No text in {language}.',
      showAll: 'Show all',
      showLess: 'Show less'
    },
    chooseOne: 'Choose an option',
    chooseMany: 'Choose one or more options',
    allOptions: 'All options',
    regenerateSlug: 'Generate again',
    slugPublished: 'This URL is live: if you change it, visitors using the old one are sent to the new one.',
    issues: { one: '{count} field to review', other: '{count} fields to review' },
    counter: '{count} of {max} characters',
    placeholders: {
      url: 'https://',
      video: 'https://www.youtube.com/watch?v=…',
      phone: '+1 555 …',
      color: '#1f5fa8'
    },
    color: {
      pick: 'Pick {label} with the color picker',
      presets: 'Suggested colors for {label}',
      preset: 'Use {value}'
    },
    cards: 'Options for {label}',
    button: {
      text: 'Button text',
      style: 'Style',
      target: 'Target'
    },
    link: {
      kinds: {
        entry: 'Site page',
        internal: 'Site URL',
        external: 'External site',
        email: 'Email',
        tel: 'Phone',
        anchor: 'Section of this page'
      },
      placeholders: {
        internal: '/contact',
        external: 'https://',
        email: 'hello@yoursite.com',
        tel: '+1 555 …',
        anchor: '#contact'
      },
      typeOf: 'Link type for {label}',
      targetOf: 'Target of {label}',
      documentOf: 'Item for {label}',
      sectionOf: 'Section of {label}',
      pickEntry: 'Choose a page or an item',
      wholePage: 'Whole page',
      newTab: 'Open in a new tab'
    },
    list: {
      add: 'Add',
      addItem: 'Add {item}',
      count: '{count} of {max}',
      countMin: '{count}, at least {min}',
      countRange: '{count} of {max}, at least {min}',
      item: '{label} {number}',
      full: 'There are already {max}: remove one to add another',
      atMin: 'There must be at least {min}',
      expandAll: 'Expand all',
      collapseAll: 'Collapse all',
      removeHeader: 'Delete item',
      removeMessage: 'Delete "{title}"?',
      remove: 'Delete'
    },
    blocks: {
      add: 'Add block',
      removeHeader: 'Delete block',
      removeMessage: 'Delete the block "{title}"?',
      empty: 'No content yet',
      fallback: 'Block',
      unknownTitle: 'Block no longer in use',
      removeUnknownMessage: 'Delete the block that\'s no longer in use?',
      unknown: 'The site no longer shows it and it can\'t be edited. You can delete it.'
    },
    sortable: {
      move: 'Move {title}',
      duplicate: 'Duplicate {title}',
      remove: 'Delete {title}',
      dragStart: 'Moving {label}, position {position} of {total}.',
      dragOver: '{label} moves to position {position}.',
      dragEnd: '{label} is now at position {position}.',
      dragCancel: 'Moving {label} was cancelled.',
      instructions: 'To move, press space or enter. Use the arrows to change the position and space or enter to drop. Escape cancels.'
    }
  }
} satisfies CatalogType<typeof es>

export default editor
