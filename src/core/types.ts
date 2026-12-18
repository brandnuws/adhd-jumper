export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }

export type AgentState = 'working' | 'blocked' | 'waiting' | 'done'

export type Tab = {
  handle: string
  tabId: string
  paneKey: string | null
  tabTitle: string
  workspace: string
  worktreePath: string
  agent: string | null
  state: AgentState | null
  lastMessage: string | null
  lastOutputAt: number | null
}

export type SearchHit = {
  title: string
  rank: number
}

export type Candidate = {
  tab: Tab
  score: number
}

export type Place = {
  handle: string
  paneKey: string | null
  title: string
  at: number
}

export type JumperState = {
  home: Place | null
  last: Place | null
  lastSent: 'home' | 'jump' | null
  options: Place[]
}

export type JumpOutcome =
  | { kind: 'jumped'; target: Candidate; others: Candidate[] }
  | { kind: 'ask'; options: Candidate[] }
  | { kind: 'none' }

export type ToggleOutcome =
  | { kind: 'moved'; to: 'home' | 'last'; place: Place }
  | { kind: 'no-home' }
