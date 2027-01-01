import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { poses } from '../src/probe.ts'
import type { Page } from './browser.ts'
import { frames, game, smoke } from './browser.ts'
import { starts, startsPlayed } from './starts.ts'

// Scene-start smoke run, parallel to Prologue smoke (make test/game/smoke/starts): opens every ?path= start in
// starts.ts plus the three probe-visited spaces (eielson, hotelBar, cushman), checks their frames against
// game/smoke/baselines/, and holds every non-Prologue space to its budget in docs/perf.md.

const run = smoke({ baselines: '', played: startsPlayed, port: 4325, report: 'smoke-report-starts' })

const shots = process.env.SMOKE_SHOTS

const snap = async (p: Page, name: string): Promise<void> => {
  if (!shots) return
  mkdirSync(shots, { recursive: true })
  await p.screenshot({ path: `${shots}/${name}.png`, timeout: 120000 })
}

const START_FRAMES = 40

starts.forEach((s) =>
  test(`a link at ${s.scene} starts there, in its space or with its menu, and renders`, { timeout: 300000 }, async () => {
    const opened = await run.open(s.path)
    const { page, errors } = opened
    try {
      const g = await game(page)
      assert.equal(g.story.scene, s.scene)
      assert.equal(g.space, poses[s.pose].space)
      if (g.space === 'story' || s.menu) {
        assert.equal(g.panel?.kind, 'story')
        assert.equal(await page.locator('#panel-title').textContent(), g.panel.title)
        // In a space the player is on their feet, or reads the scene and closes it (Lucy's search, the Chiefs meeting).
      } else assert.ok(!g.panel?.buttons.some((b: { id: string }) => b.id.startsWith('note:')), 'no menu in a space')
      assert.match(await page.evaluate(() => (window as any).__prologue.textBuild()), new RegExp(`#path=${s.path}$`))
      await page.evaluate(() => (window as any).__prologue.record(true))
      await frames(page, START_FRAMES)
      await page.evaluate(() => (window as any).__prologue.record(false))
      await snap(page, `start-${s.scene}`)
      await run.capture(page, s.scene, s.pose)
      for (const pose of s.also ?? []) await run.capture(page, pose, pose)
      assert.deepEqual(errors, [])
    } finally {
      await run.collect(page)
      await opened.close()
    }
  }),
)

// No scene routes to the base yet: the probe puts Wade there to sample the blockout and capture its frame.
test('the Eielson blockout renders inside its budget', { timeout: 300000 }, async () => {
  const opened = await run.open()
  const { page, errors } = opened
  try {
    await page.evaluate(() => (window as any).__prologue.visit('base'))
    assert.equal((await game(page)).space, 'eielson')
    await page.evaluate(() => (window as any).__prologue.record(true))
    await frames(page, START_FRAMES)
    await page.evaluate(() => (window as any).__prologue.record(false))
    await run.capture(page, 'base', 'base')
    assert.deepEqual(errors, [])
  } finally {
    await run.collect(page)
    await opened.close()
  }
})

// The hotel bar (hotelBar.ts) is reached only by bringing the guitar in Act 2: the probe puts Wade in at its door to
// sample it and capture its frame, so the starts run's budget covers it.
test('the hotel bar renders inside its budget', { timeout: 300000 }, async () => {
  const opened = await run.open()
  const { page, errors } = opened
  try {
    await page.evaluate(() => (window as any).__prologue.visit('hotelBar'))
    assert.equal((await game(page)).space, 'hotelBar')
    await page.evaluate(() => (window as any).__prologue.record(true))
    await frames(page, START_FRAMES)
    await page.evaluate(() => (window as any).__prologue.record(false))
    await run.capture(page, 'hotelBar', 'hotelBar')
    assert.deepEqual(errors, [])
  } finally {
    await run.collect(page)
    await opened.close()
  }
})

// Cushman Street (rashNight.ts) is reached mid-scene during the safe plan: the probe puts Wade on the walk to sample it,
// so the starts run's budget covers it.
test('Cushman Street renders inside its budget', { timeout: 300000 }, async () => {
  const opened = await run.open()
  const { page, errors } = opened
  try {
    await page.evaluate(() => (window as any).__prologue.visit('cushman'))
    assert.equal((await game(page)).space, 'cushman')
    await page.evaluate(() => (window as any).__prologue.record(true))
    await frames(page, START_FRAMES)
    await page.evaluate(() => (window as any).__prologue.record(false))
    assert.deepEqual(errors, [])
  } finally {
    await run.collect(page)
    await opened.close()
  }
})

test('every scene-start frame matches its baseline and every non-Prologue space holds its budget in docs/perf.md', () => {
  const over = run.publish()
  assert.deepEqual(run.failedFrames(), [], `frames differ from game/smoke/baselines; see ${run.reportDir}`)
  assert.deepEqual(over, [], 'over the budget in docs/perf.md')
})
