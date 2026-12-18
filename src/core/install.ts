import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { STATE_DIR } from './state.ts'

export const BIN_DIR = path.join(STATE_DIR, 'bin')
export const MCP_ENTRY = path.join(STATE_DIR, 'mcp.mjs')

export type Launcher = { file: string; content: string; executable: boolean }

function shQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

export function launchers(root: string): Launcher[] {
  const cli = path.join(root, 'dist', 'cli.js')
  const server = path.join(root, 'dist', 'mcp', 'server.js')
  return [
    { file: MCP_ENTRY, content: `await import(${JSON.stringify(pathToFileURL(server).href)})\n`, executable: false },
    { file: path.join(BIN_DIR, 'j'), content: `#!/bin/sh\nexec node ${shQuote(cli)} "$@"\n`, executable: true },
    { file: path.join(BIN_DIR, 'j.cmd'), content: `@echo off\r\nnode "${cli}" %*\r\n`, executable: false },
  ]
}

function readOrNull(file: string): string | null {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return null
  }
}

export function installLaunchers(root: string): string[] {
  mkdirSync(BIN_DIR, { recursive: true })
  const changed = launchers(root).filter((l) => readOrNull(l.file) !== l.content)
  for (const l of changed) {
    writeFileSync(l.file, l.content)
    if (l.executable) chmodSync(l.file, 0o755)
  }
  return changed.map((l) => l.file)
}
