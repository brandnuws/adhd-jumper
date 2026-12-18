import assert from 'node:assert/strict'
import { test } from 'node:test'
import { osc, parseTty } from '../src/core/flash.ts'

const PS = [
  '?? /usr/libexec/something ORCA_PANE_KEY=tab1:leaf1',
  'ttys012 -/bin/zsh',
  'ttys040 claude --resume ORCA_TAB_ID=tab1 ORCA_TERMINAL_HANDLE=term_old ORCA_PANE_KEY=tab1:leaf1',
  'ttys041 claude ORCA_TERMINAL_HANDLE=term_b ORCA_PANE_KEY=tab2:leaf2',
  'ttys042 node ORCA_TERMINAL_HANDLE=term_b2 ORCA_PANE_KEY=tab2:leaf22',
  'console login ORCA_TERMINAL_HANDLE=term_c',
].join('\n')

test('the pane key finds the pane tty, skipping processes without a tty', () => {
  assert.equal(parseTty(PS, { handle: 'term_new', paneKey: 'tab1:leaf1' }), 'ttys040')
})

test('the handle is the fallback when no process carries the pane key', () => {
  assert.equal(parseTty(PS, { handle: 'term_b', paneKey: 'gone:pane' }), 'ttys041')
  assert.equal(parseTty(PS, { handle: 'term_b', paneKey: null }), 'ttys041')
})

test('matches whole variables, not prefixes', () => {
  assert.equal(parseTty(PS, { handle: 'term_none', paneKey: 'tab2:leaf' }), null)
})

test('only ttysNNN devices are accepted', () => {
  assert.equal(parseTty(PS, { handle: 'term_c', paneKey: null }), null)
})

test('osc wraps the body with ESC ] and the string terminator', () => {
  assert.equal(osc('111'), '\x1b]111\x1b\\')
  assert.equal(osc('11;#3a5a9a'), '\x1b]11;#3a5a9a\x1b\\')
})
