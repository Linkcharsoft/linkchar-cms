'use client'
import './ConflictDialog.sass'
import { Dialog } from 'primereact/dialog'
import { useFormatDate, useT } from '../../client/context'
import CustomButton from '../../primitives/CustomButton/CustomButton'

interface Props {
  visible: boolean
  updatedAt: string | null
  updatedBy: string | null
  // Labels of the sections (or fields) both people changed.
  parts: string[]
  onLoadCurrent: () => void
  // Loads the current version and opens the history, where the editor's attempt waits.
  onSeeMine?: () => void
}

// Nothing is overwritten: the editor's attempt was already stored as a 'conflict' version on the server.
const ConflictDialog = ({ visible, updatedAt, updatedBy, parts, onLoadCurrent, onSeeMine }: Props) => {
  const { t } = useT()
  const formatDate = useFormatDate()
  const details = {
    parts: parts.length > 0 ? t('editor.conflict.parts', { parts: parts.join(', ') }) : '',
    time: updatedAt ? t('editor.conflict.time', { time: formatDate(updatedAt, 'shortDateTime') }) : ''
  }

  return (
    <Dialog
      visible={visible}
      header={t('editor.conflict.header')}
      closable={false}
      modal
      className='ConflictDialog'
      onHide={onLoadCurrent}
      footer={(
        <>
          {onSeeMine && <CustomButton type='button' variant='secondary' onClick={onSeeMine}>{t('editor.conflict.seeMine')}</CustomButton>}
          <CustomButton type='button' onClick={onLoadCurrent}>{t('editor.conflict.loadCurrent')}</CustomButton>
        </>
      )}
    >
      <p className='ConflictDialog__Text'>
        {updatedBy
          ? t('editor.conflict.textNamed', { name: updatedBy, ...details })
          : t('editor.conflict.text', details)}
      </p>
      <p className='ConflictDialog__Text'>{t('editor.conflict.kept')}</p>
    </Dialog>
  )
}

export default ConflictDialog
