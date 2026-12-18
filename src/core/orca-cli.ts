import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { obj, parseJson, str } from './json.ts'
import type { JsonObject } from './types.ts'

const IS_WINDOWS = process.platform === 'win32'
const MAC_BUNDLED_CLI = '/Applications/Orca.app/Contents/Resources/bin/orca'
const CLI_NAMES = IS_WINDOWS ? ['orca.exe', 'orca.cmd'] : ['orca']
const FALLBACK_CLI = IS_WINDOWS ? 'orca.cmd' : process.platform === 'linux' ? 'orca-ide' : MAC_BUNDLED_CLI

export class OrcaCliError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

function binDirFromExecPath(execPath: string): string {
  const dir = path.dirname(execPath)
  return path.basename(dir) === 'MacOS'
    ? path.join(path.dirname(dir), 'Resources', 'bin')
    : path.join(dir, 'resources', 'bin')
}

export function resolveCli(): string {
  const binDirs = [process.env.ORCA_CLI_BIN_DIR, binDirFromExecPath(process.execPath)].filter(
    (dir): dir is string => Boolean(dir)
  )
  const candidates = [
    process.env.ORCA_CLI_COMMAND,
    ...binDirs.flatMap((dir) => CLI_NAMES.map((name) => path.join(dir, name))),
    IS_WINDOWS ? null : MAC_BUNDLED_CLI,
  ]
  return candidates.find((c): c is string => Boolean(c) && path.isAbsolute(c ?? '') && existsSync(c ?? '')) ?? FALLBACK_CLI
}

function quoteForCmd(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

function command(cli: string, args: string[]): { file: string; args: string[]; verbatim: boolean } {
  if (IS_WINDOWS && /\.(cmd|bat)$/i.test(cli)) {
    const line = [cli, ...args].map(quoteForCmd).join(' ')
    return { file: process.env.ComSpec ?? 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], verbatim: true }
  }
  return { file: cli, args, verbatim: false }
}

export function runOrca(args: string[], timeoutMs = 3000): Promise<JsonObject> {
  const run = command(resolveCli(), [...args, '--json'])
  return new Promise((resolve, reject) => {
    execFile(
      run.file,
      run.args,
      {
        timeout: timeoutMs,
        maxBuffer: 32 * 1024 * 1024,
        encoding: 'utf8',
        windowsHide: true,
        windowsVerbatimArguments: run.verbatim,
      },
      (error, stdout) => {
        const envelope = obj(parseJson(stdout) ?? undefined)
        const result = obj(envelope?.result)
        if (envelope?.ok === true && result) {
          resolve(result)
          return
        }
        const failure = obj(envelope?.error)
        reject(
          new OrcaCliError(
            str(failure?.code) ?? 'cli_failed',
            str(failure?.message) ?? error?.message ?? `orca ${args.join(' ')} failed`
          )
        )
      }
    )
  })
}
