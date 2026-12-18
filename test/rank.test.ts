import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isConfident, rank } from '../src/core/rank.ts'
import type { SearchHit, Tab } from '../src/core/types.ts'

const NOW = 1_800_000_000_000
const HOUR = 60 * 60 * 1000

function tab(handle: string, tabTitle: string, extra: Partial<Tab> = {}): Tab {
  return {
    handle,
    tabId: handle,
    paneKey: null,
    tabTitle,
    workspace: 'backend',
    worktreePath: '/repo/backend',
    agent: 'claude',
    state: 'done',
    lastMessage: null,
    lastOutputAt: null,
    ...extra,
  }
}

const TABS: Tab[] = [
  tab('t-home', 'Orca 플러그인 개발', { workspace: 'tools' }),
  tab('t-redis', 'Redis 스트림 사용처 조사'),
  tab('t-pay1', '결제 서버 로그 분석'),
  tab('t-pay2', '결제 서버 장애 대응 범위'),
  tab('t-vite', 'web-admin vite 5173 (preview)', { workspace: 'web', agent: null }),
  tab('t-game', 'cat-roguelike 기획 문서', { workspace: 'game' }),
]
const NO_CALLER = null

test('a Korean and English query finds the Redis tab and is confident', () => {
  const result = rank(TABS, '레디스 redis 스트림 stream', [], NO_CALLER, NOW)
  assert.equal(result[0]?.tab.handle, 't-redis')
  assert.ok(isConfident(result))
})

test('an ambiguous word returns close candidates and is not confident', () => {
  const result = rank(TABS, '결제', [], NO_CALLER, NOW)
  assert.deepEqual(result.map((c) => c.tab.handle).sort(), ['t-pay1', 't-pay2'])
  assert.equal(isConfident(result), false)
})

test('one more distinctive word breaks the tie', () => {
  const result = rank(TABS, '결제 장애', [], NO_CALLER, NOW)
  assert.equal(result[0]?.tab.handle, 't-pay2')
  assert.ok(isConfident(result))
})

test('the calling tab is a candidate when its title matches, so the user lands where they already are', () => {
  const result = rank(TABS, 'redis 스트림', [], 't-redis', NOW)
  assert.equal(result[0]?.tab.handle, 't-redis')
  assert.ok(isConfident(result))
})

test('the calling tab scores only by title: its own conversation and last reply hold the words just typed', () => {
  const tabs = [
    tab('t-caller', 'Orca 플러그인 개발', { lastMessage: 'redis 탭으로 옮길게요', lastOutputAt: NOW }),
    tab('t-redis', 'Redis 스트림 사용처 조사'),
  ]
  const hits: SearchHit[] = [{ title: 'Orca 플러그인 개발', rank: 1 }]
  const result = rank(tabs, 'redis', hits, 't-caller', NOW)
  assert.deepEqual(result.map((c) => c.tab.handle), ['t-redis'])
})

test('a conversation hit alone adds a candidate but is not enough to jump', () => {
  const hits: SearchHit[] = [{ title: 'cat-roguelike 기획 문서', rank: 1 }]
  const result = rank(TABS, '몬스터 외형', hits, NO_CALLER, NOW)
  assert.equal(result[0]?.tab.handle, 't-game')
  assert.equal(isConfident(result), false)
})

test('conversation search lifts a title match into a clear win', () => {
  const hits: SearchHit[] = [{ title: '결제 서버 로그 분석', rank: 1 }]
  const result = rank(TABS, '결제', hits, NO_CALLER, NOW)
  assert.equal(result[0]?.tab.handle, 't-pay1')
  assert.ok(isConfident(result))
})

test('workspace names and last replies count, shell tabs are included', () => {
  const tabs = [
    tab('t-shell', 'vite 5173', { workspace: 'web', agent: null }),
    tab('t-agent', 'vite 설정 정리', { workspace: 'web', lastMessage: 'vite 포트를 5173으로 바꿨어요' }),
  ]
  const result = rank(tabs, 'vite 5173', [], NO_CALLER, NOW)
  assert.deepEqual(result.map((c) => c.tab.handle), ['t-shell', 't-agent'])
})

test('agent tabs and recent output win ties', () => {
  const tabs = [
    tab('t-old-shell', 'release notes preview', { agent: null }),
    tab('t-new-agent', 'release notes preview', { lastOutputAt: NOW - HOUR / 4 }),
  ]
  const result = rank(tabs, 'release', [], NO_CALLER, NOW)
  assert.equal(result[0]?.tab.handle, 't-new-agent')
})

test('panes of one split tab count once, keeping the best pane', () => {
  const tabs = [
    tab('t-pane1', '라이선스 관리 기능', { tabId: 'split', agent: null }),
    tab('t-pane2', '라이선스 관리 기능', { tabId: 'split', lastOutputAt: NOW }),
    tab('t-other', '사용자 관리 기능'),
  ]
  const result = rank(tabs, '라이선스 license 관리', [], NO_CALLER, NOW)
  assert.deepEqual(result.map((c) => c.tab.handle), ['t-pane2', 't-other'])
  assert.ok(isConfident(result))
})

test('an empty query returns nothing', () => {
  assert.deepEqual(rank(TABS, ' 거 ', [], NO_CALLER, NOW), [])
})
