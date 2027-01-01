import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AnimLayerLike } from './probe.ts'
import { freezeAnims, installProbe, posed, poses } from './probe.ts'
import { centerOf, spaces } from './levels.ts'
import { interact, playerMotion, press, skipActiveCutscene, start, still, tick } from './prologue.ts'
import { CABIN_SPOT } from './huntingCabin.ts'
import { angleTo, distance, sub } from './world.ts'
import { replay } from '../../text-game/src/engine.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { stepAtPace } from './pace.ts'
import { clipFor } from './cast.ts'
import type { Placed } from './camera.ts'
import { ARM, place, rigFor } from './camera.ts'
import type { Game } from './prologue.ts'
import type { View } from './render.ts'
import { weather } from '../../text-game/src/story.ts'
import { startFrom } from './start.ts'
import { wade } from './barfight.ts'

type Log = string[]

const layer = (log: Log, name: string, state: string | null, transitioning = false): AnimLayerLike => {
  const l = {
    activeState: state,
    transitioning,
    time: 3.7,
    get activeStateCurrentTime() {
      return l.time
    },
    set activeStateCurrentTime(t: number) {
      log.push(`${name} time ${t}`)
      l.time = t
    },
    transition: (to: string, time = 0) => {
      log.push(`${name} transition ${to} ${time}`)
      l.transitioning = false
    },
    update: (dt: number) => {
      log.push(`${name} update ${dt}`)
    },
  }
  return l
}

test('freezeAnims cuts blends, rewinds every active layer to 0 and evaluates once', () => {
  const log: Log = []
  const walk = layer(log, 'owen.base', 'walk', true)
  const idle = layer(log, 'curly.base', 'idle')
  const wave = layer(log, 'curly.arms', 'wave')
  const empty = layer(log, 'curly.face', null)
  const off = layer(log, 'hank.base', 'pour')
  const n = freezeAnims([
    { enabled: true, layers: [walk] },
    { enabled: true, layers: [idle, wave, empty] },
    { enabled: false, layers: [off] },
  ])
  assert.equal(n, 3)
  assert.deepEqual(log, [
    'owen.base transition walk 0',
    'owen.base time 0',
    'owen.base update 0',
    'curly.base time 0',
    'curly.base update 0',
    'curly.arms time 0',
    'curly.arms update 0',
  ])
  assert.equal(off.activeStateCurrentTime, 3.7)
})

test('every capture pose stands inside its space', () => {
  Object.entries(poses).forEach(([name, p]) => {
    const s = spaces[p.space]
    const c = centerOf(s)
    assert.ok(Math.abs(p.pos.x - c.x) < s.size.w / 2 && Math.abs(p.pos.z - c.z) < s.size.d / 2, `${name} is outside ${p.space}`)
  })
})

test('a pose replaces position, facing and time, and refuses the wrong space', () => {
  const g = { ...start(), holding: { id: 'stove', note: 'stove', progress: 1, time: 2.4 } }
  const p = posed(g, poses.bar!)
  assert.deepEqual([p.pos, p.facing, p.t, p.holding, p.story], [poses.bar!.pos, poses.bar!.facing, 0, undefined, g.story])
  assert.throws(() => posed(g, poses.letter!), /pose is for room/)
})

test('the skiff band poses put the same shot in each moral-weather band', () => {
  const g = { ...start(), space: 'flood' as const }
  const band = (name: string) => weather(posed(g, poses[name]!).story)
  assert.deepEqual([band('skiff'), band('skiff_dusk'), band('skiff_night')], ['clear', 'dusk', 'night'])
  assert.deepEqual(poses.skiff_dusk!.shot, poses.skiff!.shot)
  assert.deepEqual(poses.skiff_night!.shot, poses.skiff!.shot)
})

test('a capture pose stands the player still, whatever pace the live game had', () => {
  const walking = { ...start(), space: 'camp' as const, vel: { x: 1.4, z: 0 } }
  const p = posed(walking, poses.camp!)
  assert.deepEqual(p.vel, { x: 0, z: 0 })
  assert.equal(clipFor(playerMotion(p)), 'idle', 'the clip in the frame does not depend on how fast Owen was walking')
})

// The page as installProbe sees it: an app whose frames the test steps, a view that ignores shots, and main.ts's update,
// which places the rig once per space and turns the player's view to it.
const page = () => {
  const handlers: Record<string, (() => void)[]> = {}
  const app = {
    timeScale: 1,
    on: (e: string, f: () => void) => {
      handlers[e] = [...(handlers[e] ?? []), f]
    },
    once: (e: string, f: () => void) => {
      const once = (): void => {
        handlers[e] = (handlers[e] ?? []).filter((h) => h !== once)
        f()
      }
      app.on(e, once)
    },
    root: { findComponents: () => [], findByName: () => null },
  }
  const g = globalThis as unknown as Record<string, unknown>
  g.document = { head: { append: () => {} }, body: { dataset: {} }, createElement: () => ({}) }
  g.window = {}
  const view = { app, pose: () => {}, reset: () => {}, ready: () => Promise.resolve() } as unknown as View
  return { app, view, emit: (e: string) => [...(handlers[e] ?? [])].forEach((h) => h()) }
}

test("a capture before a space's first frame leaves the camera behind the player, not the pose (#420)", async () => {
  const { view, emit } = page()
  // The player has just walked into the Pan facing away from the pose's facing, and no frame has run there yet.
  const state: { g: Game; camera: Placed } = {
    g: { ...start(), space: 'pan', facing: Math.PI, view: Math.PI },
    camera: { rig: rigFor(Math.PI / 2, ARM.interior), key: 'bar|0' },
  }
  assert.notEqual(poses.pan.facing, Math.PI)
  installProbe(view, {
    get: () => state.g,
    set: (g) => {
      state.g = g
    },
    camera: {
      get: () => state.camera,
      set: (c) => {
        state.camera = c as Placed
      },
    },
  })
  const frame = (): void => {
    emit('frameupdate')
    state.camera = place(state.camera, state.g)
    state.g = { ...state.g, view: state.camera.rig.yaw }
    emit('frameend')
  }
  const run = async (p: Promise<void>): Promise<void> => {
    const done = { now: false }
    void p.then(() => {
      done.now = true
    })
    while (!done.now) {
      frame()
      await new Promise((r) => setImmediate(r))
    }
  }
  const probe = (globalThis as unknown as { window: { __prologue: { capture: (n: string) => Promise<void>; release: () => Promise<void> } } }).window.__prologue
  await run(probe.capture('pan'))
  await run(probe.release())
  frame()
  assert.equal(state.g.facing, Math.PI)
  assert.equal(state.g.view, Math.PI)
  assert.equal(state.camera.rig.yaw, Math.PI)
})

test('the brawl pose holds the Silver Pan at the barfight’s peak: all ten fighters in it, the same every time (#177)', () => {
  // `node src/cli.ts --choices 1,…,1` (19 ones) ends on a1_barfight, the Act 1 smoke's beat in the Pan.
  const pan = startFrom(`#path=${Array.from({ length: 19 }, () => 1).join(',')}`, '')
  assert.equal(pan.story.scene, 'a1_barfight')
  assert.equal(pan.brawl, undefined, 'the beat is before the shove')
  const p = posed(pan, poses.brawl!)
  const b = p.brawl!
  assert.ok(b, 'the pose puts the fight on')
  assert.equal(b.fight.fighters.length, 10)
  assert.deepEqual(b.fight.fighters.filter((x) => x.stance === 'seated').map((x) => x.id), [], 'every man in the bar is in it')
  assert.equal(wade(b).stance, 'up', 'Wade on his feet')
  assert.deepEqual([p.pos, p.facing], [wade(b).pos, wade(b).facing], 'the player stands where the fight has Wade')
  assert.deepEqual(posed(pan, poses.brawl!), p, 'the same frame every time')
  assert.deepEqual(posed(pan, poses.pan!).brawl, undefined, 'the Pan’s own pose stays before the shove')
})

test('capture waits for view.ready() before rendering its settled frames so async prop meshes and textures cannot race the shot', async () => {
  const { view, emit } = page()
  let resolveReady!: () => void
  const gate = new Promise<void>((r) => {
    resolveReady = r
  })
  let readyCalls = 0
  let framesAfterReady = 0
  let readyDone = false
  const gatedView = {
    ...view,
    ready: async () => {
      readyCalls += 1
      await gate
      readyDone = true
    },
  } as unknown as View

  const state: { g: Game; camera: Placed } = {
    g: { ...start(), space: 'downtown' },
    camera: { rig: rigFor(0, ARM.interior), key: 'downtown|0' },
  }
  installProbe(gatedView, {
    get: () => state.g,
    set: (g) => {
      state.g = g
    },
    camera: {
      get: () => state.camera,
      set: (c) => {
        state.camera = c as Placed
      },
    },
  })
  const probe = (globalThis as unknown as { window: { __prologue: { capture: (n: string) => Promise<void> } } }).window.__prologue
  let captured = false
  const pending = probe.capture('downtown').then(() => {
    captured = true
  })

  const step = async (): Promise<void> => {
    emit('frameupdate')
    emit('frameend')
    if (readyDone) framesAfterReady += 1
    await new Promise((r) => setImmediate(r))
  }

  for (let i = 0; i < 5; i++) await step()
  assert.equal(readyCalls, 1, 'capture asks view.ready() after the rebuild frame')
  assert.equal(captured, false, 'capture does not resolve while async prop meshes or textures are still loading')

  resolveReady()
  await new Promise((r) => setImmediate(r))
  while (!captured) await step()
  await pending
  assert.ok(framesAfterReady >= 2, `expected at least 2 frames after ready() settled, got ${framesAfterReady}`)
})

test('holding capture across bands at a3_hangar freezes Mama’s letter in its space until release (#576)', async () => {
  const { app, view, emit } = page()
  const path = ACT2_PATH.split(',').map(Number)
  while (replay(path).at(-1)!.scene !== 'a3_curly') path.push(1)
  let curly = startFrom(`#path=${path.join(',')}`, '')
  for (let n = 0; distance(curly.pos, CABIN_SPOT) > CABIN_SPOT.r * 0.75 && n < 30 * 30; n++) {
    curly = tick(curly, { dir: sub(CABIN_SPOT, curly.pos), hold: false }, 1 / 30)
  }
  curly = tick(curly, { ...still, view: angleTo(curly.pos, CABIN_SPOT) }, 1 / 30)
  const writing = press(skipActiveCutscene(interact(curly)), 'note:continue')
  assert.equal(writing.story.scene, 'a3_hangar')
  assert.equal(writing.space, 'huntingCabin')
  assert.ok(writing.home?.writing)

  const state: { g: Game; camera: Placed; pace: number } = {
    g: writing,
    camera: { rig: rigFor(0, ARM.interior), key: 'huntingCabin|0' },
    pace: 4,
  }
  installProbe(view, {
    get: () => state.g,
    set: (g) => {
      state.g = g
    },
    camera: {
      get: () => state.camera,
      set: (c) => {
        state.camera = c as Placed
      },
    },
  })
  const frame = (): void => {
    emit('frameupdate')
    const dt = 0.1 * app.timeScale
    state.g = stepAtPace(state.g, state.pace, (g) => tick(g, still, dt))
    emit('frameend')
  }
  const run = async (p: Promise<void>): Promise<void> => {
    const done = { now: false }
    void p.then(() => {
      done.now = true
    })
    while (!done.now) {
      frame()
      await new Promise((r) => setImmediate(r))
    }
  }
  const probe = (globalThis as unknown as {
    window: { __prologue: { capture: (n: string, at?: string, heat?: number) => Promise<void>; release: () => Promise<void> } }
  }).window.__prologue

  // Freeze pace and capture all three bands without releasing in between: timed progression must not leave huntingCabin.
  state.pace = 0
  const heats: number[] = []
  for (const [name, heat] of [['a3_hangar', 0], ['a3_hangar_dusk', 2], ['a3_hangar_night', 4]] as const) {
    await run(probe.capture(name, 'huntingCabin', heat))
    heats.push(state.g.story.heat)
  }
  assert.deepEqual(heats, [0, 2, 4])
  await run(probe.release())
  assert.equal(state.g.space, 'huntingCabin', 'release restores the saved huntingCabin state while pace is still 0')

  // Restoring pace lets Mama’s letter finish and enter Curly’s hangar.
  state.pace = 4
  for (let i = 0; i < 5; i++) frame()
  assert.equal(state.g.space, 'curlysHangar')
})

test('posed and visit clear any active cutscene so static baselines and probe-visited spaces do not inherit actor tracks (#587)', async () => {
  const intro = start()
  assert.equal(intro.cutscene?.id, 'p_bar_intro')
  const captured = posed(intro, poses.bar!)
  assert.equal(captured.cutscene, undefined, 'posed clears an active cutscene before capturing a static baseline')

  const { view, emit } = page()
  const state: { g: Game; camera: Placed } = {
    g: intro,
    camera: { rig: rigFor(0, ARM.interior), key: 'bar|0' },
  }
  installProbe(view, {
    get: () => state.g,
    set: (g) => {
      state.g = g
    },
    camera: {
      get: () => state.camera,
      set: (c) => {
        state.camera = c as Placed
      },
    },
  })
  const probe = (globalThis as unknown as { window: { __prologue: { visit: (at: string) => Promise<void> } } }).window.__prologue
  const pending = probe.visit('hotelBar')
  emit('frameend')
  await pending
  assert.equal(state.g.space, 'hotelBar')
  assert.equal(state.g.cutscene, undefined, 'visit clears p_bar_intro so Owen does not walk through hotelBar')
})
