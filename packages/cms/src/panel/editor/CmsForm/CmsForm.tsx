'use client'
import './CmsForm.sass'
import { FormikProvider, getIn, setIn, useFormik } from 'formik'
import { usePathname, useRouter } from 'next/navigation'
import { Dropdown } from 'primereact/dropdown'
import { classNames } from 'primereact/utils'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { documentTitle, getEntry } from '../../../core/entries'
import { formatList, languageInSentence, languageName } from '../../../core/i18n/translator'
import { changedKeys, pickKeys, rebase, sameContent } from '../../../core/merge'
import { countByLocale, loadedMediaChecks, missingContent } from '../../../core/missing'
import { pageSections } from '../../../core/pages'
import { visibleFields } from '../../../core/permissions'
import { displayStatus } from '../../../core/status'
import { entryPath, slugsOf } from '../../../core/urls'
import { validateContent } from '../../../core/validation'
import { fieldLabel } from '../../../core/walk'
import { useCms, usePaths, useT, useTextContext } from '../../client/context'
import { NETWORK_ERROR, orFailure } from '../../client/orFailure'
import { announceSaved } from '../../client/savedEvent'
import { useViewer } from '../../client/viewer'
import { EntryContext } from '../../fields/entryContext'
import { fieldId } from '../../fields/fieldUtils'
import { errorPaths, FormFocusContext } from '../../fields/formFocusContext'
import { MediaRegistryContext, ReferencesContext } from '../../fields/referencesContext'
import { RemountContext } from '../../fields/remountContext'
import VersionHistory from '../../history/VersionHistory/VersionHistory'
import DocumentStatusTag from '../../lists/DocumentStatusTag/DocumentStatusTag'
import { useConfirm } from '../../primitives/ConfirmAction/ConfirmAction'
import CustomButton from '../../primitives/CustomButton/CustomButton'
import DashboardPageHeader from '../../primitives/DashboardPageHeader/DashboardPageHeader'
import Notice from '../../primitives/Notice/Notice'
import { useNotify } from '../../providers/notify'
import { navItems } from '../../shell/navigation'
import AutosaveStatus from '../AutosaveStatus/AutosaveStatus'
import CmsFields from '../CmsFields/CmsFields'
import ConflictDialog from '../ConflictDialog/ConflictDialog'
import EditorMoreMenu, { EditorMenuContext } from '../EditorMoreMenu/EditorMoreMenu'
import { EditorSaveContext } from '../editorSave'
import PageFields from '../PageFields/PageFields'
import PreviewPane from '../PreviewPane/PreviewPane'
import PreviewResizer, { PREVIEW_SHARE } from '../PreviewResizer/PreviewResizer'
import SessionDialog from '../SessionDialog/SessionDialog'
import useAutosave from '../useAutosave'
import type { MissingContentType } from '../../../core/missing'
import type { DocumentStatusType } from '../../../core/status'
import type { ContentErrorsType } from '../../../core/validation'
import type { ReplaceDraftResultType } from '../../../server/versions'
import type { RevealType } from '../../fields/formFocusContext'
import type { MediaRegistryType, ResolvedReferencesType } from '../../fields/referencesContext'
import type { VersionHistoryHandleType } from '../../history/VersionHistory/VersionHistory'
import type { AutosaveOutcomeType } from '../useAutosave'
import type { FormikErrors, FormikTouched } from 'formik'
import type { Route } from 'next'
import type { MenuItem } from 'primereact/menuitem'
import type { ReactNode } from 'react'

type DataRecord = Record<string, unknown>

interface Props {
  entryId: string
  documentId: string | null
  initialData: DataRecord
  initialRevision: number | null
  // Pages only: published content, to mark which sections changed.
  publishedData?: DataRecord | null
  isSuperadmin: boolean
  title: string
  // Publication status when the page loaded; null while the content was never saved.
  status?: DocumentStatusType | null
  // Whether missing content kept it out of the publication when the page loaded; the editor re-checks after each save.
  incomplete?: boolean
  // What blocked publishing on load, so the notice and the counts don't push the form down later.
  initialMissing?: MissingContentType[]
  toolbar?: ReactNode
  references?: ResolvedReferencesType
  // Language being edited, from `?locale=`; the default one otherwise.
  initialLocale?: string
}

const MAX_MISSING_LISTED = 4

const EMPTY_REFERENCES: ResolvedReferencesType = { relations: {}, media: {} }

const toNested = <V,>(errors: ContentErrorsType, value: (message: string) => V) =>
  Object.entries(errors).reduce<DataRecord>((acc, [path, message]) => setIn(acc, path, value(message)), {})

// The schema is resolved here: it holds functions and RegExps, which can't cross the server → client boundary.
const CmsForm = ({
  entryId, documentId, initialData, initialRevision, publishedData = null, isSuperadmin, title, status = null, incomplete = false, initialMissing, toolbar,
  references = EMPTY_REFERENCES, initialLocale
}: Props) => {
  const { t } = useT()
  const { config, actions } = useCms()
  const viewer = useViewer()
  const { canPublish } = viewer
  const paths = usePaths()
  const textCtx = useTextContext()
  const router = useRouter()
  const pathname = usePathname()
  const notify = useNotify()
  const confirm = useConfirm()
  const entry = getEntry(config, entryId)
  const fields = visibleFields(entry?.fields ?? {}, isSuperadmin)
  const document = useRef({ id: documentId, revision: initialRevision })
  // Last state confirmed by the server, per top-level key: saves send only what changed since then.
  const base = useRef(initialData)
  const [locale, setLocale] = useState(initialLocale && config.locales.includes(initialLocale) ? initialLocale : config.defaultLocale)
  const [conflict, setConflict] = useState<{ data: DataRecord, updatedAt: string, updatedBy: string | null, keys: string[] } | null>(null)
  const [trashed, setTrashed] = useState(false)
  // The session ended or belongs to another account: nothing saves until the editor signs in again.
  const [signedOut, setSignedOut] = useState<{ other: string | null } | null>(null)
  const [sessionDialog, setSessionDialog] = useState(false)
  const signedOutRef = useRef(false)
  const askedToSignIn = useRef(false)
  const lastField = useRef<string | null>(null)
  const focusAfterDialog = useRef(false)
  const [remounts, setRemounts] = useState<Record<string, number>>({})
  const [missing, setMissing] = useState<MissingContentType[] | null>(initialMissing ?? null)
  const [anchor, setAnchor] = useState<string | null>(entry?.anchor ?? null)
  const [edited, setEdited] = useState(false)
  const [replacements, setReplacements] = useState(0)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewShare, setPreviewShare] = useState(PREVIEW_SHARE.initial)
  const [resizing, setResizing] = useState(false)
  const [reveal, setReveal] = useState<RevealType | null>(null)
  const [media, setMedia] = useState(references.media)
  const registry = useMemo<MediaRegistryType>(() => ({
    media,
    remember: (...items) => setMedia(current => ({ ...current, ...Object.fromEntries(items.map(item => [item.id, item])) }))
  }), [media])
  // What a save left unsaved (a taken URL): shown on its field until the editor changes that value.
  const serverErrors = useRef<{ path: string, message: string, value: unknown }[]>([])
  const label = (path: string) => fieldLabel(fields, path, textCtx)

  const formik = useFormik<DataRecord>({
    initialValues: initialData,
    validate: async values => {
      const { errors } = await validateContent(config, fields, values, { mode: 'draft' })
      const standing = serverErrors.current.filter(error => sameContent(getIn(values, error.path), error.value))
      return toNested({ ...Object.fromEntries(standing.map(error => [error.path, error.message])), ...errors }, message => message)
    },
    validateOnChange: false,
    validateOnBlur: true,
    onSubmit: () => undefined
  })

  const bar = useRef<HTMLDivElement>(null)
  const history = useRef<VersionHistoryHandleType>(null)
  // The outline and the preview pane stick under the bar, whose height follows the title and the actions.
  useEffect(() => {
    const element = bar.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => element.parentElement?.style.setProperty('--cms-editor-bar-height', `${element.offsetHeight}px`))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const latestValues = useRef(formik.values)
  useEffect(() => {
    latestValues.current = formik.values
  })

  // Values that arrive from outside remount their inputs: rich text isn't controlled.
  const remount = (keys: string[]) => {
    if (keys.length > 0) setRemounts(current => ({ ...current, ...Object.fromEntries(keys.map(key => [key, (current[key] ?? 0) + 1])) }))
  }

  const adopt = (values: DataRecord, keys: string[]) => {
    for (const key of keys) void formik.setFieldValue(key, values[key], false)
    remount(keys)
  }

  // What the last save left out, by path: an invalid field keeps its stored value until it's fixed.
  const unsaved = useRef<ContentErrorsType>({})

  const save = async (values: DataRecord): Promise<AutosaveOutcomeType> => {
    if (trashed) return 'trashed'
    if (signedOutRef.current) return 'signedOut'
    // Plain JSON only: ProseMirror attrs aren't plain objects and would reach the server action as empty references.
    const data = JSON.parse(JSON.stringify(values)) as DataRecord
    const keys = changedKeys(data, base.current)
    if (keys.length === 0) {
      unsaved.current = {}
      return 'saved'
    }

    const isNew = !document.current.id
    const result = await actions.saveDocument({
      entryId,
      id: document.current.id,
      patch: pickKeys(data, keys),
      userId: viewer.id,
      base: isNew ? base.current : pickKeys(base.current, keys)
    })

    switch (result.status) {
      case 'saved': {
        document.current = { id: result.id, revision: result.revision }
        // The history and publishing need the new document's id and status, which come from the server.
        if (isNew) router.refresh()
        const rebased = rebase(latestValues.current, base.current, result.data, keys)
        base.current = rebased.base
        // A slug the server replaced is taken unless the editor typed over it meanwhile.
        const adjusted = (result.adjusted ?? []).filter(key => sameContent(latestValues.current[key], data[key]))
        const adopted = [...rebased.adopted, ...adjusted]
        if (adopted.length > 0) adopt({ ...rebased.values, ...pickKeys(result.data, adjusted) }, adopted)
        unsaved.current = result.errors ?? {}
        showServerErrors({ ...result.warnings, ...result.errors }, data)
        setEdited(true)
        announceSaved()
        if (!result.errors) return 'saved'
        // A taken URL is the only gap that reads as saved; an invalid field still needs the editor.
        const slugField = entry?.kind === 'collection' ? entry.slugField : undefined
        return Object.keys(result.errors).every(path => path === slugField || path.startsWith(`${slugField}.`)) ? 'partial' : 'invalid'
      }
      case 'invalid':
        unsaved.current = result.errors
        formik.setErrors(toNested(result.errors, message => message) as FormikErrors<DataRecord>)
        formik.setTouched(toNested(result.errors, () => true) as FormikTouched<DataRecord>, false)
        return 'invalid'
      case 'conflict':
        document.current = { id: result.id, revision: result.revision }
        setConflict({ data: result.data, updatedAt: result.updatedAt, updatedBy: result.updatedBy, keys: result.keys })
        return 'conflict'
      case 'session':
        signedOutRef.current = true
        setSignedOut({ other: result.other })
        if (!askedToSignIn.current) {
          askedToSignIn.current = true
          openSessionDialog()
        }
        return 'signedOut'
      default:
        if (result.error !== 'errors.documents.gone') return 'error'
        setTrashed(true)
        notify({
          severity: 'error',
          sticky: true,
          summary: t('editor.trashedWhileEditing.title'),
          detail: t('editor.trashedWhileEditing.detail', { trash: navItems(config).trash.label })
        })
        return 'trashed'
    }
  }

  const showServerErrors = (errors: ContentErrorsType, sent: DataRecord) => {
    if (serverErrors.current.length === 0 && Object.keys(errors).length === 0) return
    serverErrors.current = Object.entries(errors).map(([path, message]) => ({ path, message, value: getIn(sent, path) }))
    for (const { path } of serverErrors.current) void formik.setFieldTouched(path, true, false)
    void formik.validateForm()
  }

  const autosave = useAutosave({ values: formik.values, save, enabled: !conflict && !trashed && !signedOut })

  useEffect(() => {
    let cancelled = false
    missingContent(config, fields, formik.values, loadedMediaChecks(media)).then(found => {
      if (!cancelled) setMissing(found)
    })
    return () => {
      cancelled = true
    }
  // Re-checked after each save or replaced version, not on every keystroke, and when a file or its alt text changes.
  }, [autosave.savedAt, media, replacements])

  const leaving = useRef({ title, notify })
  useEffect(() => {
    leaving.current = { title: entry?.kind === 'collection' ? documentTitle(entry, formik.values, textCtx) : title, notify }
  })

  // Leaving the editor drops what the server couldn't take: the next screen says so.
  const warnUnsaved = () => {
    const paths = Object.keys(unsaved.current)
    if (paths.length === 0) return
    const labels = [...new Set(paths.map(path => fieldLabel(fields, path, textCtx)))]
    const reason = unsaved.current[paths[0]]
    leaving.current.notify({
      severity: 'error',
      sticky: true,
      summary: t('editor.unsavedOnLeave.title', { count: labels.length, fields: formatList(textCtx.locale, labels), title: leaving.current.title }),
      detail: t('editor.unsavedOnLeave.detail', { count: labels.length, reason: /[.!?]$/.test(reason) ? reason : `${reason}.` })
    })
  }

  useEffect(() => () => void autosave.flush().then(warnUnsaved), [])

  const replaceValues = (values: DataRecord) => {
    const keys = changedKeys(latestValues.current, values)
    base.current = values
    formik.resetForm({ values })
    autosave.markSaved(values)
    remount(keys)
    setReplacements(count => count + 1)
  }

  const loadCurrent = () => {
    if (!conflict) return
    replaceValues(conflict.data)
    setConflict(null)
  }

  const prepareReplace = async () => ((await autosave.flush()) && !conflict ? document.current.revision : null)

  const replace = async (run: (revision: number) => Promise<ReplaceDraftResultType>, success: string) => {
    const revision = await prepareReplace()
    if (revision === null) {
      notify({ severity: 'warn', summary: t('editor.resolveFirst') })
      return false
    }

    const result = await orFailure(run(revision), { status: 'error' as const, error: NETWORK_ERROR })
    if (result.status === 'replaced') {
      document.current = { id: document.current.id, revision: result.revision }
      replaceValues(result.data)
      setEdited(false)
      router.refresh()
      notify({ severity: 'success', summary: success })
      return true
    }
    if (result.status === 'conflict') {
      notify({ severity: 'warn', summary: t('editor.someoneSaved'), detail: t('editor.reloadAndRetry'), life: 6000 })
    } else {
      notify({ severity: 'error', summary: t('editor.couldNotFinish'), detail: textCtx.translator.translate(result.error) })
    }
    return false
  }

  const discardSection = (key: string, sectionLabel: string) => confirm({
    header: t('editor.discardSection.header', { label: sectionLabel }),
    message: t('editor.discardSection.message', { label: sectionLabel }),
    acceptLabel: t('editor.discardSection.accept'),
    tone: 'danger',
    accept: () => {
      void replace(
        revision => actions.discardChanges(entryId, document.current.id ?? '', revision, key),
        t('editor.discardSection.done', { label: sectionLabel })
      )
    }
  })

  const onAnchorChange = useCallback((next: string | null) => setAnchor(next), [])

  const settle = async () => {
    const saved = await autosave.flush()
    const [field] = Object.keys(unsaved.current)
    if (!field) return saved
    const own = field.split('.').at(-1) ?? ''
    if (config.locales.includes(own)) showField(field.slice(0, -own.length - 1), own)
    else showField(field, null)
    return false
  }

  const reviewAndPublish = async () => {
    const publishPath = paths.publishItem(document.current.id ?? undefined) as Route
    if (signedOutRef.current && autosave.isDirty) return askLeave(() => router.push(publishPath))
    if (await settle()) router.push(publishPath)
  }

  // The dialog may open with the focus on a link (the leave question); back in, it goes to the last field.
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      const field = event.target instanceof HTMLElement ? event.target : null
      if (field?.id && field.closest('.CmsForm') && !field.closest('.p-dialog')) lastField.current = field.id
    }
    window.document.addEventListener('focusin', remember)
    return () => window.document.removeEventListener('focusin', remember)
  }, [])

  const openSessionDialog = () => setSessionDialog(true)

  const closeSessionDialog = () => {
    focusAfterDialog.current = true
    setSessionDialog(false)
  }

  // Once the dialog is gone (it traps the focus); by id, since a sign-in refresh may re-render the field.
  useEffect(() => {
    if (sessionDialog || !focusAfterDialog.current) return
    focusAfterDialog.current = false
    if (lastField.current) window.document.getElementById(lastField.current)?.focus({ preventScroll: true })
  }, [sessionDialog])

  // Back in, the pending changes save at once; the toast says so, since a phone may not show the status.
  const signedIn = async () => {
    signedOutRef.current = false
    setSignedOut(null)
    closeSessionDialog()
    if (!autosave.isDirty) return autosave.markSaved(latestValues.current)
    if (await autosave.flush()) notify({ severity: 'success', summary: t('editor.session.saved') })
  }

  const askLeave = (leave: () => void) => confirm({
    header: t('editor.session.leaveHeader'),
    message: t('editor.session.leaveMessage'),
    acceptLabel: t('editor.session.leave'),
    tone: 'danger',
    rejectLabel: t('editor.autosave.signIn'),
    rejectVariant: 'primary',
    accept: leave,
    reject: openSessionDialog
  })

  // Leaving within the panel would drop what didn't save: links ask first, like the browser does on reload.
  useEffect(() => {
    if (!signedOut || !autosave.isDirty) return
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.target === '_blank' || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || link.closest('.p-dialog')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
      event.preventDefault()
      event.stopPropagation()
      askLeave(() => router.push(`${url.pathname}${url.search}${url.hash}` as Route))
    }
    window.document.addEventListener('click', onClick, true)
    return () => window.document.removeEventListener('click', onClick, true)
  }, [signedOut, autosave.isDirty])

  // Signed in again from another tab with the same account: no need to type the password here.
  useEffect(() => {
    if (!sessionDialog) return
    const onVisible = async () => {
      if (window.document.visibilityState !== 'visible') return
      const current = await actions.getSessionUser().catch(() => null)
      if (current && current.id === viewer.id) void signedIn()
    }
    window.document.addEventListener('visibilitychange', onVisible)
    return () => window.document.removeEventListener('visibilitychange', onVisible)
  }, [sessionDialog])

  // The language lives in the URL, so a reload or a shared link opens the same one.
  const switchLocale = (next: string) => {
    setLocale(next)
    const query = new URLSearchParams(window.location.search)
    if (next === config.defaultLocale) query.delete('locale')
    else query.set('locale', next)
    const search = query.toString()
    window.history.replaceState(null, '', `${pathname}${search ? `?${search}` : ''}${window.location.hash}`)
  }

  // Opens whatever hides the field (language, tab, panel, group, page section) and then focuses it.
  // A missing alt text is completed from the field's notice, not by picking another file.
  const showField = (field: string, own: string | null, kind?: MissingContentType['kind']) => {
    if (own && own !== locale) switchLocale(own)
    setReveal({ path: field, nonce: Date.now() })
    window.setTimeout(() => {
      // Inputs are named after the field, never the locale: "hero.title.en" lives in #cms-hero-title.
      const id = fieldId(field)
      const element = window.document.getElementById(id) ?? window.document.querySelector<HTMLElement>(`[id^="${id}"]`)
      const target = kind === 'alt' ? element?.closest('.InputContainer, .GalleryInput')?.querySelector<HTMLElement>('[data-complete-alt]') ?? element : element
      target?.scrollIntoView({ block: 'center' })
      target?.focus({ preventScroll: true })
    }, 350)
  }

  // A link to one field ("#hero.title", from Publish) opens it; a page section alone is PageFields' job.
  useEffect(() => {
    const target = decodeURIComponent(window.location.hash.slice(1))
    const isSection = entry?.kind === 'page' && pageSections(fields).some(section => section.key === target)
    if (target && !isSection) showField(target, null)
  // Only on load.
  }, [])

  if (!entry) return null

  const multilingual = config.locales.length > 1
  const missingLabel = (item: MissingContentType) => {
    const name = item.kind === 'alt' ? t('validation.altOf', { field: label(item.field) }) : item.kind === 'poster' ? t('validation.posterOf', { field: label(item.field) }) : label(item.field)
    return multilingual && item.locale && item.locale !== locale ? `${name} (${languageInSentence(item.locale, config.panelLocale)})` : name
  }
  const known = missing ?? []
  const isIncomplete = missing ? missing.length > 0 : incomplete
  const counts = countByLocale(config, known)
  const localeOption = (option: { value: string, label: string } | null) => option && (
    <span className='CmsForm__LocaleOption'>
      {option.label}
      <span className={classNames('CmsForm__LocaleCount', { 'CmsForm__LocaleCount--Missing': counts[option.value] > 0 })}>
        {counts[option.value] > 0 ? t('editor.languageMissing', { count: counts[option.value] }) : t('editor.languageComplete')}
      </span>
    </span>
  )
  const isPage = entry.kind === 'page'
  // A collection item is named by its title field: the header follows it while typing.
  const shownTitle = entry.kind === 'collection' ? documentTitle(entry, formik.values, textCtx) : title
  // What can be filled in the language on screen comes first.
  const here = (item: MissingContentType) => !item.locale || item.locale === locale
  const listed = [...new Map([...known.filter(here), ...known.filter(item => !here(item))].map(item => [missingLabel(item), item])).entries()]
  const issues = [...new Set([...known.map(item => item.path), ...errorPaths(formik.errors)])]
  const extra = listed.length - MAX_MISSING_LISTED
  const shownStatus = status === 'published' && edited ? 'changed' : status
  const previewPath = entryPath(config, entry.previewPath ? { kind: 'singleton', path: entry.previewPath } : entry, { locale, slug: slugsOf(config, entry, formik.values)[locale] })
  const showActions = toolbar || documentId || entry.path || entry.previewPath
  const showPreview = previewOpen && !!previewPath
  const hasPreview = !!(entry.path || entry.previewPath)
  const hasChanges = shownStatus === 'new' || shownStatus === 'changed' || shownStatus === 'unpublishing'
  const menuItems: MenuItem[] = [
    ...(hasPreview ? [{
      label: showPreview ? t('editor.closePreview') : t('editor.preview'),
      icon: 'pi pi-eye',
      disabled: !previewPath,
      command: () => setPreviewOpen(open => !open)
    }] : []),
    ...(documentId ? [{ label: t('editor.history.open'), icon: 'pi pi-history', command: () => history.current?.open() }] : [])
  ]

  return (
    <FormikProvider value={formik}>
      <div className='CmsForm'>
        <div className='CmsForm__Bar' ref={bar}>
          <DashboardPageHeader
            size='editor'
            className='CmsForm__Header'
            title={shownTitle}
            meta={(
              <>
                {shownStatus && <DocumentStatusTag status={displayStatus(shownStatus, isIncomplete)} />}
                <AutosaveStatus status={autosave.status} savedAt={autosave.savedAt} onRetry={autosave.retry} onSignIn={openSessionDialog} />
                {multilingual && (
                  <Dropdown
                    inputId={`${entryId}-locale`}
                    className='CmsForm__Locale'
                    aria-label={t('editor.language')}
                    tooltip={t('editor.languageHelp')}
                    value={locale}
                    options={config.locales.map(value => ({ value, label: languageName(value, config.panelLocale) }))}
                    itemTemplate={localeOption}
                    valueTemplate={localeOption}
                    onChange={event => switchLocale(event.value)}
                    data-testid='editor-locale'
                  />
                )}
              </>
            )}
            actions={showActions && (
              <>
                {hasPreview && (
                  <CustomButton
                    type='button'
                    variant={previewOpen ? 'primary' : 'secondary'}
                    size='sm'
                    className='CmsForm__Wide'
                    aria-pressed={previewOpen}
                    data-tour='preview'
                    disabled={!previewPath}
                    tooltip={previewPath ? undefined : multilingual ? t('editor.previewNeedsUrlIn', { language: languageInSentence(locale, config.panelLocale) }) : t('editor.previewNeedsUrl')}
                    onClick={() => setPreviewOpen(open => !open)}
                  >
                    <i className='pi pi-eye' aria-hidden='true' />
                    {t('editor.preview')}
                  </CustomButton>
                )}
                {documentId && (
                  <VersionHistory
                    ref={history}
                    entryId={entryId}
                    documentId={documentId}
                    canDiscard={shownStatus === 'changed'}
                    replace={replace}
                    sections={isPage ? pageSections(fields).map(({ key }) => ({ key, label: label(key) })) : undefined}
                    flush={autosave.flush}
                  />
                )}
                {documentId && shownStatus && canPublish && (
                  // Kept in place with nothing to publish, so the header doesn't jump at the first edit.
                  <CustomButton type='button' size='sm' className='CmsForm__Primary' disabled={!hasChanges} onClick={reviewAndPublish}>
                    <i className='pi pi-send' aria-hidden='true' />
                    {hasChanges ? t('editor.reviewAndPublish') : t('editor.noChangesToPublish')}
                  </CustomButton>
                )}
                {!canPublish && listed.length > 0 && (
                  <CustomButton type='button' size='sm' variant='secondary' className='CmsForm__Primary' onClick={() => showField(listed[0][1].field, listed[0][1].locale, listed[0][1].kind)}>
                    <i className='pi pi-exclamation-circle' aria-hidden='true' />
                    {t('editor.seeMissing')}
                  </CustomButton>
                )}
                {toolbar
                  ? (
                    <EditorSaveContext.Provider value={{ flush: autosave.flush, settle }}>
                      <EditorMenuContext.Provider value={menuItems}>{toolbar}</EditorMenuContext.Provider>
                    </EditorSaveContext.Provider>
                  )
                  : <EditorMoreMenu items={menuItems} />}
              </>
            )}
          />
        </div>

        {listed.length > 0 && (
          <Notice tone='warning' data-tour='missing'>
            {t('editor.missing')}{' '}
            {listed.slice(0, MAX_MISSING_LISTED).map(([fieldName, item], index) => (
              <Fragment key={fieldName}>
                {index > 0 && ', '}
                <a
                  href={`#${item.field}`}
                  className='CmsForm__MissingLink'
                  onClick={event => {
                    event.preventDefault()
                    showField(item.field, item.locale, item.kind)
                  }}
                >
                  {fieldName}
                </a>
              </Fragment>
            ))}
            {extra > 0 ? t('editor.missingMore', { count: extra }) : ''}.
          </Notice>
        )}

        <div
          className={classNames({ CmsForm__Split: showPreview && !isPage, 'CmsForm__Page': isPage, 'CmsForm__Page--Preview': isPage && showPreview, 'CmsForm--Resizing': resizing })}
          style={showPreview ? { gridTemplateColumns: `minmax(0, ${1 - previewShare}fr) 12px minmax(0, ${previewShare}fr)` } : undefined}
        >
          <form
            className={isPage ? 'CmsForm__PageBody' : 'CmsForm__Body'}
            data-tour='form'
            noValidate
            onSubmit={event => event.preventDefault()}
          >
            <FormFocusContext value={{ issues, reveal }}>
              <EntryContext value={{ entryId, locale, published: status !== null && status !== 'new' && status !== 'hidden' }}>
                <ReferencesContext value={references}>
                  <MediaRegistryContext value={registry}>
                    <RemountContext value={remounts}>
                      {isPage
                        ? (
                          <PageFields
                            fields={fields}
                            published={publishedData}
                            missing={known}
                            remounts={remounts}
                            compact={showPreview}
                            onAnchorChange={onAnchorChange}
                            onDiscardSection={publishedData && documentId ? key => discardSection(key, label(key)) : undefined}
                          />
                        )
                        : <CmsFields fields={fields} />}
                    </RemountContext>
                  </MediaRegistryContext>
                </ReferencesContext>
              </EntryContext>
            </FormFocusContext>
          </form>
          {showPreview && <PreviewResizer share={previewShare} onChange={setPreviewShare} onDragging={setResizing} />}
          {showPreview && previewPath && <PreviewPane path={previewPath} savedAt={autosave.savedAt} anchor={anchor} language={multilingual ? languageInSentence(locale, config.panelLocale) : undefined} />}
        </div>
      </div>

      {sessionDialog && viewer.id && (
        <SessionDialog email={viewer.email ?? ''} userId={viewer.id} other={signedOut?.other ?? null} onSignedIn={() => void signedIn()} onHide={closeSessionDialog} />
      )}

      <ConflictDialog
        visible={!!conflict}
        updatedAt={conflict?.updatedAt ?? null}
        updatedBy={conflict?.updatedBy ?? null}
        parts={conflict?.keys.map(label) ?? []}
        onLoadCurrent={loadCurrent}
        onSeeMine={documentId ? () => {
          loadCurrent()
          history.current?.open()
        } : undefined}
      />
    </FormikProvider>
  )
}

export default CmsForm
