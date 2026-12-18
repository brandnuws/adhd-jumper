import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildTabs, parseHits } from '../src/core/snapshot.ts'
import type { JsonObject } from '../src/core/types.ts'

const TERMINALS: JsonObject = {
  terminals: [
    { handle: 'term_a', tabId: 'tab1', leafId: 'leaf1', title: '⠂ repainted by agent', worktreePath: '/r/backend', agentIdentity: 'claude', lastOutputAt: 10 },
    { handle: 'term_b', tabId: 'tab2', leafId: 'leaf2', title: 'zsh', worktreePath: '/r/backend', lastOutputAt: null },
    { handle: 'term_c', tabId: 'tab2', leafId: 'leaf3', title: 'npm', paneTitle: 'tests', worktreePath: '/r/backend' },
    { handle: 'term_gone', tabId: 'tab3', leafId: 'leaf4', title: 'old', worktreePath: '/r/x', orphaned: true },
  ],
  visualLayouts: [
    {
      worktreePath: '/r/backend',
      root: {
        type: 'split',
        first: {
          type: 'group',
          tabs: [{ tabId: 'tab1', title: '⠂ Redis 스트림 사용처', panes: { type: 'terminal', handle: 'term_a' } }],
        },
        second: {
          type: 'group',
          tabs: [
            {
              tabId: 'tab2',
              title: '라이선스 관리',
              panes: {
                type: 'pane-split',
                first: { type: 'terminal', handle: 'term_b' },
                second: { type: 'terminal', handle: 'term_c' },
              },
            },
          ],
        },
      },
    },
  ],
}

const AGENTS: JsonObject = {
  agents: [
    { paneKey: 'tab1:leaf1', agent: 'claude', state: 'working', lastAssistantMessage: 'consumer 두 곳에서 찾았어요' },
    { paneKey: 'other:pane', agent: 'codex', state: 'done' },
  ],
}

test('tab titles come from the layout, not the repainted terminal title', () => {
  const [redis] = buildTabs(TERMINALS, AGENTS)
  assert.equal(redis?.tabTitle, 'Redis 스트림 사용처')
  assert.equal(redis?.tabId, 'tab1')
  assert.equal(redis?.paneKey, 'tab1:leaf1')
  assert.equal(redis?.workspace, 'backend')
})

test('agents join by paneKey = tabId:leafId', () => {
  const [redis, shell] = buildTabs(TERMINALS, AGENTS)
  assert.equal(redis?.agent, 'claude')
  assert.equal(redis?.state, 'working')
  assert.equal(redis?.lastMessage, 'consumer 두 곳에서 찾았어요')
  assert.equal(shell?.agent, null)
  assert.equal(shell?.state, null)
})

test('split panes share the tab title, a pane title is appended, orphans are dropped', () => {
  const tabs = buildTabs(TERMINALS, null)
  assert.deepEqual(
    tabs.map((t) => t.tabTitle),
    ['Redis 스트림 사용처', '라이선스 관리', '라이선스 관리 · tests']
  )
})

test('search hits keep their order as rank and get cleaned titles', () => {
  const hits = parseHits({ hits: [{ title: '✓ A 작업' }, { title: null }, { title: 'B 작업' }] })
  assert.deepEqual(hits, [
    { title: 'A 작업', rank: 1 },
    { title: 'B 작업', rank: 3 },
  ])
})
