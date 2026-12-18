import assert from 'node:assert/strict'
import path from 'node:path'
import { test } from 'node:test'
import { launchers } from '../src/core/install.ts'

const ROOT = path.join(path.sep, 'opt', "it's here", 'adhd-jumper')

test('the MCP entry imports the built server by file URL', () => {
  const [mcp] = launchers(ROOT)
  assert.ok(mcp?.file.endsWith('mcp.mjs'))
  assert.match(mcp?.content ?? '', /^await import\("file:\/\/.*\/dist\/mcp\/server\.js"\)\n$/)
})

test('the j launchers run the built CLI and quote the plugin path', () => {
  const [, sh, cmd] = launchers(ROOT)
  assert.equal(sh?.content, `#!/bin/sh\nexec node '${path.join(path.sep, 'opt', "it'\\''s here", 'adhd-jumper', 'dist', 'cli.js')}' "$@"\n`)
  assert.equal(sh?.executable, true)
  assert.equal(cmd?.content, `@echo off\r\nnode "${path.join(ROOT, 'dist', 'cli.js')}" %*\r\n`)
})
