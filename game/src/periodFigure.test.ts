import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import { lookOf, poses, slots, wants } from './ambient.ts'
import { buildCrowd, disposeCrowd, stanceOf, syncCrowd } from './crowdView.ts'
import { crowdIn } from './crowd.ts'
import { headless } from './headless.ts'
import { spaces } from './levels.ts'
import { OFFICER, OFFICER_LOOK } from './officerStop.ts'
import type { Look } from './periodFigure.ts'
import { MAX_SATURATION, ROUGHNESS, STANDING, figureMaterial, partsOf, shapeOf, wears, worn } from './periodFigure.ts'
import { startFrom } from './start.ts'

// The townspeople with no model (#550): 1967 figures, not capsules.

const { app, device } = headless()
after(() => app.destroy())

const everyone: readonly (readonly [string, Look])[] = [
  ...[...new Set(slots.map((s) => s.id)), 'landlady', 'paperKid', 'daughter', 'cook', 'preacher'].map((id) => [id, lookOf(id)] as const),
  ...Object.values(spaces).flatMap((s) => s.figures.flatMap((f) => (f.cast === undefined ? [[f.id, f] as const] : []))),
]

test('everyone has boots, legs, a coat, a collar, arms, hands, a neck and a head, and something on it', () => {
  everyone.forEach(([id, look]) => {
    const names = partsOf(id, look).map((p) => p.name)
    ;['coat', 'collar', 'neck', 'head'].forEach((n) => assert.ok(names.includes(n), `${id}: ${n}`))
    ;['Thigh', 'Shin', 'Boot', 'UpperArm', 'Forearm', 'Hand'].forEach((n) => assert.ok(names.includes(`left${n}`) && names.includes(`right${n}`), `${id}: ${n}`))
    assert.ok(names.includes('hair') || names.includes('hood'), id)
  })
  const wearing = (id: string): readonly string[] => partsOf(id, lookOf(id)).map((p) => p.name)
  assert.ok(wearing('preacher').includes('brim') && wearing('cabbie').includes('visor') && wearing('mother').includes('knot'), 'a fedora, a cap, a headscarf')
})

test('everyone the wardrobe names is someone in the game, so nobody goes without their hat', () => {
  const known = new Set([...Object.keys(wants), ...Object.values(spaces).flatMap((s) => s.figures.map((f) => f.id)), 'lab-clerk', 'lab-airman', 'lab-sergeant', 'lab-duty'])
  assert.deepEqual(Object.keys(wears).filter((id) => !known.has(id)), [])
  assert.ok(partsOf(OFFICER, { coat: '#1f2740', skin: '#c99b7a', hair: '#2e241c', height: OFFICER_LOOK.height }).some((p) => p.name === 'visor'), 'the officer has his cap')
})

test('wool and canvas are matte and muted', () => {
  assert.ok(ROUGHNESS >= 0.72)
  const m = figureMaterial()
  assert.ok(Math.abs(1 - m.gloss - ROUGHNESS) < 1e-9)
  assert.ok(MAX_SATURATION < 0.65)
  everyone.forEach(([id, look]) =>
    partsOf(id, look).forEach(({ name, color }) => {
      const [hi, lo] = [Math.max(...color), Math.min(...color)]
      assert.ok(hi === 0 || (hi - lo) / hi <= MAX_SATURATION + 1e-9, `${id}: ${name}`)
    }),
  )
  assert.deepEqual(worn('#ff0000').map((c) => +c.toFixed(3)), [1, 0.4, 0.4])
})

test('each part faces outward, and a figure stays under 1,500 triangles', () => {
  everyone.forEach(([id, look]) => {
    const parts = partsOf(id, look)
    assert.ok(shapeOf(parts).indices.length / 3 < 1500, id)
    parts.forEach((p) => {
      const { positions, indices } = shapeOf([p])
      const v = (i: number): pc.Vec3 => new pc.Vec3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
      let volume = 0
      for (let i = 0; i < indices.length; i += 3) volume += v(indices[i]!).dot(new pc.Vec3().cross(v(indices[i + 1]!), v(indices[i + 2]!)))
      assert.ok(volume > 0, `${id}: ${p.name}`)
    })
  })
})

const reach = (look: Look, stance: Parameters<typeof partsOf>[2]) => {
  const { positions } = shapeOf(partsOf('regular', look, stance))
  const axis = (k: number): readonly number[] => positions.filter((_, i) => i % 3 === k)
  return { top: Math.max(...axis(1)), low: Math.min(...axis(1)), ahead: Math.max(...axis(2)) }
}

test('seated, they are lower, knees ahead, and never through the floor', () => {
  const look = lookOf('miner')
  const stand = reach(look, STANDING)
  ;[0, 0.34, 0.45, 0.73].forEach((seat) => {
    const sit = reach(look, { sit: true, seat })
    assert.ok(sit.top < stand.top && sit.ahead > stand.ahead + 0.2, `seat ${seat}`)
    assert.ok(sit.low > -0.03, `seat ${seat}: ${sit.low}`)
  })
})

test('the crowd is drawn as those figures: a few meshes each, heads that turn and legs that walk', () => {
  const g = startFrom('#path=', '?space=downtown')
  const here = crowdIn(g.story, g.space, g.t)
  const root = new pc.Entity('root')
  const box = (parent: pc.Entity): pc.Entity => {
    const e = new pc.Entity('box')
    parent.addChild(e)
    return e
  }
  const c = buildCrowd(root, g, box, device)
  assert.equal(c.people.size, here.length)
  here.forEach((p) => {
    const m = c.people.get(p.who)!
    const drawn = m.whole.findComponents('render') as pc.RenderComponent[]
    assert.ok(drawn.length >= 2 && drawn.length <= 4 && drawn.every((r) => r.type === 'asset'), p.who)
    assert.equal(m.legs.length, p.speed > 0 ? 2 : 0)
  })
  syncCrowd(c, g, 1 / 60)
  disposeCrowd(c)
})

test('a sitter in the crowd sits: on the seat there is, or on a stool', () => {
  const g = startFrom('', '')
  poses(g.story, 7, 0).forEach((p) => assert.equal(stanceOf(p).sit, p.activity.startsWith('sit'), p.who))
  const stool = stanceOf({ who: 'miner', slot: 'silverPan.end', space: 'bar', at: { x: 1.5, z: -2.35 }, yaw: 0, activity: 'sit', speed: 0 })
  assert.ok(stool.sit && stool.seat === 0.7)
})
