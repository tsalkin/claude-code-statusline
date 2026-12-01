// Keys every session on the machine shares in $.store (the limit history, the
// once-per-reset notification) are read, changed and written back. Two sessions
// doing that at once lose one write: the refresh tick wakes them all at the same
// minute, and an idle one wrote its unchanged copy back over the reading another
// had just added (owner 1682 Б, 01.12).
//
// Two guards. An unchanged value is not written at all, on any engine. From
// Claude Code 2.1.333 on, the write holds only while the key stands at the
// version it was read at (`ifVersion`); another session's write in between makes
// this one read again and redo its change, up to CAS_TRIES times. Older engines
// have no versions: the last writer wins, as before.

import type { EngineInterface } from 'claude-code'

export const STORE_CAS_SINCE: readonly number[] = [2, 1, 333]
export const CAS_TRIES = 4

// Whether a release spelled "2.1.333" (or "2.1.333-dev.4") is at least `since`.
export function versionAtLeast(spelled: string, since: readonly number[]): boolean {
  const parts = spelled.split(/[.-]/).slice(0, since.length).map(Number)
  for (let i = 0; i < since.length; i++) {
    const have = parts[i] ?? 0
    if (Number.isNaN(have)) return false
    if (have !== since[i]) return have > since[i]!
  }
  return true
}

// Whether the running engine is at least `since`; false when it does not say.
export async function engineAtLeast($: EngineInterface, since: readonly number[]): Promise<boolean> {
  try {
    const v = await $.session.version()
    return versionAtLeast(v.base ?? v.version, since)
  } catch {
    return false
  }
}

export type SharedUpdate<T> = {
  // What the key held when the change that counted was computed.
  saved: T | undefined
  // What the key holds after: the new value, the saved one when nothing changed,
  // undefined when every try lost to another session.
  next: T | undefined
  written: boolean
}

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

async function readShared<T>($: EngineInterface, key: string, cas: boolean): Promise<{ saved: T | undefined; version?: number }> {
  if (!cas) return { saved: (await $.store.get(key)) as T | undefined }
  let r: unknown
  try {
    r = await $.store.get(key, { isVersioned: true })
  } catch {
    // A hook above that serves the store with no version: 2.1.333 rejects the
    // read, which would skip the whole measurement. A plain read instead.
    return { saved: (await $.store.get(key)) as T | undefined }
  }
  if (r !== null && typeof r === 'object' && typeof (r as { version?: unknown }).version === 'number') {
    const read = r as { value?: unknown; version: number }
    return { saved: read.value as T | undefined, version: read.version }
  }
  // An engine that answered with the bare value: no version to hold the write to.
  return { saved: r as T | undefined }
}

// Applies `change` to the shared value under `key`. `change` returns the value
// to store; undefined, or a value equal to the saved one, writes nothing.
export async function updateShared<T>(
  $: EngineInterface,
  key: string,
  change: (saved: T | undefined) => T | undefined,
  cas: boolean,
): Promise<SharedUpdate<T>> {
  for (let i = 0; i < (cas ? CAS_TRIES : 1); i++) {
    const { saved, version } = await readShared<T>($, key, cas)
    const next = change(saved)
    if (next === undefined || same(next, saved)) return { saved, next: saved, written: false }
    if (version === undefined) {
      await $.store.set(key, next)
      return { saved, next, written: true }
    }
    const result = (await $.store.set(key, next, { ifVersion: version })) as { isSet?: unknown } | undefined
    if (result === undefined || result.isSet !== false) return { saved, next, written: true }
  }
  return { saved: undefined, next: undefined, written: false }
}
