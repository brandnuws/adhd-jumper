import path from 'node:path'
import { arr, num, obj, str } from './json.ts'
import { cleanTitle } from './normalize.ts'
import { runOrca } from './orca-cli.ts'
import type { AgentState, Json, JsonObject, SearchHit, Tab } from './types.ts'

type AgentInfo = {
  agent: string | null
  state: AgentState | null
  lastMessage: string | null
}

const AGENT_STATES: readonly AgentState[] = ['working', 'blocked', 'waiting', 'done']

function agentState(value: Json | undefined): AgentState | null {
  return AGENT_STATES.find((s) => s === value) ?? null
}

function collectHandles(node: Json | undefined, into: string[]): void {
  if (Array.isArray(node)) {
    node.forEach((child) => collectHandles(child, into))
    return
  }
  const o = obj(node)
  if (!o) return
  const handle = str(o.handle)
  if (o.type === 'terminal' && handle) into.push(handle)
  Object.values(o).forEach((child) => collectHandles(child, into))
}

export function tabTitlesByHandle(layouts: Json | undefined): Map<string, string> {
  const titles = new Map<string, string>()
  const walk = (node: Json | undefined): void => {
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    const o = obj(node)
    if (!o) return
    if (o.type === 'group') {
      for (const tab of arr(o.tabs)) {
        const t = obj(tab)
        const title = str(t?.title)
        if (!t || !title) continue
        const handles: string[] = []
        collectHandles(t.panes, handles)
        handles.forEach((h) => titles.set(h, title))
      }
    }
    Object.values(o).forEach(walk)
  }
  walk(layouts)
  return titles
}

function agentsByPaneKey(agents: JsonObject | null): Map<string, AgentInfo> {
  const byPane = new Map<string, AgentInfo>()
  for (const entry of arr(agents?.agents)) {
    const a = obj(entry)
    const paneKey = str(a?.paneKey)
    if (!a || !paneKey) continue
    byPane.set(paneKey, {
      agent: str(a.agent),
      state: agentState(a.state),
      lastMessage: str(a.lastAssistantMessage)?.slice(0, 300) ?? null,
    })
  }
  return byPane
}

export function buildTabs(terminals: JsonObject, agents: JsonObject | null): Tab[] {
  const titles = tabTitlesByHandle(terminals.visualLayouts)
  const byPane = agentsByPaneKey(agents)
  const tabs: Tab[] = []
  for (const entry of arr(terminals.terminals)) {
    const t = obj(entry)
    const handle = str(t?.handle)
    const worktreePath = str(t?.worktreePath) ?? ''
    if (!t || !handle || t.orphaned === true) continue
    const tabId = str(t.tabId)
    const leafId = str(t.leafId)
    const paneKey = tabId && leafId ? `${tabId}:${leafId}` : null
    const info = paneKey ? byPane.get(paneKey) : undefined
    const paneTitle = str(t.paneTitle)
    const baseTitle = cleanTitle(titles.get(handle) ?? str(t.title) ?? '')
    tabs.push({
      handle,
      tabId: tabId ?? handle,
      paneKey,
      tabTitle: paneTitle ? `${baseTitle} · ${paneTitle}` : baseTitle,
      workspace: path.basename(worktreePath),
      worktreePath,
      agent: info?.agent ?? str(t.agentIdentity),
      state: info?.state ?? null,
      lastMessage: info?.lastMessage ?? null,
      lastOutputAt: num(t.lastOutputAt),
    })
  }
  return tabs
}

export async function listTabs(): Promise<Tab[]> {
  const [terminals, agents] = await Promise.all([
    runOrca(['terminal', 'list', '--include-visual-layouts']),
    runOrca(['agent', 'list']).catch(() => null),
  ])
  return buildTabs(terminals, agents)
}

export function parseHits(result: JsonObject): SearchHit[] {
  return arr(result.hits).flatMap((entry, index) => {
    const title = str(obj(entry)?.title)
    return title ? [{ title: cleanTitle(title), rank: index + 1 }] : []
  })
}

export async function searchSessions(query: string): Promise<SearchHit[]> {
  try {
    return parseHits(await runOrca(['search', query, '--limit', '8']))
  } catch {
    return []
  }
}
