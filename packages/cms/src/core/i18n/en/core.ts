import type es from '../es/core'
import type { CatalogType } from '../types'

const core = {
  common: {
    yes: 'Yes',
    no: 'No',
    empty: '—',
    changed: 'Changed'
  },
  validation: {
    required: 'This field is required',
    invalid: 'Check this value',
    maxLength: 'Use up to {max} characters',
    pattern: 'Check the format of this value',
    email: 'Enter a valid email',
    url: 'Enter a URL starting with https://',
    phone: 'Enter a valid phone number',
    slug: 'Use lowercase letters, numbers and dashes',
    video: 'Paste a YouTube or Vimeo link',
    richText: 'Check this text',
    number: 'Enter a number',
    min: 'The minimum is {min}',
    max: 'The maximum is {max}',
    date: 'Pick a date from the calendar',
    option: 'Choose a valid option',
    color: 'Use a color like #1f5fa8',
    maxOptions: 'Choose up to {max}',
    minOptions: 'Choose at least {min}',
    linkEntry: 'Choose a page or another item from the site',
    linkType: 'Pick one of the options',
    linkInternal: 'The URL must start with / (e.g. /contact)',
    linkExternal: 'Enter a URL starting with https://',
    linkEmail: 'Enter a valid email',
    linkTel: 'Enter a valid phone number',
    linkAnchor: 'The section must start with # (e.g. #contact)',
    variant: 'Pick one of the options',
    time: 'Use the format 09:30',
    timeOrder: 'Closing time can\'t be the same as opening time',
    file: 'Choose another file',
    maxImages: 'Remove images: the maximum is {max}',
    minImages: 'Add images: the minimum is {min}',
    reference: 'The chosen item is no longer available. Choose another one.',
    maxItems: 'You can add up to {max}',
    minItems: 'Add at least {min}',
    blockType: 'This block no longer exists: delete it to be able to save.',
    maxBlocks: 'Delete blocks: the maximum is {max}',
    minBlocks: { one: 'Add at least {count} block', other: 'Add at least {count} blocks' },
    translationMissing: 'Missing in {language}',
    altOf: 'Alt text of {field}',
    posterOf: 'Poster of the video in {field}',
    altMissing: 'Missing alt text in {language}',
    slugTaken: 'Another item already uses this URL',
    slugLive: 'On the site, "{title}" still uses this URL. Publish both together, or change this one before publishing.'
  },
  errors: {
    invalidData: 'Check the data you entered.',
    network: 'We couldn\'t connect. Check your connection and try again.',
    forbidden: 'You aren\'t allowed to do this.',
    unknownEntry: 'We couldn\'t find this type of content. Reload the page; if it keeps happening, contact support.',
    documents: {
      saveFailed: 'We couldn\'t save. Check your connection.',
      gone: 'This item no longer exists. Reload the page.',
      busy: 'There are many changes at once. Wait a few seconds and try again.',
      createFailed: 'We couldn\'t create the content. Try again.',
      updateFailed: 'We couldn\'t save the change. Try again.'
    },
    versions: {
      gone: 'That version no longer exists.',
      notPublished: 'This content hasn\'t been published yet.',
      slugTaken: 'Another item now uses that version\'s URL. Change that item\'s URL and restore the version again.',
      failed: 'We couldn\'t restore. Try again.'
    },
    trash: {
      slugTaken: 'Another item now uses its URL. Change that item\'s URL and restore this one again.',
      restoreFailed: 'Reload the page and try again; if it keeps failing, contact support.',
      notTrashed: 'It\'s no longer in the trash (someone may have restored it). Reload the page.',
      stillPublished: 'It is still published: publish the changes to remove it from the site, then delete it.',
      purgeFailed: 'Reload the page and try again.'
    },
    publish: {
      stale: 'Something changed while you were reviewing. Refresh the list and publish again.',
      nothing: 'There are no changes to publish.',
      forbidden: 'You aren\'t allowed to publish. Ask an administrator.',
      slugTaken: 'Two items would end up with the same URL. Change one of them and publish again.',
      invalidSlug: 'One of the new URLs isn\'t valid. Check it and publish again.',
      failed: 'We couldn\'t publish. Try again.',
      building: 'The site is still applying your previous changes. Wait for it to finish and publish again.'
    },
    build: {
      target_missing: 'How the site gets updated isn\'t set up yet. Contact support: retrying won\'t fix it.',
      hook_refused: 'The service that updates the site refused the request. Contact support: retrying won\'t fix it.',
      hook_unreachable: 'We couldn\'t start updating the site.',
      build_failed: 'Updating the site failed.',
      build_cancelled: 'Updating the site was cancelled before it finished.',
      unconfirmed: 'The site didn\'t confirm the update within 30 minutes.'
    },
    media: {
      altRequired: 'Images need alt text.',
      invalidFolder: 'We couldn\'t process the file. Upload it again; if it keeps failing, contact support.',
      invalidType: 'File type not allowed.',
      tooLarge: 'The file is larger than {max} MB.',
      invalidDimensions: 'We couldn\'t process the file. Upload it again; if it keeps failing, contact support.',
      invalidPreview: 'We couldn\'t process the file. Upload it again; if it keeps failing, contact support.',
      invalidFocalPoint: 'We couldn\'t save the focal point. Try again.',
      invalidPoster: 'The poster must be an uploaded image.',
      registerFailed: 'We couldn\'t save the file. Upload it again; if it keeps failing, contact support.',
      gone: 'The file no longer exists.',
      updateFailed: 'We couldn\'t save the changes. Try again.',
      replaceTrashed: 'Restore it to replace it.',
      replaceType: 'Choose a file of the same type ({type}).',
      replaceFailed: 'We couldn\'t replace the file. Try again; if it keeps failing, contact support.'
    },
    users: {
      forbidden: 'You aren\'t allowed to manage this user.',
      emailTaken: 'A user with that email already exists.',
      emailRateLimit: 'The hourly email limit was reached. Try again later.',
      inviteFailed: 'We couldn\'t send the invitation. Try again.',
      saveFailed: 'We couldn\'t save the changes. Try again.',
      alreadySignedIn: 'This user has already signed in: they can use "Forgot your password?".',
      deleteSignedIn: 'This user already signed in: deactivate them instead of deleting them.',
      deleteInviteFailed: 'We couldn\'t delete the invitation. Try again.',
      mfaResetFailed: 'We couldn\'t reset two-step verification. Try again.'
    },
    account: {
      nameFailed: 'We couldn\'t save your name. Try again.',
      invalidPhoto: 'The photo isn\'t valid.',
      photoFailed: 'We couldn\'t save the photo. Try again.',
      wrongPassword: 'The current password isn\'t correct.',
      weakPassword: 'The password is too weak: use at least {min} characters with letters and numbers.',
      samePassword: 'The new password must be different from the previous one.',
      passwordFailed: 'We couldn\'t save the password. Try again.',
      toursFailed: 'We couldn\'t restart the guides. Try again.'
    },
    auth: {
      rateLimit: 'Too many attempts. Wait a few minutes.',
      inactive: 'Your account is deactivated. Contact an administrator.',
      wrongCredentials: 'Wrong email or password.',
      linkRequired: 'This step only works from the link you got by email. Ask for a new one.',
      nameFailed: 'We saved your password, but not your name. You can change it later.'
    }
  },
  forms: {
    emailRequired: 'Enter the email',
    emailInvalid: 'Enter a valid email',
    passwordRequired: 'Enter your password',
    currentPasswordRequired: 'Enter your current password',
    newPasswordRequired: 'Enter a password',
    passwordLength: 'Use at least {min} characters',
    passwordLetter: 'Include at least one letter',
    passwordDigit: 'Include at least one number',
    confirmRequired: 'Repeat the password',
    confirmMismatch: 'The passwords don\'t match',
    nameRequired: 'Enter the name',
    nameLength: 'Use up to {max} characters',
    roleRequired: 'Choose a role',
    codeRequired: 'Enter the code',
    codeFormat: 'The code has 6 digits',
    deviceRequired: 'Choose a phone'
  },
  diff: {
    otherFile: 'Another file',
    images: { one: '{count} image', other: '{count} images' },
    deleted: 'Deleted content',
    openingHours: 'Opening hours'
  },
  relations: {
    trashedTag: 'In the trash',
    trashed: 'is in the trash',
    hiddenTag: 'Hidden',
    hidden: 'is hidden',
    unpublishingTag: 'Removed on publish',
    unpublishing: 'is removed from the site the next time changes are published',
    newTag: 'Ready to publish',
    new: 'isn\'t published yet: it goes live the next time changes are published',
    missing: '{name} {reason}: it won\'t appear on the site.',
    notice: '{name} {reason}.',
    deleted: 'A chosen item no longer exists: it won\'t appear on the site. Choose another one or remove it.',
    incomplete: '{name} isn\'t published until its fields are complete: it won\'t appear on the site.',
    notSelected: '{name} isn\'t selected for publishing: it won\'t appear on the site.',
    usedLive: '{name} uses it and stays on the site: once published, it\'ll be left without it.'
  },
  collection: {
    new: 'Create {name}',
    untitled: 'Untitled {name}',
    copy: '{title} (copy)',
    copySlug: 'copy'
  },
  section: {
    hide: 'Hide this section'
  },
  seo: {
    label: 'How it looks on Google and when shared',
    help: 'How this page looks on Google and when the link is shared.',
    title: 'Title for Google',
    titleHelp: 'Ideally up to 60 characters.',
    titleHelpFallback: 'Ideally up to 60 characters. If left empty, the title is used.',
    description: 'Description for Google',
    descriptionHelpFallback: 'If left empty, the summary is used.',
    image: 'Image when shared',
    imageHelp: 'Shown when the link is shared on WhatsApp or social media. Ideally 1200 × 630 px.'
  }
} satisfies CatalogType<typeof es>

export default core
