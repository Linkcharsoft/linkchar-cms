import { allPages, inChunks } from '../core/chunks'
import { withDefaults } from '../core/defaults'
import { getCollection, getEntry } from '../core/entries'
import { localMediaUrl, mediaItemFrom, mediaPublicUrl } from '../core/media'
import { pageSections, usedEntries } from '../core/pages'
import { documentReferences } from '../core/references'
import { alternates, absoluteUrl, entryUrls } from '../core/urls'
import { resolveSiteContent } from './resolve'
import type { LinkTargetType, SiteRefsType } from './resolve'
import type { SiteDocumentType } from './types'
import type { CmsConfigType, CollectionIdType, EntryIdType } from '../core/config'
import type { SchemaEntry } from '../core/define'
import type { MediaItemType, MediaUrlType } from '../core/media'
import type { CmsClientType } from '../server/context'
import type { MediaRowType } from '../server/media'
import type { MetadataRoute } from 'next'

export interface SiteSourceType {
  db: CmsClientType
  // True in Draft Mode with a panel session: drafts are read instead of what is published.
  draft: boolean
}

export interface SiteReadersOptionsType {
  config: CmsConfigType
  // Read on first use, so a site builds before the environment is complete.
  supabaseUrl: () => string
  // Where each read goes: the published copy, or the drafts while previewing.
  source: () => Promise<SiteSourceType>
  // Published content only, for what is built ahead (static params, sitemap).
  published: () => CmsClientType
  // media.delivery 'build': whether media:pull left this file in public/cms-media, so the site serves it instead of Storage.
  hasLocalMedia?: (path: string) => boolean
}

export type FixedEntryIdType = Exclude<EntryIdType, CollectionIdType>

interface LocaleOptionsType {
  locale?: string
}

export interface ListOptionsType extends LocaleOptionsType {
  limit?: number
  offset?: number
}

interface RowType {
  id: string
  type: string
  data: unknown
  slugs: unknown
  published_at?: string | null
}

const PUBLISHED = 'id, type, data, slugs, published_at'
const DRAFT = 'id, type, data, slugs'

const strings = (value: unknown): Record<string, string> =>
  (value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).filter((pair): pair is [string, string] => typeof pair[1] === 'string' && !!pair[1]))
    : {})

export const createSiteReaders = ({ config, supabaseUrl, source, published, hasLocalMedia }: SiteReadersOptionsType) => {
  const localeOf = (options: LocaleOptionsType = {}) => {
    const locale = options.locale ?? config.defaultLocale
    if (!config.locales.includes(locale)) throw new Error(`[@linkcharsoft/cms] "${locale}" is not one of the locales (${config.locales.join(', ')}).`)
    return locale
  }

  const entryOf = (id: string): SchemaEntry => {
    const entry = getEntry(config, id)
    if (!entry) throw new Error(`[@linkcharsoft/cms] "${id}" is not an entry of the schema.`)
    return entry
  }

  // A read that fails would build the page with defaults, a 404 or an empty list, and the build would still pass.
  const read = <T>(reader: string, what: string, { data, error }: { data: T, error: { message: string } | null }) => {
    if (error) throw new Error(`[@linkcharsoft/cms] ${reader} could not read ${what} from Supabase: ${error.message}`)
    return data
  }

  const rowsOf = async <T>(reader: string, what: string, ids: string[], query: (chunk: string[]) => PromiseLike<{ data: T[] | null, error: { message: string } | null }>) =>
    (ids.length === 0 ? [] : read(reader, what, await inChunks(ids, query)) ?? [])

  const mediaRows = (reader: string, db: CmsClientType, ids: string[]) =>
    rowsOf<MediaRowType>(reader, 'the media of the content', ids, chunk => db.from('media').select('*').in('id', chunk).is('deleted_at', null))

  // Posters are files of files: one more query for those the content doesn't point to itself.
  const withPosters = async (reader: string, db: CmsClientType, media: MediaRowType[]) => {
    const known = new Set(media.map(row => row.id))
    const posterIds = [...new Set(media.flatMap(row => (row.poster_id && !known.has(row.poster_id) ? [row.poster_id] : [])))]
    return posterIds.length === 0 ? media : [...media, ...await mediaRows(reader, db, posterIds)]
  }

  // Drafts always read Storage: the preview shows a file the moment it is uploaded, the pull only runs at build.
  const mediaUrlOf = (draft: boolean): MediaUrlType => {
    const storage = (path: string) => mediaPublicUrl(supabaseUrl(), path)
    return !draft && hasLocalMedia ? path => (hasLocalMedia(path) ? localMediaUrl(path) : storage(path)) : storage
  }

  // The files and link targets of every row, loaded in two queries.
  const loadRefs = async (reader: string, { db, draft }: SiteSourceType, rows: RowType[]): Promise<SiteRefsType> => {
    const found = rows.map(row => {
      const { fields } = entryOf(row.type)
      return documentReferences(config, fields, withDefaults(config, fields, row.data))
    })
    const mediaIds = [...new Set(found.flatMap(refs => refs.media))]
    const documentIds = [...new Set(found.flatMap(refs => refs.relations))]
    const [media, documents] = await Promise.all([
      mediaRows(reader, db, mediaIds).then(rows => withPosters(reader, db, rows)),
      rowsOf<{ id: string, type: string, slugs: unknown }>(reader, 'the linked documents', documentIds, chunk => (draft
        ? db.from('documents').select('id, type, slugs').in('id', chunk).is('deleted_at', null)
        : db.from('published_documents').select('id, type, slugs').in('id', chunk)))
    ])
    const urlOf = mediaUrlOf(draft)
    return {
      media: new Map<string, MediaItemType>(media.map(row => [row.id, mediaItemFrom(supabaseUrl(), row, null, urlOf)])),
      documents: new Map<string, LinkTargetType>(documents.map(row => [row.id, { type: row.type, slugs: strings(row.slugs) }]))
    }
  }

  const toDocument = <K extends EntryIdType>(entryId: K, row: RowType | null, locale: string, from: SiteSourceType, refs: SiteRefsType): SiteDocumentType<K> => {
    const entry = entryOf(entryId)
    const slugs = row ? strings(row.slugs) : {}
    const urls = entryUrls(config, entry, slugs)
    return {
      id: row?.id ?? null,
      entry: entryId,
      locale,
      slug: slugs[locale] ?? null,
      path: urls[locale] ?? null,
      urls,
      publishedAt: row?.published_at ?? null,
      draft: from.draft,
      content: resolveSiteContent(config, entry.fields, row?.data ?? {}, locale, refs) as SiteDocumentType<K>['content']
    }
  }

  const documentsOf = async <K extends EntryIdType>(reader: string, entryId: K, rows: RowType[], locale: string, from: SiteSourceType) => {
    const refs = await loadRefs(reader, from, rows)
    return rows.map(row => toDocument(entryId, row, locale, from, refs))
  }

  // A page or singleton in one locale; before its first publish it reads as the schema defaults.
  const getEntryContent = async <K extends FixedEntryIdType>(id: K, options?: LocaleOptionsType): Promise<SiteDocumentType<K>> => {
    const locale = localeOf(options)
    if (entryOf(id).kind === 'collection') throw new Error(`[@linkcharsoft/cms] "${id}" is a collection: use getDocumentBySlug or listDocuments.`)
    const from = await source()
    const reader = `getEntryContent("${id}")`
    const row = read(reader, 'the document', from.draft
      ? await from.db.from('documents').select(DRAFT).eq('type', id).eq('key', id).is('deleted_at', null).maybeSingle()
      : await from.db.from('published_documents').select(PUBLISHED).eq('type', id).eq('key', id).maybeSingle()) as RowType | null
    return toDocument(id, row, locale, from, await loadRefs(reader, from, row ? [row] : []))
  }

  const collectionOf = (id: string) => {
    const entry = getCollection(config, id)
    if (!entry) throw new Error(`[@linkcharsoft/cms] "${id}" is not a collection.`)
    return entry
  }

  const documentsQuery = ({ db, draft }: SiteSourceType, collection: string) => (draft
    ? db.from('documents').select(DRAFT).eq('type', collection).eq('visible', true).is('deleted_at', null)
    : db.from('published_documents').select(PUBLISHED).eq('type', collection))

  // A document of a collection by its slug in one locale; null when there is none.
  const getDocumentBySlug = async <K extends CollectionIdType>(collection: K, slug: string, options?: LocaleOptionsType): Promise<SiteDocumentType<K> | null> => {
    const locale = localeOf(options)
    collectionOf(collection)
    const from = await source()
    const reader = `getDocumentBySlug("${collection}", "${slug}")`
    const rows = (read(reader, 'the document', await documentsQuery(from, collection).contains('slugs', { [locale]: slug }).limit(1)) ?? []) as RowType[]
    return rows.length > 0 ? (await documentsOf(reader, collection, rows, locale, from))[0] : null
  }

  // Manual order for orderable collections, most recent first for the rest.
  const listDocuments = async <K extends CollectionIdType>(collection: K, { limit = 100, offset = 0, ...options }: ListOptionsType = {}): Promise<SiteDocumentType<K>[]> => {
    const locale = localeOf(options)
    const entry = collectionOf(collection)
    const from = await source()
    const ordered = () => {
      const query = documentsQuery(from, collection)
      return (entry.orderable
        ? query.order('sort_order', { ascending: true })
        : query.order(from.draft ? 'updated_at' : 'published_at', { ascending: false })).order('id')
    }
    const reader = `listDocuments("${collection}")`
    const rows = read(reader, 'the documents', await allPages((start, end) => ordered().range(offset + start, offset + end), limit))
    return documentsOf(reader, collection, (rows ?? []) as RowType[], locale, from)
  }

  // Picked documents (a relation field), in the order they were picked; missing ones are left out.
  const getDocuments = async <K extends CollectionIdType>(collection: K, ids: readonly string[], options?: LocaleOptionsType): Promise<SiteDocumentType<K>[]> => {
    const locale = localeOf(options)
    collectionOf(collection)
    if (ids.length === 0) return []
    const from = await source()
    const reader = `getDocuments("${collection}")`
    const rows = (read(reader, 'the documents', await inChunks([...ids], chunk => documentsQuery(from, collection).in('id', chunk))) ?? []) as RowType[]
    const documents = await documentsOf(reader, collection, rows, locale, from)
    return ids.flatMap(id => documents.filter(document => document.id === id))
  }

  // For generateStaticParams: the slug of every published document in one locale.
  const staticParams = async (collection: CollectionIdType, options?: LocaleOptionsType): Promise<{ slug: string }[]> => {
    const locale = localeOf(options)
    collectionOf(collection)
    const rows = read(`staticParams("${collection}")`, 'the published slugs', await allPages<{ slugs: unknown }>((from, to) => published().from('published_documents').select('slugs').eq('type', collection).order('id').range(from, to)))
    return (rows ?? []).flatMap(row => {
      const slug = strings(row.slugs)[locale]
      return slug ? [{ slug }] : []
    })
  }

  const sitemapOf = (entry: SchemaEntry) => (entry.kind === 'singleton' ? undefined : entry.sitemap)

  const usesOf = (entry: SchemaEntry) => (entry.kind === 'page' ? usedEntries(config, pageSections(entry.fields)).map(used => used.id) : [])

  const latest = (dates: (string | null | undefined)[]) =>
    dates.reduce<string | null>((last, date) => (date && (!last || Date.parse(date) > Date.parse(last)) ? date : last), null)

  // Every published URL in every locale with its alternates; a page's lastModified counts the entries it `uses`.
  const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
    if (!config.site.url) throw new Error('[@linkcharsoft/cms] sitemap() needs site.url: set `site: { url: "https://acme.com" }` in defineCmsConfig.')
    const listed = Object.entries(config.schema).filter(([, entry]) => entry.path && sitemapOf(entry) !== false).map(([id]) => id)
    if (listed.length === 0) return []
    const used = listed.flatMap(id => usesOf(entryOf(id)))
    const types = [...new Set([...listed, ...used])]
    const rows = read('sitemap()', 'the published URLs', await allPages<{ type: string, slugs: unknown, paths: unknown, published_at: string | null }>((from, to) =>
      published().from('published_documents').select('type, slugs, paths, published_at').in('type', types).order('id').range(from, to))) ?? []
    const lastOf = new Map(used.map(id => [id, latest(rows.filter(row => row.type === id).map(row => row.published_at))]))
    return rows.filter(row => listed.includes(row.type)).flatMap(row => {
      const entry = entryOf(row.type)
      const paths = strings(row.paths)
      const urls = Object.keys(paths).length > 0 ? paths : entryUrls(config, entry, strings(row.slugs))
      const { languages } = alternates(config, urls, config.defaultLocale)
      const options = sitemapOf(entry) || null
      const lastModified = latest([row.published_at, ...usesOf(entry).map(id => lastOf.get(id))]) ?? undefined
      return Object.values(urls).map(path => ({
        url: absoluteUrl(config, path),
        lastModified,
        ...(options ? { changeFrequency: options.changeFrequency, priority: options.priority } : {}),
        alternates: { languages }
      }))
    })
  }

  return { getEntryContent, getDocumentBySlug, listDocuments, getDocuments, staticParams, sitemap }
}

export type SiteReadersType = ReturnType<typeof createSiteReaders>
