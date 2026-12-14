import { existsSync } from 'node:fs'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CliError } from './migrations.js'

/**
 * @typedef {(key: string, params?: Record<string, string | number>) => string} TranslateType
 * @typedef {'invite' | 'recovery'} EmailType
 * @typedef {{ file: string, status: 'added' | 'updated' | 'kept' | 'stale' | 'same' }} TemplateChangeType
 */

export const EMAILS = /** @type {const} */ (['invite', 'recovery'])

/**
 * The package catalogs, with the project's overrides when a config is given; jiti loads the TypeScript source.
 * @param {{ panelLocale?: string, messages?: unknown } | string} configOrLocale
 * @returns {Promise<TranslateType>}
 */
export const translatorOf = async configOrLocale => {
  const { createJiti } = await import('jiti')
  const jiti = createJiti(import.meta.url)
  const { createTranslator } = /** @type {typeof import('../src/core/i18n/translator')} */ (
    await jiti.import(fileURLToPath(new URL('../src/core/i18n/translator.ts', import.meta.url)))
  )
  const options = typeof configOrLocale === 'string'
    ? { locale: configOrLocale }
    : { locale: configOrLocale.panelLocale ?? 'es', overrides: /** @type {Record<string, never>} */ (configOrLocale.messages ?? {}) }
  return /** @type {TranslateType} */ (/** @type {unknown} */ (createTranslator(options).t))
}

const escape = (/** @type {string} */ text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** @param {string} basePath @param {EmailType} type */
export const confirmLink = (basePath, type) => `{{ .SiteURL }}${basePath}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=${type}`

// 0.10 to 0.19's texts: a later catalog change must not make an untouched email look edited.
const LEGACY_EMAILS = {
  es: {
    invite: {
      title: 'Te invitaron al panel de contenido',
      body: 'Para crear tu usuario, elegí tu contraseña desde este link:',
      action: 'Crear mi usuario',
      ignore: 'Si no esperabas esta invitación, ignorá este email.'
    },
    recovery: {
      title: 'Elegí una contraseña nueva',
      body: 'Pediste recuperar la contraseña del panel de contenido. Entrá desde este link para elegir una nueva:',
      action: 'Elegir una contraseña nueva',
      ignore: 'Si no fuiste vos, ignorá este email: tu contraseña no cambia.'
    }
  },
  en: {
    invite: {
      title: 'You are invited to the content panel',
      body: 'To create your user, choose your password from this link:',
      action: 'Create my user',
      ignore: 'If you did not expect this invitation, ignore this email.'
    },
    recovery: {
      title: 'Choose a new password',
      body: 'You asked to recover your password for the content panel. Use this link to choose a new one:',
      action: 'Choose a new password',
      ignore: 'If it was not you, ignore this email: your password stays the same.'
    }
  }
}

/** @param {Record<string, Record<string, string>>} emails @returns {TranslateType} */
const legacyTranslator = emails => key => {
  const [, type, field] = key.split('.')
  return emails[type]?.[field] ?? key
}

// What 0.10 wrote: a file still equal to it was never edited, so it takes the branded email.
/** @param {string} basePath @param {EmailType} type @param {TranslateType} t */
const unbrandedHtml = (basePath, type, t) => [
  `<h2>${escape(t(`emails.${type}.title`))}</h2>`,
  `<p>${escape(t(`emails.${type}.body`))}</p>`,
  `<p><a href="${confirmLink(basePath, type)}">${escape(t(`emails.${type}.action`))}</a></p>`,
  `<p>${escape(t(`emails.${type}.ignore`))}</p>`,
  ''
].join('\n')

const URL_MARK = '\u0000url\u0000'

// A link in the text for when the button doesn't work: long, so it may break anywhere on a phone.
/** @param {string} basePath @param {EmailType} type @param {TranslateType} t */
const linkLines = (basePath, type, t) => {
  const link = confirmLink(basePath, type)
  const copy = escape(t(`emails.${type}.copyLink`, { url: URL_MARK })).replace(URL_MARK, `<a href="${link}" style="color:#6e14be;word-break:break-all;">${link}</a>`)
  return [
    `<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#565066;">${copy}</p>`,
    `<p style="margin:12px 0 0;font-size:13px;line-height:1.5;color:#565066;">${escape(t(`emails.${type}.expires`))}</p>`
  ]
}

// Tables and inline styles: email clients drop <style> blocks, flexbox and SVG.
/** @param {string} basePath @param {EmailType} type @param {TranslateType} t @param {string} product @param {boolean} [withLinkLines] 0.11 to 0.20 wrote it without them */
const brandedHtml = (basePath, type, t, product, withLinkLines = true) => [
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf8ff;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;">',
  '<tr><td align="center">',
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e9e4f1;border-radius:16px;overflow:hidden;">',
  `<tr><td style="background:#0e0e13;padding:20px 32px;color:#ffffff;font-size:18px;font-weight:600;"><span style="color:#fe00fe;">&#10022;</span> Inferencia${product ? ` <span style="color:#b4adc4;font-size:14px;font-weight:400;">&middot; ${escape(product)}</span>` : ''}</td></tr>`,
  '<tr><td style="padding:32px;color:#16141c;">',
  `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${escape(t(`emails.${type}.title`))}</h1>`,
  `<p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#3d3849;">${escape(t(`emails.${type}.body`))}</p>`,
  `<a href="${confirmLink(basePath, type)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#6e14be;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${escape(t(`emails.${type}.action`))}</a>`,
  ...(withLinkLines ? linkLines(basePath, type, t) : []),
  `<p style="margin:${withLinkLines ? 12 : 24}px 0 0;font-size:13px;line-height:1.5;color:#565066;">${escape(t(`emails.${type}.ignore`))}</p>`,
  '</td></tr>',
  '</table>',
  '<p style="margin:16px 0 0;font-size:12px;color:#6c6680;">Inferencia AI Solutions</p>',
  '</td></tr>',
  '</table>',
  ''
].join('\n')

/** @param {string} basePath @param {EmailType} type @param {TranslateType} t @param {string} product */
export const emailHtml = (basePath, type, t, product) => brandedHtml(basePath, type, t, product)

// The product name comes from the config and may have changed since the file was written.
const withoutProduct = (/** @type {string} */ html) => html.replace(/ <span style="color:#b4adc4;font-size:14px;font-weight:400;">&middot; [^<]*<\/span>/, '')

/** @param {EmailType} type @param {TranslateType} t @param {string} product */
const subjectOf = (type, t, product) => (product ? t(`emails.${type}.subjectFor`, { product }) : t(`emails.${type}.subject`))

/** @param {EmailType} type @param {TranslateType} t @param {string} product */
const configBlock = (type, t, product) => [
  '',
  `[auth.email.template.${type}]`,
  `subject = ${JSON.stringify(subjectOf(type, t, product))}`,
  `content_path = "./supabase/templates/${type}.html"`,
  ''
].join('\n')

/**
 * The invitation and recovery emails must link to the panel's confirm route: Supabase's defaults don't.
 * HTML the project edited is its own and is only checked for the link.
 * @param {{ supabaseDir: string, basePath: string, t: TranslateType, product?: string, write?: boolean }} options
 * @returns {Promise<TemplateChangeType[]>}
 */
export const syncTemplates = async ({ supabaseDir, basePath, t, product = '', write = true }) => {
  const configToml = join(supabaseDir, 'config.toml')
  if (!existsSync(configToml)) throw new CliError(`There is no ${configToml}: run supabase init first, or pass --dir.`)

  /** @type {TemplateChangeType[]} */
  const changes = []
  for (const type of EMAILS) {
    const file = join(supabaseDir, 'templates', `${type}.html`)
    const shown = `templates/${type}.html`
    if (existsSync(file)) {
      const html = await readFile(file, 'utf8')
      const normalized = html.replace(/\r\n/g, '\n')
      if (normalized === emailHtml(basePath, type, t, product)) {
        changes.push({ file: shown, status: 'same' })
        continue
      }
      const untouched = [t, ...Object.values(LEGACY_EMAILS).map(legacyTranslator)]
      const branded = withoutProduct(normalized)
      const wroteBefore = (/** @type {TranslateType} */ translate) => normalized === unbrandedHtml(basePath, type, translate)
        || branded === brandedHtml(basePath, type, translate, '', false) || branded === brandedHtml(basePath, type, translate, '')
      if (untouched.some(wroteBefore)) {
        if (write) await writeFile(file, emailHtml(basePath, type, t, product))
        changes.push({ file: shown, status: 'updated' })
        continue
      }
      const linked = html.includes(confirmLink(basePath, type)) || html.includes(confirmLink(basePath, type).replace('&amp;', '&'))
      changes.push({ file: shown, status: linked ? 'kept' : 'stale' })
      continue
    }
    if (write) {
      await mkdir(join(supabaseDir, 'templates'), { recursive: true })
      await writeFile(file, emailHtml(basePath, type, t, product))
    }
    changes.push({ file: shown, status: 'added' })
  }

  let toml = await readFile(configToml, 'utf8')
  for (const type of EMAILS) {
    const file = `config.toml [auth.email.template.${type}]`
    const lines = toml.split(/\r?\n/)
    // supabase init writes these blocks commented out: only a live header counts.
    const header = lines.findIndex(line => line.trim() === `[auth.email.template.${type}]`)
    if (header < 0) {
      if (write) await appendFile(configToml, configBlock(type, t, product))
      changes.push({ file, status: 'added' })
      continue
    }
    const end = lines.findIndex((line, index) => index > header && line.trim().startsWith('['))
    const at = lines.findIndex((line, index) => index > header && (end < 0 || index < end) && /^\s*subject\s*=/.test(line))
    const current = at < 0 ? null : lines[at].replace(/^\s*subject\s*=\s*/, '').trim()
    const wanted = JSON.stringify(subjectOf(type, t, product))
    // Only the subject an earlier version wrote is replaced: a project's own subject stays.
    if (current === null || current === wanted || current !== JSON.stringify(t(`emails.${type}.subject`))) {
      changes.push({ file, status: current === null || current === wanted ? 'same' : 'kept' })
      continue
    }
    lines[at] = lines[at].replace(current, wanted)
    toml = lines.join(toml.includes('\r\n') ? '\r\n' : '\n')
    if (write) await writeFile(configToml, toml)
    changes.push({ file, status: 'updated' })
  }
  return changes
}
