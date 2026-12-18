import { fold, tokens } from './normalize.ts'
import type { Candidate, SearchHit, Tab } from './types.ts'

const TITLE_WEIGHT = 3
const CONVERSATION_WEIGHT = 2
const MESSAGE_WEIGHT = 1
const WORKSPACE_WEIGHT = 0.5
const AGENT_BONUS = 0.5
const RECENCY_BONUS = 0.5
const RECENCY_WINDOW_MS = 60 * 60 * 1000

export const JUMP_MIN_SCORE = 3
export const JUMP_LEAD_RATIO = 1.5

function countHits(haystack: string, needles: string[]): number {
  return needles.filter((n) => haystack.includes(n)).length
}

export function scoreTab(tab: Tab, words: string[], hits: SearchHit[], now: number, isCaller = false): number {
  const title = fold(tab.tabTitle)
  const linked = isCaller ? undefined : hits.find((h) => fold(h.title) === title)
  const message = isCaller ? 0 : MESSAGE_WEIGHT * countHits(fold(tab.lastMessage ?? ''), words)
  const base =
    TITLE_WEIGHT * countHits(title, words) +
    (linked ? CONVERSATION_WEIGHT / linked.rank : 0) +
    message +
    WORKSPACE_WEIGHT * countHits(fold(tab.workspace), words)
  if (base === 0) return 0
  const agent = tab.agent ? AGENT_BONUS : 0
  const age = tab.lastOutputAt === null ? Infinity : now - tab.lastOutputAt
  const recency = RECENCY_BONUS * Math.max(0, 1 - age / RECENCY_WINDOW_MS)
  return base + agent + recency
}

export function rank(
  tabs: Tab[],
  query: string,
  hits: SearchHit[],
  caller: string | null,
  now: number
): Candidate[] {
  const words = tokens(query)
  if (words.length === 0) return []
  return tabs
    .map((tab) => ({ tab, score: scoreTab(tab, words, hits, now, tab.handle === caller) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .filter((c, i, all) => all.findIndex((o) => o.tab.tabId === c.tab.tabId) === i)
}

export function isConfident(candidates: Candidate[]): boolean {
  const [top, second] = candidates
  if (!top || top.score < JUMP_MIN_SCORE) return false
  return !second || top.score >= JUMP_LEAD_RATIO * second.score
}
