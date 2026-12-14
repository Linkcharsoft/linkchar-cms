'use client'
import './DashboardToolbar.sass'
import { Sidebar } from 'primereact/sidebar'
import { useState } from 'react'
import { useT } from '../../client/context'
import CustomButton from '../CustomButton/CustomButton'
import type { ReactNode } from 'react'

interface Props {
  children?: ReactNode
  // Below 640 px these fold into a sheet behind a "Filtros" button; the children stay in sight.
  filters?: ReactNode
  // Filters away from their default value, counted on the button.
  activeFilters?: number
  onClearFilters?: () => void
  actions?: ReactNode
  className?: string
  'data-tour'?: string
}

const DashboardToolbar = ({ children, filters, activeFilters = 0, onClearFilters, actions, className, ...props }: Props) => {
  const { t } = useT()
  const [open, setOpen] = useState(false)

  return (
    <div className={['DashboardToolbar', className].filter(Boolean).join(' ')} data-tour={props['data-tour']}>
      {(children || filters) && (
        <div className='DashboardToolbar__Filters'>
          {children}
          {/* Mounted in one place at a time, so their input ids never repeat. */}
          {filters && !open && <div className='DashboardToolbar__Folding'>{filters}</div>}
          {filters && (
            <CustomButton type='button' variant='secondary' className='DashboardToolbar__FiltersButton' aria-haspopup='dialog' onClick={() => setOpen(true)}>
              <i className='pi pi-sliders-h' aria-hidden='true' />
              {activeFilters > 0 ? t('ui.filtersCount', { count: activeFilters }) : t('ui.filters')}
            </CustomButton>
          )}
        </div>
      )}
      {actions && <div className='DashboardToolbar__Actions'>{actions}</div>}
      {filters && (
        <Sidebar visible={open} position='bottom' onHide={() => setOpen(false)} header={t('ui.filters')} aria-label={t('ui.filters')} className='DashboardToolbar__Sheet'>
          <div className='DashboardToolbar__SheetFilters'>{filters}</div>
          <div className='DashboardToolbar__SheetActions'>
            <CustomButton type='button' onClick={() => setOpen(false)}>{t('ui.showResults')}</CustomButton>
            {onClearFilters && (
              <CustomButton type='button' variant='secondary' disabled={activeFilters === 0} onClick={onClearFilters}>{t('ui.clearFilters')}</CustomButton>
            )}
          </div>
        </Sidebar>
      )}
    </div>
  )
}

export default DashboardToolbar
