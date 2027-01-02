import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spaces } from './levels.ts'
import { ARM, CEILING, EYE, armFor, blocks, follow, pivot, reach, rigFor, wanted } from './camera.ts'
import { poses } from './probe.ts'
import { DORM, HANGAR, LAB, SQUADRON } from './eielson.ts'
import {
  CUTAWAY_MARGIN,
  beamBoxes,
  ceilingHeightAt,
  ceilingPeakY,
  ceilingVisible,
  ceilingsFor,
  pitchedMeshData,
} from './ceilings.ts'

const luma = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const saturation = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

test('every interior: true space has an overhead ceiling or pitched roof above camera.CEILING (#543)', () => {
  const interiors = Object.values(spaces).filter((s) => s.interior)
  assert.ok(interiors.length >= 12)
  for (const s of interiors) {
    const cs = ceilingsFor(s.id)
    assert.ok(cs.length >= 1, `${s.id} has no ceiling`)
    for (const c of cs) {
      assert.ok(ceilingPeakY(c) >= 3.0, `${s.id} ceiling peak ${ceilingPeakY(c)} must be >= 3.0 m`)
      assert.ok(ceilingPeakY(c) > CEILING, `${s.id} ceiling peak must be above camera.CEILING (${CEILING} m)`)
      assert.ok(c.box.w >= s.size.w && c.box.d >= s.size.d, `${s.id} ceiling must span the room footprint`)
      assert.ok(c.roughness >= 0.7, `${s.id} ceiling roughness ${c.roughness} must be >= 0.7 (matte)`)
      assert.ok(luma(c.color) >= 16, `${s.id} ceiling luma must stay above shadow floor 16`)
      assert.ok(saturation(c.color) <= 0.7, `${s.id} ceiling saturation must stay muted (<= 70%)`)
    }
  }
})

test('helpTent has a pitched olive-canvas roof meeting its walls and ridge pole, with inward-facing triangles', () => {
  const cs = ceilingsFor('helpTent')
  assert.equal(cs.length, 1)
  const roof = cs[0]!
  assert.equal(roof.kind, 'pitched')
  assert.equal(roof.eaveY, 2.6, 'eaves meet the 2.6 m tent walls')
  assert.ok(roof.ridgeY >= 3.1 && roof.ridgeY <= 3.2, 'ridge meets the ridge pole at y = 3.1..3.2')
  assert.equal(ceilingHeightAt(roof, 0, 0), roof.ridgeY)
  assert.equal(ceilingHeightAt(roof, 0, roof.box.d / 2), roof.eaveY)
  assert.equal(ceilingHeightAt(roof, 0, -roof.box.d / 2), roof.eaveY)

  // Every triangle in the pitched roof mesh must wind inward and agree with its vertex normal.
  const { positions, normals, indices } = pitchedMeshData(roof)
  assert.equal(indices.length, 18, 'two sloped quads (12) + two gable triangles (6)')
  for (let i = 0; i < indices.length; i += 3) {
    const [ia, ib, ic] = [indices[i]!, indices[i + 1]!, indices[i + 2]!]
    const v = (idx: number) => [positions[idx * 3]!, positions[idx * 3 + 1]!, positions[idx * 3 + 2]!] as const
    const a = v(ia)
    const b = v(ib)
    const c = v(ic)
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const
    const cross = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ] as const
    const nx = normals[ia * 3]!
    const ny = normals[ia * 3 + 1]!
    const nz = normals[ia * 3 + 2]!
    const dot = cross[0] * nx + cross[1] * ny + cross[2] * nz
    assert.ok(dot > 0, `triangle ${i / 3} winding must agree with inward normal`)
    // Centroid vector toward tent center (0, 1.5, 0) must have positive dot with normal (inward-facing).
    const cx = (a[0] + b[0] + c[0]) / 3
    const cy = (a[1] + b[1] + c[1]) / 3
    const cz = (a[2] + b[2] + c[2]) / 3
    const inward = (0 - cx) * nx + (1.5 - cy) * ny + (0 - cz) * nz
    assert.ok(inward > 0, `triangle ${i / 3} must face inward into the tent`)
  }
})

test('eielson walkable indoor buildings each have a flat ceiling above camera.CEILING', () => {
  const cs = ceilingsFor('eielson')
  assert.equal(cs.length, 4)
  for (const rect of [DORM, SQUADRON, LAB, HANGAR]) {
    const cx = (rect[0] + rect[1]) / 2
    const cz = (rect[2] + rect[3]) / 2
    const match = cs.find((c) => Math.abs(c.box.x - cx) < 1e-6 && Math.abs(c.box.z - cz) < 1e-6)
    assert.ok(match, `missing Eielson ceiling at (${cx}, ${cz})`)
    assert.equal(match.kind, 'flat')
    assert.ok(match.y >= 3.0 && match.y > CEILING)
    assert.ok(match.roughness >= 0.7)
  }
})

test('flat ceiling rafters/beams sit strictly above camera.CEILING and inside the room footprint', () => {
  for (const s of Object.values(spaces)) {
    for (const c of ceilingsFor(s.id)) {
      if (c.kind !== 'flat') continue
      for (const b of beamBoxes(c)) {
        const bottom = b.y - b.h / 2
        const top = b.y + b.h / 2
        assert.ok(bottom > CEILING, `${s.id} beam bottom ${bottom} must clear camera.CEILING (${CEILING})`)
        assert.ok(Math.abs(top - c.y) < 1e-6, `${s.id} beam top must sit flush against ceiling`)
        assert.ok(luma(b.color) >= 16, `${s.id} beam color must stay above shadow floor 16`)
      }
    }
  }
})

test('ceilings are non-solid and preserve unobstructed camera reach at spawn in every interior space', () => {
  const interiors = Object.values(spaces).filter((s) => s.interior)
  for (const s of interiors) {
    // No ceiling geometry is in camera collision blocks (all solid blocks are walls/furniture/figures).
    const bs = blocks(s)
    for (const c of ceilingsFor(s.id)) {
      const peak = ceilingPeakY(c)
      assert.equal(
        bs.some((b) => b.y0 >= CEILING && b.box.w >= s.size.w * 0.9 && b.box.d >= s.size.d * 0.9),
        false,
        `${s.id} must not have a solid ceiling block`,
      )
      // At spawn, gameplay camera stays below the ceiling and sees it.
      const rig = rigFor(0, armFor(s))
      const { pose } = follow(rig, s, s.spawn, 0, { yaw: 0, pitch: 0 }, 1 / 30)
      assert.ok(pose.eye[1] <= CEILING, `${s.id} spawn camera eye.y ${pose.eye[1]} <= CEILING`)
      assert.ok(pose.eye[1] < ceilingHeightAt(c, pose.eye[0], pose.eye[2]) - CUTAWAY_MARGIN, `${s.id} spawn camera below ceiling`)
      assert.equal(ceilingVisible(c, pose.eye), true, `${s.id} spawn camera sees ceiling`)
      // Reach at spawn with level camera looking forward is unaffected by overhead ceiling.
      const from = pivot(s.spawn, 0, EYE)
      const aim = wanted({ ...rig, base: ARM.interior }, from)
      assert.ok(reach(from, aim, s, bs) > 0, `${s.id} spawn camera reach > 0 (peak ${peak})`)
    }
  }
})

test('no probe camera is blocked by an opaque ceiling: gameplay probes see ceilings, overhead probes cut away', () => {
  const overhead = new Set(['bar', 'round', 'pan', 'brawl', 'story', 'base', 'rashBarracks'])
  for (const [name, p] of Object.entries(poses)) {
    const cs = ceilingsFor(p.space)
    if (cs.length === 0) continue
    for (const c of cs) {
      const visible = ceilingVisible(c, p.shot.eye)
      if (overhead.has(name)) {
        assert.equal(visible, false, `overhead probe ${name} must cut away ${p.space} ceiling`)
      } else {
        assert.equal(visible, true, `indoor probe ${name} must render ${p.space} ceiling`)
        const h = ceilingHeightAt(c, p.shot.eye[0], p.shot.eye[2])
        assert.ok(p.shot.eye[1] < h - CUTAWAY_MARGIN, `indoor probe ${name} eye.y=${p.shot.eye[1]} must stay below ceiling (${h})`)
      }
    }
  }
})

// #642: barracks shares Eielson ceilings, its pendant sits cleanly at or below DORM y = 3.0, and post walls reach 3.0.
test('barracks has Eielson ceilings with pendant below y = 3.0 and post walls meet ceilings.post with zero sky gap (#642)', () => {
  const barracksCeilings = ceilingsFor('barracks')
  assert.deepEqual(barracksCeilings, ceilingsFor('eielson'))
  assert.equal(barracksCeilings.length, 4)

  const dormCeilingY = barracksCeilings[0]!.kind === 'flat' ? barracksCeilings[0]!.y : 0
  assert.equal(dormCeilingY, 3.0)
  const barracksPendantParts = spaces.barracks.props.filter(
    (p) => Math.abs(p.box.x - 86.0) < 1e-6 && Math.abs(p.box.z - -50.0) < 1e-6 && (p.y ?? 0) >= 2.0,
  )
  assert.ok(barracksPendantParts.length >= 4, 'barracks overhead pendant assembly exists')
  for (const p of barracksPendantParts) {
    const top = (p.y ?? 0) + p.h
    assert.ok(top <= dormCeilingY + 1e-6, `barracks pendant top ${top} must sit at or below DORM ceiling ${dormCeilingY}`)
  }

  const postCeiling = ceilingsFor('post')[0]!
  assert.equal(postCeiling.kind, 'flat')
  assert.equal(postCeiling.y, 3.0)
  const postWalls = spaces.post.props.filter((p) => p.solid && p.occludes && (p.box.w >= 6 || p.box.d >= 6))
  assert.equal(postWalls.length, 4, 'post has 4 perimeter walls')
  for (const w of postWalls) {
    assert.equal((w.y ?? 0) + w.h, postCeiling.y, 'post perimeter wall must meet ceilings.post with zero sky gap')
  }
})
