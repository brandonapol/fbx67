import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

// A pull request that touches only one act's folder, or only audio/, skips the other acts' smoke runs
// (.github/path-filters.yml). That holds only while no act's code is built from another's: what two acts share lives in
// core/. The core wires every act together and may import any of them.

const src = fileURLToPath(new URL('../src/', import.meta.url))
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))

const folder = (f: string): string => f.split('/')[0]!

const crossings = files.flatMap((f) =>
  [...readFileSync(join(src, f), 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)]
    .map((m) => normalize(join(dirname(f), m[1]!)))
    .filter((to) => !to.startsWith('..') && folder(to) !== folder(f))
    .map((to) => ({ from: f, to })),
)

const named = (c: Readonly<{ from: string; to: string }>): string => `${c.from} imports ${c.to}`

test('no act folder imports another act folder: what they share is in core/', () => {
  const acts = /^(prologue|act\d)$/
  assert.ok(crossings.some((c) => acts.test(folder(c.from)) && folder(c.to) === 'core'), 'the imports are read')
  assert.deepEqual(crossings.filter((c) => acts.test(folder(c.from)) && acts.test(folder(c.to))).map(named), [])
})

test('only main.ts imports audio/, so nothing a smoke frame draws is built from it', () => {
  assert.deepEqual([...new Set(crossings.filter((c) => folder(c.to) === 'audio').map((c) => c.from))], ['core/main.ts'])
})
