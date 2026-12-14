export type DocumentStatusType = 'hidden' | 'new' | 'published' | 'changed' | 'unpublishing'

// What the panel shows: missing content keeps a new document off the site, and a published one as it was.
export type DocumentDisplayStatusType = DocumentStatusType | 'incomplete' | 'changedIncomplete'

export const DISPLAY_STATUSES: readonly DocumentDisplayStatusType[] = ['hidden', 'new', 'incomplete', 'published', 'changed', 'changedIncomplete', 'unpublishing']

export const displayStatus = (status: DocumentStatusType, incomplete: boolean): DocumentDisplayStatusType =>
  !incomplete ? status : status === 'new' ? 'incomplete' : status === 'changed' ? 'changedIncomplete' : status

export const isDisplayStatus = (value: unknown): value is DocumentDisplayStatusType =>
  typeof value === 'string' && (DISPLAY_STATUSES as readonly string[]).includes(value)
