import { isStructural } from './fields'
import { isRecord } from './kinds/shared'
import { fieldLocalize } from './locales'
import { validateContent } from './validation'
import { dataFields } from './walk'
import type { CmsConfigType } from './config'
import type { FieldsRecord } from './fields'
import type { ContentErrorsType } from './validation'

type DataRecord = Record<string, unknown>
type DropsType = Map<unknown[], Set<number>>

const restore = (target: DataRecord, source: DataRecord | undefined, key: string) => {
  if (source && Object.hasOwn(source, key)) target[key] = structuredClone(source[key])
  else delete target[key]
}

// List items are matched by _key, never by index: the editor may have added, removed or moved others.
const revertAt = (config: CmsConfigType, fields: FieldsRecord, target: DataRecord, source: DataRecord | undefined, parts: string[], drops: DropsType) => {
  const [key, ...rest] = parts
  const field = dataFields(fields).find(([name]) => name === key)?.[1]
  if (!field || rest.length === 0) return restore(target, source, key)

  if (!isStructural(field)) {
    const value = target[key]
    const locale = rest[0]
    if (fieldLocalize(config, field) !== false && config.locales.includes(locale) && isRecord(value)) {
      return restore(value, isRecord(source?.[key]) ? source[key] as DataRecord : undefined, locale)
    }
    return restore(target, source, key)
  }

  if (field.kind === 'group') {
    if (!isRecord(target[key])) return restore(target, source, key)
    return revertAt(config, field.fields, target[key] as DataRecord, isRecord(source?.[key]) ? source[key] as DataRecord : undefined, rest, drops)
  }

  const items = target[key]
  if (!Array.isArray(items)) return restore(target, source, key)
  const index = Number(rest[0])
  const item: unknown = items[index]
  const before = Array.isArray(source?.[key]) ? source[key] as unknown[] : []
  const old = isRecord(item) && typeof item._key === 'string' ? before.find(entry => isRecord(entry) && entry._key === item._key) as DataRecord | undefined : undefined
  const itemFields = !isRecord(item) ? undefined : field.kind === 'list' ? field.fields : field.blocks[String(item._type)]?.fields

  if (rest.length > 1 && isRecord(item) && itemFields) return revertAt(config, itemFields, item, old, rest.slice(1), drops)
  if (old) {
    items[index] = structuredClone(old)
    return
  }
  drops.set(items, (drops.get(items) ?? new Set()).add(index))
}

const dropItems = (drops: DropsType) => {
  for (const [items, indexes] of drops) {
    const kept = items.filter((_, index) => !indexes.has(index))
    items.splice(0, items.length, ...kept)
  }
}

// Puts back what was stored at each path: one language of a field, a field of a list item, or a new item that can't be kept.
export const revertPaths = (config: CmsConfigType, fields: FieldsRecord, data: DataRecord, previous: DataRecord, paths: string[]): DataRecord => {
  const next = structuredClone(data)
  const drops: DropsType = new Map()
  for (const path of paths) revertAt(config, fields, next, previous, path.split('.'), drops)
  dropItems(drops)
  return next
}

const ROUNDS = 4

// A draft keeps every valid change: invalid paths take their stored value, and their errors say what was left unsaved.
// A path that fails again with its stored value depends on another one: then nothing is saved.
export const validateDraft = async (config: CmsConfigType, fields: FieldsRecord, data: DataRecord, previous: DataRecord) => {
  let candidate = data
  let unsaved: ContentErrorsType = {}
  for (let round = 0; round < ROUNDS; round++) {
    const { value, errors } = await validateContent(config, fields, candidate, { mode: 'draft' })
    if (value) return { value, unsaved: Object.keys(unsaved).length > 0 ? unsaved : null }
    const fresh = Object.keys(errors).filter(path => !Object.hasOwn(unsaved, path))
    unsaved = { ...errors, ...unsaved }
    if (fresh.length === 0) break
    candidate = revertPaths(config, fields, candidate, previous, fresh)
  }
  return { value: null, unsaved }
}
