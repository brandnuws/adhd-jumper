import { findTty, flash, type PaneRef } from './flash.ts'
import { fold, tokens } from './normalize.ts'
import { runOrca } from './orca-cli.ts'
import { isConfident, rank } from './rank.ts'
import { listTabs, searchSessions } from './snapshot.ts'
import { readState, updateState } from './state.ts'
import type { JumpOutcome, Place, Tab, ToggleOutcome } from './types.ts'

const OPTION_LIMIT = 5

function toPlace(tab: Tab): Place {
  return { handle: tab.handle, paneKey: tab.paneKey, title: tab.tabTitle, at: Date.now() }
}

async function switchTo(pane: PaneRef): Promise<void> {
  const tty = findTty(pane)
  await runOrca(['terminal', 'switch', '--terminal', pane.handle])
  void tty.then(flash).catch(() => undefined)
}

function rememberHome(tabs: Tab[], caller: string | null): Place | null {
  const callerTab = caller ? tabs.find((t) => t.handle === caller) : undefined
  if (!callerTab) return readState().home
  const home = toPlace(callerTab)
  updateState((s) => ({ ...s, home }))
  return home
}

async function go(tab: Tab, options: Place[] = []): Promise<Place> {
  await switchTo(tab)
  const last = toPlace(tab)
  updateState((s) => ({ ...s, last, lastSent: 'jump', options }))
  return last
}

export async function jump(query: string, caller: string | null): Promise<JumpOutcome> {
  const [tabs, hits] = await Promise.all([listTabs(), searchSessions(query)])
  rememberHome(tabs, caller)
  const [top, ...rest] = rank(tabs, query, hits, caller, Date.now())
  if (!top) return { kind: 'none' }
  const candidates = [top, ...rest]
  const options = candidates.slice(0, OPTION_LIMIT)
  if (!isConfident(candidates)) {
    updateState((s) => ({ ...s, options: options.map((c) => toPlace(c.tab)) }))
    return { kind: 'ask', options }
  }
  await go(top.tab, options.map((c) => toPlace(c.tab)))
  return { kind: 'jumped', target: top, others: options.slice(1) }
}

export async function jumpTo(target: string, caller: string | null): Promise<Place> {
  const tabs = await listTabs()
  rememberHome(tabs, caller)
  const option = /^\d+$/.test(target) ? readState().options[Number(target) - 1] : undefined
  const handle = option?.handle ?? target
  const tab = tabs.find((t) => t.handle === handle)
  if (!tab) throw new Error(`열려 있는 탭 중에 "${target}"이(가) 없어요. 탭이 닫혔을 수 있어요.`)
  return go(tab)
}

export async function goHome(): Promise<Place | null> {
  const { home } = readState()
  if (!home) return null
  try {
    await switchTo(home)
  } catch {
    updateState((s) => ({ ...s, home: null }))
    throw new Error('출발 탭이 닫혔어요. 아무 탭에서나 한 번 점프하면 다시 잡혀요.')
  }
  updateState((s) => ({ ...s, lastSent: 'home' }))
  return home
}

export async function toggle(): Promise<ToggleOutcome> {
  const { home, last, lastSent } = readState()
  if (!home) return { kind: 'no-home' }
  if (lastSent !== 'home' || !last) {
    const place = await goHome()
    return place ? { kind: 'moved', to: 'home', place } : { kind: 'no-home' }
  }
  try {
    await switchTo(last)
  } catch {
    updateState((s) => ({ ...s, last: null }))
    throw new Error(`마지막 탭 "${last.title}"이(가) 닫혔어요.`)
  }
  updateState((s) => ({ ...s, lastSent: 'jump' }))
  return { kind: 'moved', to: 'last', place: last }
}

export async function openTabs(filter: string | undefined): Promise<Tab[]> {
  const tabs = await listTabs()
  const words = tokens(filter ?? '')
  if (words.length === 0) return tabs
  return tabs.filter((t) => words.some((w) => fold(`${t.tabTitle} ${t.workspace}`).includes(w)))
}
