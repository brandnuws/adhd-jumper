import { mkdirSync, watch, type FSWatcher } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { OrcaWorkerApi } from 'orca/worker'
import { BACK_KEY, formatPlace, formatToggle } from './core/format.ts'
import { installLaunchers } from './core/install.ts'
import { goHome, toggle } from './core/jump.ts'
import { shorten } from './core/normalize.ts'
import { readState, STATE_DIR } from './core/state.ts'
import type { JumperState } from './core/types.ts'

const TOOLTIP = `ADHD-jumper · 클릭하면 출발 탭으로 · ${BACK_KEY} 출발 탭 ↔ 마지막 점프`
let watcher: FSWatcher | null = null

function label(state: JumperState): string {
  if (!state.home) return '⌂ 출발 탭 없음'
  const home = `⌂ ${shorten(state.home.title, 16)}`
  return state.last ? `${home} · ↗ ${shorten(state.last.title, 16)}` : home
}

async function report(action: () => Promise<string>): Promise<string> {
  try {
    return await action()
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

export default function activate(orca: OrcaWorkerApi): void {
  let pending: NodeJS.Timeout | null = null
  const refresh = (): void => {
    if (pending) clearTimeout(pending)
    pending = setTimeout(() => {
      pending = null
      orca.host
        .call('statusBar.update', { id: 'home', text: label(readState()), tooltip: TOOLTIP })
        .catch((error: Error) => orca.log(`statusBar.update failed: ${error.message}`))
    }, 100)
  }

  orca.commands.register('jumper.toggle', () => report(async () => formatToggle(await toggle())))
  orca.commands.register('jumper.home', () =>
    report(async () => {
      const home = await goHome()
      return home ? formatPlace('⌂ 홈:', home) : formatToggle({ kind: 'no-home' })
    })
  )

  mkdirSync(STATE_DIR, { recursive: true })
  try {
    const written = installLaunchers(fileURLToPath(new URL('..', import.meta.url)))
    if (written.length > 0) orca.log(`launchers written: ${written.join(', ')}`)
  } catch (error) {
    orca.log(`launcher install failed: ${error instanceof Error ? error.message : String(error)}`)
  }
  watcher = watch(STATE_DIR, (_event, file) => {
    if (file === 'state.json') refresh()
  })
  refresh()
}

export function deactivate(): void {
  watcher?.close()
  watcher = null
}
