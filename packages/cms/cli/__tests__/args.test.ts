import { describe, expect, it } from 'vitest'
import { COMMAND_OPTIONS, parseCli } from '../args.js'
import { CliError } from '../migrations.js'

describe('parseCli', () => {
  it('refuses an option the command does not take, before anything runs', () => {
    expect(() => parseCli(['migrations', 'sync', '--dry-run'])).toThrow('migrations sync does not take --dry-run: nothing was done.')
    expect(() => parseCli(['media:pull', '--dry-run'])).toThrow('media:pull does not take --dry-run')
    expect(() => parseCli(['admin', '--email', 'ana@acme.com', '--dry-run', '--yes'])).toThrow('admin does not take --dry-run, --yes')
  })

  it('takes each command\'s own options, the negative ones included', () => {
    expect(parseCli(['import', 'seed.ts', '--email', 'ana@acme.com', '--dry-run', '--no-publish'])).toMatchObject({
      command: 'import', positionals: ['import', 'seed.ts'], values: { 'dry-run': true, publish: false, email: 'ana@acme.com' }
    })
    expect(parseCli(['build:report', '--start', '--env-file', '.env.local']).values).toMatchObject({ start: true, 'env-file': '.env.local' })
    expect(parseCli(['migrations', 'sync', '--check']).command).toBe('migrations sync')
  })

  it('shows the help whatever else was passed', () => {
    expect(parseCli(['media:pull', '--dry-run', '--help']).values.help).toBe(true)
  })

  it('explains an unknown flag or a missing value in one line, without a stack', () => {
    expect(() => parseCli(['doctor', '--nope'])).toThrow(CliError)
    expect(() => parseCli(['doctor', '--nope'])).toThrow('--nope is not an option. linkchar-cms --help lists every option.')
    expect(() => parseCli(['admin', '--email'])).toThrow('--email needs a value. linkchar-cms --help lists every option.')
  })

  it('knows the options of every command the usage lists', () => {
    expect(Object.keys(COMMAND_OPTIONS).sort()).toEqual(['admin', 'build:report', 'doctor', 'import', 'init', 'media:pull', 'migrations sync', 'publish:ping', 'routes', 'templates'])
  })
})
