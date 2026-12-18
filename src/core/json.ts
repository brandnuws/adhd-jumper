import type { Json, JsonObject } from './types.ts'

export function parseJson(text: string): Json | null {
  try {
    return JSON.parse(text) as Json
  } catch {
    return null
  }
}

export function obj(value: Json | undefined): JsonObject | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

export function arr(value: Json | undefined): Json[] {
  return Array.isArray(value) ? value : []
}

export function str(value: Json | undefined): string | null {
  return typeof value === 'string' ? value : null
}

export function num(value: Json | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
