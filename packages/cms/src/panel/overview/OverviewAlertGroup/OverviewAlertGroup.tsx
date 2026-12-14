'use client'
import './OverviewAlertGroup.sass'
import Link from 'next/link'
import { classNames } from 'primereact/utils'
import { useId, useState } from 'react'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import type { Route } from 'next'

export interface AlertRowType {
  key: string
  title: string
  problem: string
  href: string
  hint?: string
  // The consequence is the message: shown whole instead of cut at two lines.
  full?: boolean
}

interface Props {
  heading: string
  rows: AlertRowType[]
  showAll: string
  showLess: string
}

const VISIBLE = 3

const OverviewAlertGroup = ({ heading, rows, showAll, showLess }: Props) => {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const shown = expanded ? rows : rows.slice(0, VISIBLE)

  return (
    <section className='OverviewAlertGroup'>
      <h3 className='OverviewAlertGroup__Heading'>
        <i className='pi pi-exclamation-triangle' aria-hidden='true' />
        {heading}
      </h3>
      <ul id={listId} className='OverviewAlertGroup__List'>
        {shown.map(row => (
          <li key={row.key}>
            <Link href={row.href as Route} className='OverviewAlertGroup__Row' title={row.hint}>
              <span className='OverviewAlertGroup__Text'>
                <span className='OverviewAlertGroup__Title'>{row.title}</span>{' '}
                <span className={classNames('OverviewAlertGroup__Problem', { 'OverviewAlertGroup__Problem--Full': row.full })}>{row.problem}</span>
              </span>
              <i className='pi pi-angle-right OverviewAlertGroup__Chevron' aria-hidden='true' />
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > VISIBLE && (
        <CustomButton type='button' variant='ghost' size='sm' className='OverviewAlertGroup__Toggle' aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(!expanded)}>
          {expanded ? showLess : showAll}
        </CustomButton>
      )}
    </section>
  )
}

export default OverviewAlertGroup
