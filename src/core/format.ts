import { shorten } from './normalize.ts'
import type { Candidate, JumpOutcome, Place, Tab, ToggleOutcome } from './types.ts'

export const BACK_KEY = process.platform === 'darwin' ? '⌘⌥J' : 'Ctrl+Alt+J'
const BACK_HINT = `복귀: ${BACK_KEY}`

export function describe(tab: Tab): string {
  const meta = [tab.workspace, tab.agent, tab.state].filter((part) => part).join(' · ')
  return `"${shorten(tab.tabTitle, 60)}" (${meta})`
}

function numbered(candidates: Candidate[], start: number): string[] {
  return candidates.map((c, i) => `${start + i}) ${describe(c.tab)} [${c.tab.handle}]`)
}

const AGENT_PICK_HINT = '번호로 골라 주세요 (jump_to 에 번호나 [핸들]).'
export const CLI_PICK_HINT = 'j 1처럼 번호로 골라 주세요.'

export function formatJump(query: string, outcome: JumpOutcome, pickHint = AGENT_PICK_HINT): string {
  if (outcome.kind === 'none') {
    return `"${query}"와 맞는 탭이 없어요. 다른 낱말이나 영어/한국어 표기를 같이 넣어 보세요.`
  }
  if (outcome.kind === 'ask') {
    return [
      `후보가 비슷해서 점프하지 않았어요. ${pickHint}`,
      ...numbered(outcome.options, 1),
    ].join('\n')
  }
  const lines = [`↗ 점프: ${describe(outcome.target.tab)}`]
  if (outcome.others.length > 0) lines.push(`다른 후보: ${numbered(outcome.others, 2).join('  ')}`)
  lines.push(BACK_HINT)
  return lines.join('\n')
}

export function formatPlace(prefix: string, place: Place): string {
  return `${prefix} "${shorten(place.title, 60)}"`
}

export function formatToggle(outcome: ToggleOutcome): string {
  if (outcome.kind === 'no-home') return '아직 출발 탭이 없어요. 아무 탭에서나 한 번 점프하면 그 탭이 출발 탭이 돼요.'
  return formatPlace(outcome.to === 'home' ? '⌂ 홈:' : '↗ 다시:', outcome.place)
}

export function formatTabs(tabs: Tab[]): string {
  if (tabs.length === 0) return '열린 탭이 없어요.'
  const byWorkspace = new Map<string, Tab[]>()
  tabs.forEach((t) => byWorkspace.set(t.workspace, [...(byWorkspace.get(t.workspace) ?? []), t]))
  return [...byWorkspace.entries()]
    .map(([ws, list]) => [`■ ${ws || '(이름 없음)'} (${list.length})`, ...list.map((t) => `  - ${describe(t)} [${t.handle}]`)].join('\n'))
    .join('\n')
}
