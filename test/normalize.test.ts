import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanTitle, tokens } from '../src/core/normalize.ts'

test('cleanTitle strips spinner and status glyphs', () => {
  assert.equal(cleanTitle('⠂ 결제 API 미들웨어 구축'), '결제 API 미들웨어 구축')
  assert.equal(cleanTitle('⏳ 영상 편집'), '영상 편집')
  assert.equal(cleanTitle('✳ Claude Code'), 'Claude Code')
})

test('cleanTitle strips the model and path suffix agents add', () => {
  assert.equal(
    cleanTitle('✓ orca 프로젝트 진행 상황 · claude-opus-5-5 · …projects/game'),
    'orca 프로젝트 진행 상황'
  )
})

test('cleanTitle keeps middle dots that belong to the title', () => {
  assert.equal(cleanTitle('회의록·일정 정리'), '회의록·일정 정리')
})

test('tokens lowercases, splits on separators, drops one-letter noise and duplicates', () => {
  assert.deepEqual(tokens('레디스 Redis, 스트림/stream 거 redis'), ['레디스', 'redis', '스트림', 'stream'])
  assert.deepEqual(tokens('  '), [])
})
