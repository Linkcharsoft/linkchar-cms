import { parseArgs } from 'node:util'
import { CliError } from './migrations.js'

const OPTIONS = /** @type {const} */ ({
  dir: { type: 'string', default: 'supabase' },
  config: { type: 'string', default: 'cms.config.ts' },
  src: { type: 'string' },
  check: { type: 'boolean', default: false },
  name: { type: 'string' },
  email: { type: 'string' },
  password: { type: 'string' },
  'password-stdin': { type: 'boolean', default: false },
  otp: { type: 'string' },
  publish: { type: 'boolean', default: true },
  create: { type: 'boolean', default: true },
  'dry-run': { type: 'boolean', default: false },
  yes: { type: 'boolean', default: false },
  'allow-remote': { type: 'boolean', default: false },
  'env-file': { type: 'string' },
  timeout: { type: 'string', default: '20' },
  start: { type: 'boolean', default: false },
  ok: { type: 'boolean', default: false },
  failed: { type: 'boolean', default: false },
  'base-path': { type: 'string', default: '/dashboard' },
  locales: { type: 'string', default: 'es' },
  'panel-locale': { type: 'string', default: 'es' },
  'site-url': { type: 'string', default: 'http://localhost:3000' },
  'media-delivery': { type: 'string', default: 'storage' },
  help: { type: 'boolean', short: 'h' }
})

// A flag another command takes must not be ignored: --dry-run on media:pull would delete for real.
/** @type {Record<string, string[]>} */
export const COMMAND_OPTIONS = {
  init: ['name', 'base-path', 'locales', 'panel-locale', 'site-url', 'media-delivery', 'config', 'src', 'dir'],
  'migrations sync': ['dir', 'check'],
  routes: ['config', 'src', 'check'],
  templates: ['config', 'dir', 'check'],
  admin: ['email', 'password', 'name', 'env-file'],
  doctor: ['config', 'src', 'dir', 'env-file'],
  import: ['email', 'password', 'password-stdin', 'otp', 'dry-run', 'yes', 'allow-remote', 'publish', 'create', 'config', 'env-file'],
  'publish:ping': ['timeout', 'config', 'env-file'],
  'build:report': ['start', 'ok', 'failed', 'env-file'],
  'media:pull': ['config', 'env-file']
}

/** @param {string[]} args */
export const parseCli = args => {
  let parsed
  try {
    parsed = parseArgs({ args, allowPositionals: true, allowNegative: true, tokens: true, options: OPTIONS })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const option = /'(-[^' ]+)/.exec(message)?.[1]
    const code = /** @type {{ code?: string }} */ (error).code
    const reason = code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' && option ? `${option} is not an option.`
      : code === 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE' && option ? `${option} needs a value.`
        : message
    throw new CliError(`${reason} linkchar-cms --help lists every option.`)
  }
  const { positionals, values, tokens } = parsed
  const command = positionals[0] === 'import' ? 'import' : positionals.join(' ')
  const allowed = COMMAND_OPTIONS[command]
  if (allowed && !values.help) {
    const given = [...new Set(tokens.flatMap(token => (token.kind === 'option' ? [token.name] : [])))]
    const foreign = given.filter(option => !allowed.includes(option))
    if (foreign.length > 0) {
      const flags = foreign.map(option => `--${option}`).join(', ')
      throw new CliError(`${command} does not take ${flags}: nothing was done. linkchar-cms --help lists the options of each command.`)
    }
  }
  return { command, positionals, values }
}
