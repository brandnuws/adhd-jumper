import { execFile } from 'node:child_process'
import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

const TTY_NAME = /^ttys\d+$/
const STEPS: ReadonlyArray<readonly [string, number]> = [
  ['#3a5a9a', 250],
  ['#2f4a7e', 90],
  ['#263c66', 90],
  ['#1f2f4f', 90],
]

export type PaneRef = { handle: string; paneKey: string | null }

export function osc(body: string): string {
  return `\x1b]${body}\x1b\\`
}

export function parseTty(psOutput: string, pane: PaneRef): string | null {
  const keys = [pane.paneKey ? `ORCA_PANE_KEY=${pane.paneKey}` : null, `ORCA_TERMINAL_HANDLE=${pane.handle}`]
  const lines = psOutput.split('\n').map((line) => line.trim().split(/\s+/))
  for (const key of keys) {
    if (!key) continue
    const hit = lines.find(([tty, ...rest]) => tty !== undefined && TTY_NAME.test(tty) && rest.includes(key))
    if (hit?.[0]) return hit[0]
  }
  return null
}

export function findTty(pane: PaneRef): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('/bin/ps', ['-axEww', '-o', 'tty=,command='], { maxBuffer: 32 * 1024 * 1024, timeout: 3000 }, (error, stdout) =>
      resolve(error ? null : parseTty(stdout, pane))
    )
  })
}

export async function flash(tty: string | null): Promise<void> {
  if (!tty || !TTY_NAME.test(tty)) return
  const file = await open(`/dev/${tty}`, constants.O_WRONLY | constants.O_NOCTTY)
  try {
    for (const [color, ms] of STEPS) {
      await file.write(osc(`11;${color}`))
      await sleep(ms)
    }
  } finally {
    await file.write(osc('111')).finally(() => file.close())
  }
}
