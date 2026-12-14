'use client'
import './ConfirmAction.sass'
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog'
import { useT } from '../../client/context'
import { FOCUS_VISIBLE_RING_INSET } from '../../theme/pt/shared'
import CustomButton from '../CustomButton/CustomButton'
import DialogFooter from '../DialogFooter/DialogFooter'
import type { ReactNode } from 'react'

export interface ConfirmActionOptionsType {
  header: string
  message: ReactNode
  acceptLabel: string
  tone?: 'primary' | 'danger'
  // Instead of "Cancelar"; primary when going back is the way out (sign in again before leaving).
  rejectLabel?: string
  rejectVariant?: 'primary' | 'secondary'
  // A message that grows with the data can scroll on a phone: its region takes the focus for the keyboard.
  scrollable?: boolean
  accept: () => void | Promise<void>
  reject?: () => void
}

// Needs the single <ConfirmAction /> mounted by CmsProviders.
export const useConfirm = () => {
  const { t } = useT()

  return ({ header, message, acceptLabel, tone = 'primary', rejectLabel, rejectVariant = 'secondary', scrollable = false, accept, reject }: ConfirmActionOptionsType) => confirmDialog({
    header,
    message,
    pt: scrollable ? { content: { tabIndex: 0, className: FOCUS_VISIBLE_RING_INSET } } : undefined,
    accept,
    reject,
    footer: options => (
      <DialogFooter>
        <CustomButton type='button' variant={rejectVariant} onClick={options.reject}>
          {rejectLabel ?? t('ui.cancel')}
        </CustomButton>
        <CustomButton type='button' variant={tone} onClick={options.accept}>
          {acceptLabel}
        </CustomButton>
      </DialogFooter>
    )
  })
}

const ConfirmAction = () => <ConfirmDialog className='ConfirmAction' draggable={false} />

export default ConfirmAction
