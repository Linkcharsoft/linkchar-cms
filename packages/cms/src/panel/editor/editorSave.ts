'use client'
import { createContext, useContext } from 'react'

export interface EditorSaveType {
  flush: () => Promise<boolean>
  // False when the save failed or left a field unsaved; that field is opened.
  settle: () => Promise<boolean>
}

export const EditorSaveContext = createContext<EditorSaveType | null>(null)

export const useEditorSave = () => useContext(EditorSaveContext)
