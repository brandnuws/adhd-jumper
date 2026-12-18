import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { arr, num, obj, parseJson, str } from './json.ts'
import type { Json, JumperState, Place } from './types.ts'

export const STATE_DIR = path.join(os.homedir(), '.adhd-jumper')
export const STATE_FILE = path.join(STATE_DIR, 'state.json')

const EMPTY: JumperState = { home: null, last: null, lastSent: null, options: [] }

function place(value: Json | undefined): Place | null {
  const o = obj(value)
  const handle = str(o?.handle)
  if (!o || !handle) return null
  return { handle, paneKey: str(o.paneKey), title: str(o.title) ?? '', at: num(o.at) ?? 0 }
}

export function readState(): JumperState {
  let text: string
  try {
    text = readFileSync(STATE_FILE, 'utf8')
  } catch {
    return EMPTY
  }
  const o = obj(parseJson(text) ?? undefined)
  if (!o) return EMPTY
  const lastSent = o.lastSent === 'home' || o.lastSent === 'jump' ? o.lastSent : null
  return {
    home: place(o.home),
    last: place(o.last),
    lastSent,
    options: arr(o.options).flatMap((p) => place(p) ?? []),
  }
}

export function writeState(state: JumperState): void {
  mkdirSync(STATE_DIR, { recursive: true })
  const tmp = `${STATE_FILE}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(state, null, 2))
  renameSync(tmp, STATE_FILE)
}

export function updateState(change: (state: JumperState) => JumperState): JumperState {
  const next = change(readState())
  writeState(next)
  return next
}
