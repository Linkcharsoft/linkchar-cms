import type { DocumentDisplayStatusType } from '../../core/status'

export const DOCUMENT_SEVERITIES: Record<DocumentDisplayStatusType, 'secondary' | 'info' | 'success' | 'warning' | 'danger'> = {
  hidden: 'secondary',
  new: 'info',
  incomplete: 'warning',
  published: 'success',
  changed: 'info',
  changedIncomplete: 'warning',
  unpublishing: 'danger'
}

// The status filter is also the legend, read by color: on the site first, then pending, then on the way out.
export const DOCUMENT_STATUS_LIST: DocumentDisplayStatusType[] = ['published', 'new', 'changed', 'incomplete', 'changedIncomplete', 'unpublishing', 'hidden']
