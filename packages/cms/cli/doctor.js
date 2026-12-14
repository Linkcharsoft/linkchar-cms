import { exec, execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { findBrandIcon } from '../next/index.js'
import { consoleUrlOf } from './build.js'
import { KEEPALIVE_FILE, keepaliveProblems } from './keepalive.js'
import { isLocalSupabaseUrl } from './local.js'
import { AMPLIFY_CACHE_PATH, AMPLIFY_PULL_LINE, GITIGNORE_LINE, LOCAL_MEDIA_DIR, megabytes } from './media.js'
import { migrationVersions, PACKAGE_SUPABASE } from './migrations.js'
import { describeSettled, settlePublishLog } from './publish.js'

/**
 * @typedef {{ level: 'ok' | 'warn' | 'fail', text: string }} CheckType
 * @typedef {[number, number]} RangeType
 */

// Windows (Hyper-V, WSL, Docker) reserves blocks of TCP ports above it; ports below are never taken that way.
export const DYNAMIC_PORTS_START = 49152

/** @param {string} text output of `netsh interface ipv4 show excludedportrange protocol=tcp` @returns {RangeType[]} */
export const parseExcludedRanges = text => [...text.matchAll(/^\s*(\d+)\s+(\d+)\s*\*?\s*$/gm)].map(match => [Number(match[1]), Number(match[2])])

/** @param {string} text supabase/config.toml @returns {{ key: string, port: number }[]} */
export const configPorts = text => {
  let section = ''
  /** @type {{ key: string, port: number }[]} */
  const ports = []
  for (const line of text.split(/\r?\n/)) {
    const header = /^\s*\[([^\]]+)\]/.exec(line)
    if (header) section = header[1]
    const port = /^\s*((?:shadow_|smtp_|pop3_)?port)\s*=\s*(\d+)/.exec(line)
    if (port) ports.push({ key: `${section}.${port[1]}`, port: Number(port[2]) })
  }
  return ports
}

/** @param {{ key: string, port: number }[]} ports @param {RangeType[]} ranges @returns {CheckType[]} */
export const portChecks = (ports, ranges) => {
  const blocked = ports.filter(({ port }) => ranges.some(([from, to]) => port >= from && port <= to))
  if (blocked.length > 0) {
    return [{ level: 'fail', text: `Windows reserves ${blocked.map(({ key, port }) => `${port} (${key})`).join(', ')}: move the Supabase ports in config.toml below ${DYNAMIC_PORTS_START}.` }]
  }
  const dynamic = ports.filter(({ port }) => port >= DYNAMIC_PORTS_START)
  if (dynamic.length > 0) {
    return [{ level: 'warn', text: `Supabase ports ${dynamic.map(({ port }) => port).join(', ')} are in the dynamic range: Windows can reserve them after a restart. Ports below ${DYNAMIC_PORTS_START} are safe.` }]
  }
  return [{ level: 'ok', text: 'Supabase ports are clear of the ports Windows reserves' }]
}

/** @param {string} text supabase/config.toml @returns {Record<string, string>} keys as "section.key" */
export const configValues = text => {
  let section = ''
  /** @type {Record<string, string>} */
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const header = /^\s*\[([^\]]+)\]/.exec(line)
    if (header) section = header[1]
    const pair = /^\s*([a-z_]+)\s*=\s*(.+?)\s*$/.exec(line)
    if (pair) values[`${section}.${pair[1]}`] = pair[2].replace(/^"(.*)"$/, '$1')
  }
  return values
}

// The auth settings the panel relies on; Supabase's defaults let anyone sign up and turn two-step verification off.
/** @param {string} text supabase/config.toml @returns {CheckType[]} */
export const authChecks = text => {
  const values = configValues(text)
  /** @type {CheckType[]} */
  const checks = []
  checks.push(values['auth.enable_signup'] === 'false'
    ? { level: 'ok', text: 'Sign-ups are off: only invited users get in' }
    : { level: 'fail', text: 'Sign-ups are on: anyone with the site URL can create a user and edit drafts. Set enable_signup = false under [auth] (hosted: Authentication → Sign In / Providers → Allow new users to sign up)' })
  checks.push(values['auth.mfa.totp.enroll_enabled'] === 'true' && values['auth.mfa.totp.verify_enabled'] === 'true'
    ? { level: 'ok', text: 'Two-step verification (TOTP) is on' }
    : { level: 'fail', text: 'Two-step verification is off: the MFA screens of the panel fail. Set enroll_enabled and verify_enabled = true under [auth.mfa.totp]' })
  if (Number(values['auth.minimum_password_length'] ?? 6) < 10 || values['auth.password_requirements'] !== 'letters_digits') {
    checks.push({ level: 'warn', text: 'Password rules are looser than the panel says (10 characters, letters and digits): minimum_password_length = 10 and password_requirements = "letters_digits" under [auth]' })
  }
  return checks
}

/** @param {string} root @returns {Promise<CheckType>} */
export const keepaliveCheck = async root => {
  const path = join(root, KEEPALIVE_FILE)
  if (!existsSync(path)) return { level: 'warn', text: 'No .github/workflows/supabase-keepalive.yml: a free Supabase project pauses after a week without requests, and then there is no panel and no build. linkchar-cms routes writes it (it reads the repository variables SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY)' }
  const problems = keepaliveProblems(await readFile(path, 'utf8'))
  return problems.length === 0
    ? { level: 'ok', text: 'The Supabase keepalive workflow is in place and parses (.github/workflows/supabase-keepalive.yml)' }
    : { level: 'fail', text: `.github/workflows/supabase-keepalive.yml will not run on GitHub: ${problems.join(', ')}. linkchar-cms routes rewrites the one the package wrote` }
}

export const KEEPALIVE_WORKFLOW_NAME = 'Supabase keepalive'

// A day: the cron runs every eight hours, so a healthy workflow has a green run inside it even when GitHub skips one.
const KEEPALIVE_WINDOW_MS = 24 * 60 * 60 * 1000

/**
 * @typedef {(args: string[]) => Promise<string>} GhType `gh` with the given arguments, resolving to its stdout
 * @typedef {{ databaseId: number, status: string, conclusion: string | null, createdAt: string, url: string }} RunType
 */

/**
 * Whether the keepalive workflow ran green lately, through `gh` (its own login or GITHUB_TOKEN); null when `gh` is
 * missing, signed out or not in a GitHub repository, so the file check above is all doctor can say.
 * @param {GhType} gh @param {() => number} [now] @returns {Promise<CheckType | null>}
 */
export const keepaliveRunCheck = async (gh, now = Date.now) => {
  /** @type {RunType[]} */
  let runs
  try {
    runs = JSON.parse(await gh(['run', 'list', '--workflow', KEEPALIVE_WORKFLOW_NAME, '--limit', '10', '--json', 'databaseId,status,conclusion,createdAt,url']))
  } catch {
    return null
  }
  if (!Array.isArray(runs)) return null
  const recent = runs.filter(run => now() - Date.parse(run.createdAt) <= KEEPALIVE_WINDOW_MS)
  const green = recent.find(run => run.conclusion === 'success')
  if (green) return { level: 'ok', text: `The keepalive ran green ${Math.round((now() - Date.parse(green.createdAt)) / 3_600_000)} h ago (${green.url})` }
  if (runs.length === 0) return { level: 'warn', text: `The keepalive workflow never ran: run it once by hand (gh workflow run "${KEEPALIVE_WORKFLOW_NAME}") or wait for its cron` }
  const [latest] = runs
  const why = latest.status === 'completed' ? latest.conclusion ?? 'no conclusion' : latest.status
  const note = await runAnnotation(gh, latest)
  return { level: 'warn', text: `The keepalive has no green run in 24 h: the latest ended ${why}${note ? ` ("${note}")` : ''}. ${latest.url}` }
}

/** @param {GhType} gh @param {RunType} run @returns {Promise<string | null>} the first annotation of the run's first job */
const runAnnotation = async (gh, run) => {
  try {
    const { jobs } = JSON.parse(await gh(['run', 'view', String(run.databaseId), '--json', 'jobs']))
    const job = Array.isArray(jobs) ? jobs[0] : null
    if (!job?.databaseId) return null
    const annotations = JSON.parse(await gh(['api', `repos/{owner}/{repo}/check-runs/${job.databaseId}/annotations`]))
    const message = Array.isArray(annotations) ? annotations[0]?.message : null
    return typeof message === 'string' ? message.split('\n')[0].trim() : null
  } catch {
    return null
  }
}

/** @param {string} text pnpm-workspace.yaml */
export const excludesPackageFromQuarantine = text => /minimumReleaseAgeExclude:[\s\S]*?-\s*['"]?@linkcharsoft\/cms['"]?/.test(text)

const POSTCSS_CONFIGS = ['postcss.config.js', 'postcss.config.cjs', 'postcss.config.mjs', 'postcss.config.ts', 'postcss.config.json', '.postcssrc.json', '.postcssrc']

/** @param {string} text the project's PostCSS config @returns {CheckType} */
export const postcssCheck = text => (/@linkcharsoft\/cms\/tailwind\/postcss/.test(text)
  ? { level: 'ok', text: 'PostCSS runs Tailwind per stylesheet (@linkcharsoft/cms/tailwind/postcss)' }
  : { level: 'fail', text: 'The PostCSS config runs tailwindcss directly: the panel\'s @config reaches the site\'s stylesheets and next build fails on the project\'s own classes. Replace tailwindcss: {} with \'@linkcharsoft/cms/tailwind/postcss\': {}' })

/** @param {{ icon?: string } | undefined} branding @param {string} root @returns {CheckType} */
export const brandIconCheck = (branding, root) => {
  if (branding?.icon) return { level: 'ok', text: `Panel icon and favicon: ${branding.icon} (branding.icon)` }
  const found = findBrandIcon(root)
  return found
    ? { level: 'ok', text: `Panel icon and favicon: ${found.url} (from ${found.file})` }
    : { level: 'warn', text: 'No product icon: add app/icon.svg or set branding.icon (meanwhile the panel shows initials and its tab has no favicon)' }
}

/** @param {string} text the project's amplify.yml @returns {CheckType | null} */
export const amplifyCacheCheck = text => (/\.next\/cache/.test(text) && !/fetch-cache/.test(text)
  ? { level: 'warn', text: 'amplify.yml keeps .next/cache between builds, fetch-cache included: add "rm -rf .next/cache/fetch-cache" to preBuild, or the cache grows with every build' }
  : null)

export const AMPLIFY_START_LINE = 'pnpm exec linkchar-cms build:report --start'
export const AMPLIFY_BUILD_LINE = 'pnpm run build && pnpm exec linkchar-cms build:report --ok || (pnpm exec linkchar-cms build:report --failed; exit 1)'
// The pull is part of the build: one that fails must report --failed, not leave the publish "sin confirmar".
export const AMPLIFY_PULL_BUILD_LINE = `${AMPLIFY_PULL_LINE} && ${AMPLIFY_BUILD_LINE}`

/**
 * Whether the build reports itself to the panel: --start in preBuild, --ok and --failed around next build.
 * @param {string} text the project's amplify.yml @returns {CheckType}
 */
export const amplifyReportCheck = text => {
  const start = /linkchar-cms build:report --start/.test(text)
  const end = /build:report --ok/.test(text) && /build:report --failed/.test(text)
  if (start && end) return { level: 'ok', text: 'amplify.yml reports the build to the panel (linkchar-cms build:report)' }
  const missing = [!start && '--start in preBuild', !end && '--ok and --failed around the build'].filter(Boolean).join(', ')
  return { level: 'fail', text: `amplify.yml does not report the build to the panel (linkchar-cms build:report ${missing}): every publish stays "sin confirmar". End preBuild with "${AMPLIFY_START_LINE}" and run the build as "${AMPLIFY_BUILD_LINE}" (README → Amplify setup)` }
}

/**
 * media.delivery 'build' needs the pull before the build, its folder cached between builds and kept out of git;
 * the weight of what it copies is a warning past the budget. With 'storage', a pull line in amplify.yml is a leftover.
 * @param {{ delivery: 'storage' | 'build', budgetMb: number, amplify: string | null, gitignore: string | null, published: { count: number, bytes: number } | null }} options
 * @returns {CheckType[]}
 */
export const mediaDeliveryChecks = ({ delivery, budgetMb, amplify, gitignore, published }) => {
  const pulls = !!amplify && amplify.includes('linkchar-cms media:pull')
  if (delivery !== 'build') {
    return pulls ? [{ level: 'warn', text: 'amplify.yml runs linkchar-cms media:pull but media.delivery is \'storage\': the pull copies files nothing serves. Set media: { delivery: \'build\' } or drop the line' }] : []
  }
  /** @type {CheckType[]} */
  const checks = []
  const buildAt = amplify?.search(/pnpm run build|next build/) ?? -1
  const pullAt = amplify?.indexOf('linkchar-cms media:pull') ?? -1
  if (!amplify) {
    checks.push({ level: 'fail', text: `media.delivery is 'build' and there is no amplify.yml: the build must run "${AMPLIFY_PULL_LINE}" before next build and cache ${AMPLIFY_CACHE_PATH} (README → Amplify setup)` })
  } else {
    checks.push(pulls && (buildAt === -1 || pullAt < buildAt)
      ? { level: 'ok', text: 'amplify.yml pulls the published media before the build (linkchar-cms media:pull)' }
      : { level: 'fail', text: `amplify.yml does not run "${AMPLIFY_PULL_LINE}" before the build: with media.delivery 'build' the site would serve every file from Storage. Run the build as "${AMPLIFY_PULL_BUILD_LINE}"` })
    const pullLine = amplify.split(/\r?\n/).find(line => line.includes('linkchar-cms media:pull')) ?? ''
    if (pulls && (buildAt === -1 || pullAt < buildAt) && !pullLine.includes('build:report --failed')) {
      checks.push({ level: 'warn', text: `amplify.yml runs "${AMPLIFY_PULL_LINE}" apart from the build line: a pull that fails leaves the publish "sin confirmar" instead of failed. Run the build as "${AMPLIFY_PULL_BUILD_LINE}"` })
    }
    checks.push(/cache:\s*\n\s*paths:[\s\S]*?public\/cms-media/.test(amplify)
      ? { level: 'ok', text: `amplify.yml keeps ${LOCAL_MEDIA_DIR} between builds` }
      : { level: 'fail', text: `amplify.yml does not cache ${LOCAL_MEDIA_DIR}: every build downloads every file again from Storage (egress). Add "${AMPLIFY_CACHE_PATH}" under cache.paths` })
  }
  checks.push(gitignore?.split(/\r?\n/).some(line => /^\/?public\/cms-media\/?$/.test(line.trim()))
    ? { level: 'ok', text: `${LOCAL_MEDIA_DIR} is ignored by git` }
    : { level: 'fail', text: `.gitignore lacks ${GITIGNORE_LINE}: the pulled files would be committed with the site. Add the line` })
  if (published) {
    const budget = budgetMb * 1024 * 1024
    checks.push(published.bytes > budget
      ? { level: 'warn', text: `The published media weighs ${megabytes(published.bytes)} (${published.count} files), over media.budgetMb (${budgetMb} MB): a build from an empty cache downloads it all from Storage, and the deploy carries it. Trim Media or raise the budget` }
      : { level: 'ok', text: `The published media weighs ${megabytes(published.bytes)} (${published.count} files), within media.budgetMb (${budgetMb} MB)` })
  }
  return checks
}

/**
 * Whether a real build ever reported a publish back; the simulated build's successes don't count. First the open rows
 * are settled as the panel would (built ones confirmed by the stamp the site serves, stale ones closed).
 * @param {typeof fetch} get @param {string} url @param {Record<string, string>} headers @param {string | null} [siteUrl] @returns {Promise<CheckType[]>}
 */
export const publishCircuitCheck = async (get, url, headers, siteUrl = null) => {
  /** @param {string} query */
  const rows = async query => {
    const body = await (await get(`${url}/rest/v1/publish_log?${query}`, { headers })).json().catch(() => null)
    return Array.isArray(body) ? body : []
  }
  if ((await rows('select=id&limit=1')).length === 0) return []
  /** @type {CheckType[]} */
  const checks = describeSettled(await settlePublishLog({ url, secretKey: headers.apikey, siteUrl, fetch: get })).map(text => ({ level: 'ok', text }))
  const [confirmed] = await rows('select=id,job_id&build_status=eq.success&job_id=not.is.null&job_id=not.like.mock-*&order=requested_at.desc&limit=1')
  if (confirmed) return [...checks, { level: 'ok', text: `The site confirmed publish #${confirmed.id} (job ${confirmed.job_id}) in the log at ${url}` }]
  const [latest] = await rows('select=id,build_status,job_id,app_id,branch,region&order=requested_at.desc&limit=1')
  const where = latest ? consoleUrlOf(latest) : null
  return [...checks, { level: 'warn', text: `No publish in the log at ${url} has been confirmed by the site yet: its successes are simulated or unconfirmed. amplify.yml must run linkchar-cms build:report (checked below); verify the circuit with linkchar-cms publish:ping${where ? `. The latest build: ${where}` : ''}` }]
}

/**
 * The migrations the database applied against those the package and the project ship; needs cms_migrations() (0.13.0).
 * @param {typeof fetch} get @param {string} url @param {Record<string, string>} headers @param {string[]} expected
 * @returns {Promise<CheckType>}
 */
export const appliedMigrationsCheck = async (get, url, headers, expected) => {
  const response = await get(`${url}/rest/v1/rpc/cms_migrations`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}' })
  const body = await response.json().catch(() => null)
  if (!response.ok || !Array.isArray(body)) {
    const code = body && typeof body === 'object' && 'code' in body ? String(body.code) : `HTTP ${response.status}`
    return code === 'PGRST202'
      ? { level: 'warn', text: 'Cannot list the applied migrations: the database lacks cms_migrations() (0.13.0). Run linkchar-cms migrations sync, then supabase migration up (local) or supabase db push (hosted)' }
      : { level: 'warn', text: `Cannot list the applied migrations (${code})` }
  }
  const applied = new Set(body.map(String))
  const missing = expected.filter(version => !applied.has(version))
  return missing.length === 0
    ? { level: 'ok', text: `The database has every migration (${expected.length})` }
    : { level: 'fail', text: `The database at ${url} lacks migrations ${missing.join(', ')}: supabase migration up (local) or supabase db push (hosted)` }
}

export const PACKAGE_RELATIONS = ['profiles', 'documents', 'published_documents', 'document_status', 'document_versions', 'redirects', 'media', 'activity_log', 'publish_log']

/** @param {Response} response @returns {Promise<string | null>} the PostgREST or Postgres error code */
const errorCode = async response => {
  if (response.ok) return null
  const body = await response.json().catch(() => null)
  return typeof body?.code === 'string' ? body.code : `HTTP ${response.status}`
}

/** @param {{ table: string, code: string | null }[]} failed what the secret key could not read @returns {CheckType} */
export const tablesCheck = failed => {
  const missing = failed.filter(({ code }) => code === 'PGRST205').map(({ table }) => table)
  if (missing.length > 0) return { level: 'fail', text: `Missing ${missing.join(', ')}: apply the migrations (supabase db reset locally, supabase db push hosted)` }
  const denied = failed.filter(({ code }) => code === '42501').map(({ table }) => table)
  if (denied.length > 0) {
    return { level: 'fail', text: `The secret key cannot read ${denied.join(', ')}: the database lacks the service_role grants of the package (0.10.2). Run linkchar-cms migrations sync, then supabase db push` }
  }
  return { level: 'fail', text: `Supabase refused ${failed.map(({ table, code }) => `${table} (${code})`).join(', ')}` }
}

const run = promisify(execFile)
const shell = promisify(exec)

/** @param {string} root @returns {GhType} */
const ghIn = root => async args => (await run('gh', args, { cwd: root, env: process.env })).stdout

/** @returns {Promise<RangeType[] | null>} */
const windowsExcludedRanges = async () => {
  try {
    const { stdout } = await run('netsh', ['interface', 'ipv4', 'show', 'excludedportrange', 'protocol=tcp'])
    return parseExcludedRanges(stdout)
  } catch {
    return null
  }
}

/** @param {Record<string, string | undefined>} env @returns {Promise<boolean | null>} */
const hasPackagesToken = async env => {
  if (env.NODE_AUTH_TOKEN || env.GITHUB_PACKAGES_TOKEN) return true
  try {
    const { stdout } = await shell('pnpm config get //npm.pkg.github.com/:_authToken')
    return Boolean(stdout.trim()) && stdout.trim() !== 'undefined'
  } catch {
    return null
  }
}

/**
 * Environment checks the other commands don't cover: variables, Supabase, the package registry and the ports.
 * @param {{ root: string, supabaseDir: string, env: Record<string, string | undefined>, envFile?: string, siteUrl: string | null, fetch?: typeof fetch, gh?: GhType }} options envFile names the env file(s) read, for the messages
 * @returns {Promise<CheckType[]>}
 */
export const environmentChecks = async ({ root, supabaseDir, env, envFile = '.env.local', siteUrl, fetch: get = fetch, gh = ghIn(root) }) => {
  /** @type {CheckType[]} */
  const checks = []
  const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'].filter(key => !env[key])
  checks.push(missing.length > 0
    ? { level: 'fail', text: `Missing ${missing.join(', ')} in the environment or ${envFile} (--env-file picks another file)` }
    : { level: 'ok', text: 'Supabase variables are set' })
  checks.push(siteUrl
    ? { level: 'ok', text: `site.url is ${siteUrl} (the build stamp is asked at ${siteUrl.replace(/\/$/, '')}/api/cms/build-status)` }
    : { level: 'fail', text: 'site.url is empty: the sitemap throws and canonical URLs stay relative (set NEXT_PUBLIC_SITE_URL)' })

  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const secretKey = env.SUPABASE_SECRET_KEY
  if (url && secretKey) {
    const headers = { apikey: secretKey, Authorization: `Bearer ${secretKey}` }
    try {
      const health = await get(`${url}/auth/v1/health`, { headers })
      if (!health.ok) throw new Error(`HTTP ${health.status}`)
      checks.push({ level: 'ok', text: `Supabase answers at ${url}` })
      const probes = await Promise.all(PACKAGE_RELATIONS.map(async table => ({ table, code: await errorCode(await get(`${url}/rest/v1/${table}?select=*&limit=0`, { headers })) })))
      const failed = probes.filter(probe => probe.code)
      if (failed.length > 0) {
        checks.push(tablesCheck(failed))
      } else {
        const admins = await get(`${url}/rest/v1/profiles?select=id&role=eq.superadmin&limit=1`, { headers })
        checks.push((await admins.json()).length > 0
          ? { level: 'ok', text: 'There is a superadmin' }
          : { level: 'fail', text: 'No superadmin yet: linkchar-cms admin --email …' })
        if (!isLocalSupabaseUrl(url)) checks.push(...await publishCircuitCheck(get, url, headers, siteUrl))
        const expected = [...new Set([...await migrationVersions(join(PACKAGE_SUPABASE, 'migrations')), ...await migrationVersions(join(supabaseDir, 'migrations'))])].sort()
        checks.push(await appliedMigrationsCheck(get, url, headers, expected))
      }
    } catch (error) {
      checks.push({ level: 'fail', text: `Supabase does not answer at ${url} (${error instanceof Error ? error.message : error}): supabase start?` })
    }
  }

  const token = await hasPackagesToken(env)
  if (token === false) checks.push({ level: 'warn', text: 'No GitHub Packages token in the npm/pnpm user config: installing @linkcharsoft/cms will fail with 401' })
  const keepalive = await keepaliveCheck(root)
  checks.push(keepalive)
  if (keepalive.level === 'ok') {
    const ran = await keepaliveRunCheck(gh)
    if (ran) checks.push(ran)
  }
  const workspace = join(root, 'pnpm-workspace.yaml')
  if (existsSync(workspace) && !excludesPackageFromQuarantine(await readFile(workspace, 'utf8'))) {
    checks.push({ level: 'warn', text: 'pnpm-workspace.yaml lacks minimumReleaseAgeExclude: [\'@linkcharsoft/cms\']: a version released today will not install' })
  }
  const postcssConfig = POSTCSS_CONFIGS.map(name => join(root, name)).find(path => existsSync(path))
  if (postcssConfig) checks.push(postcssCheck(await readFile(postcssConfig, 'utf8')))
  const amplifyConfig = join(root, 'amplify.yml')
  if (existsSync(amplifyConfig)) {
    const amplify = await readFile(amplifyConfig, 'utf8')
    const amplifyCache = amplifyCacheCheck(amplify)
    if (amplifyCache) checks.push(amplifyCache)
    checks.push(amplifyReportCheck(amplify))
  }

  const configToml = join(supabaseDir, 'config.toml')
  if (process.platform === 'win32' && existsSync(configToml)) {
    const ranges = await windowsExcludedRanges()
    if (ranges) checks.push(...portChecks(configPorts(await readFile(configToml, 'utf8')), ranges))
  }
  return checks
}
