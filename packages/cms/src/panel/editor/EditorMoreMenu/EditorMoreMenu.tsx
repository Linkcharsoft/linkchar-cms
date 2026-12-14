'use client'
import './EditorMoreMenu.sass'
import { Menu } from 'primereact/menu'
import { createContext, useContext, useRef } from 'react'
import { useT } from '../../client/context'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import type { MenuItem } from 'primereact/menuitem'

// The editor's own items (preview, history); the document's actions add theirs and render the menu.
export const EditorMenuContext = createContext<MenuItem[] | null>(null)

export const useEditorMenu = () => useContext(EditorMenuContext)

interface Props {
  items: MenuItem[]
}

// Below 640 px the editor's secondary actions fold into this one menu.
const EditorMoreMenu = ({ items }: Props) => {
  const { t } = useT()
  const menuRef = useRef<Menu>(null)

  if (items.length === 0) return null

  return (
    <span className='EditorMoreMenu'>
      <CustomButton
        type='button'
        variant='secondary'
        size='sm'
        iconOnly
        icon='pi pi-ellipsis-h'
        aria-label={t('editor.moreActions')}
        aria-haspopup='menu'
        data-tour='editor-more'
        onClick={event => menuRef.current?.toggle(event)}
      />
      <Menu popup ref={menuRef} model={items} />
    </span>
  )
}

export default EditorMoreMenu
