'use client'
import { createContext, useContext } from 'react'
import { hasRole } from '../../core/roles'
import type { RoleType } from '../../core/roles'
import type { ReactNode } from 'react'

export interface ViewerType {
  role: RoleType
  canPublish: boolean
  // The account signed in when the panel loaded: the editor saves with that one only.
  id?: string
  email?: string
}

export const ViewerContext = createContext<ViewerType>({ role: 'editor', canPublish: false })

export const ViewerProvider = ({ viewer, children }: { viewer: ViewerType, children: ReactNode }) => (
  <ViewerContext value={viewer}>{children}</ViewerContext>
)

// Build logs, simulated builds and video traffic are for the technical roles, whatever the publish flag says.
export const useViewer = () => {
  const viewer = useContext(ViewerContext)
  return { ...viewer, technical: hasRole(viewer.role, 'admin') }
}
