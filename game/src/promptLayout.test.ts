import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { start } from './prologue.ts'
import { bar, flood, spaces, standAt } from './levels.ts'
import { FLOOD_AT } from './highwater.ts'
import { SKIP as FLIGHT_SKIP, skipSpot } from './flight.ts'
import { SKIP as CRASH_SKIP, skipSpot as skipCrash } from './engineOut.ts'
import { WHEEL, skipAt } from './roadsideStop.ts'
import { groundY } from './campGround.ts'
import { PROMPT_BOTTOM_CLEAR, promptHeight, promptScreenPos } from './promptLayout.ts'
import { vec } from './world.ts'

test('promptHeight places standing figures above their head and seated figures lower than standing', () => {
  const g = start()
  const hank = bar.spots.find((s) => s.id === 'hank')!
  const wade = bar.spots.find((s) => s.id === 'wade')!
  const curly = bar.spots.find((s) => s.id === 'curly')!

  const hankY = promptHeight(g, hank)!
  const wadeY = promptHeight(g, wade)!
  const curlyY = promptHeight(g, curly)!

  assert.equal(hankY, 1.8 + 0.1)
  assert.ok(wadeY < 1.55 && wadeY > 1.2, `seated Wade prompt height should sit near seated head, got ${wadeY}`)
  assert.ok(curlyY < 1.5 && curlyY > 1.2, `seated Curly prompt height should sit near seated head, got ${curlyY}`)

  const seatedTownie = { id: 'benchMan', at: vec(9, 62.6), facing: 0, height: 1.72, activity: 'sit' as const, coat: '#444', skin: '#dca', hair: '#333' }
  const benchY = promptHeight({ ...g, space: 'downtown' }, { id: 'benchMan', x: 9, z: 62.6 }, [seatedTownie])!
  assert.ok(benchY < 1.4 && benchY > 1.2, `seated townsperson prompt height should sit near seated head, got ${benchY}`)
})

test('promptHeight adds deck elevation (standAt) and camp terrain height (groundY)', () => {
  const floodGame = { ...start(), space: 'flood' as const }
  const porchTarget = { id: 'porchSpot', x: FLOOD_AT.x, z: FLOOD_AT.z }
  const deck = standAt(flood, FLOOD_AT)
  assert.ok(deck > 0.4, 'flood porch should be elevated above ground')
  assert.equal(promptHeight(floodGame, porchTarget), deck + 1.4)

  const campGame = { ...start(), space: 'camp' as const }
  const campSpot = spaces.camp.spots[0]!
  assert.equal(promptHeight(campGame, campSpot), groundY(campSpot.x, campSpot.z) + 1.4)
})

test('promptHeight returns undefined for aerial and cinematic skip prompts so they anchor cleanly to the HUD', () => {
  const g = start()
  assert.equal(promptHeight({ ...g, space: 'camp', flight: 4 }, skipSpot(vec(0, 0))), undefined, FLIGHT_SKIP)
  assert.equal(promptHeight({ ...g, space: 'wreck', crash: 2 }, skipCrash(vec(0, 0))), undefined, CRASH_SKIP)
  assert.equal(promptHeight({ ...g, space: 'highway', stop: 1 }, skipAt(vec(0, 0))), undefined, 'staged highway wheel skip')
  assert.notEqual(promptHeight({ ...g, space: 'highway', stop: 999 }, WHEEL), undefined, 'parked wheel prompt stays spatial')
})

test('promptScreenPos keeps fixed and bottom-clamped prompts safely above #help', () => {
  const vp = { w: 1280, h: 720 }
  const size = { w: 220, h: 42 }
  const fixed = promptScreenPos(undefined, size, vp)
  assert.deepEqual(fixed, { x: 640, y: 720 - PROMPT_BOTTOM_CLEAR })

  const clamped = promptScreenPos({ x: 10, y: 715 }, size, vp)
  assert.equal(clamped.y, 720 - PROMPT_BOTTOM_CLEAR)
  assert.equal(clamped.x, 16 + size.w / 2)
})

test('HUD CSS stacks #objective above #stealth in #hud-top and aligns #sound-toggle typography', () => {
  const styleCss = readFileSync(new URL('./style.css', import.meta.url), 'utf8')
  const frontEndCss = readFileSync(new URL('./frontEnd.css', import.meta.url), 'utf8')
  const soundCss = readFileSync(new URL('./sound.css', import.meta.url), 'utf8')

  const hudTopBlock = styleCss.match(/#hud-top\s*\{[^}]*\}/)?.[0] ?? ''
  assert.match(hudTopBlock, /display:\s*flex/)
  assert.match(hudTopBlock, /flex-direction:\s*column/)
  assert.match(hudTopBlock, /gap:/)

  const stealthBlock = styleCss.match(/#stealth\s*\{[^}]*\}/)?.[0] ?? ''
  const stealthLineBlock = styleCss.match(/#stealth-line\s*\{[^}]*\}/)?.[0] ?? ''
  const objectiveBlock = frontEndCss.match(/#objective\s*\{[^}]*\}/)?.[0] ?? ''
  assert.doesNotMatch(stealthBlock, /position:\s*fixed/, '#stealth must flow inside #hud-top')
  assert.doesNotMatch(stealthLineBlock, /position:\s*fixed/, '#stealth-line must flow inside #hud-top')
  assert.doesNotMatch(objectiveBlock, /position:\s*fixed/, '#objective must flow inside #hud-top')

  const soundBlock = soundCss.match(/#sound\s*\{[^}]*\}/)?.[0] ?? ''
  const soundToggleBlock = soundCss.match(/#sound-toggle\s*\{[^}]*\}/)?.[0] ?? ''
  assert.doesNotMatch(soundBlock, /system-ui/, '#sound must inherit HUD Georgia typography')
  assert.match(soundToggleBlock, /font-variant:\s*small-caps/)
  assert.match(soundToggleBlock, /letter-spacing:\s*0\.06em/)
})
