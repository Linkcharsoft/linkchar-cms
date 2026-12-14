'use client'
import { Tag } from 'primereact/tag'
import { useId } from 'react'
import { useT } from '../../client/context'
import { DOCUMENT_SEVERITIES } from '../documentStatus'
import type { DocumentDisplayStatusType } from '../../../core/status'

// The chip says the status; its help says what it means for the site.
const DocumentStatusTag = ({ status }: { status: DocumentDisplayStatusType }) => {
  const { t } = useT()
  const helpId = useId()
  const help = t(`documentStatusHelp.${status}`)

  return (
    <>
      <Tag value={t(`documentStatus.${status}`)} severity={DOCUMENT_SEVERITIES[status]} title={help} aria-describedby={helpId} />
      <span id={helpId} hidden>{help}</span>
    </>
  )
}

export default DocumentStatusTag
