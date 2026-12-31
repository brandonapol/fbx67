import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  CACHE_BOX,
  CAMP_DENSITY_RADIUS,
  CAMP_DRESSING,
  DRESSING_KINDS,
  FIRE_RING,
  FIRE_SEAT,
  MARKER,
  STOVE,
  CACHE,
  TENT,
  camp,
  hidePose,
  isCover,
} from './camp.ts'
import { CREEK_NEAR, SPRUCE_IN_CAMP } from './campGround.ts'
import { JOG_SPEED, WALK_SPEED, clipIds, clipUrl } from './cast.ts'
import type { ClipId } from './cast.ts'
import { ALARM_GLANCE, BEATS, CURLY_AT, LOOK_FROM, beatStart, calm, curlyCampAnim, curlyFirePose, curlyPose, listen } from './curly.ts'
import { flyNorth, holdWhenSafe, routes, talk, toBed, toRoom, walk, walkLeg, writeLetter } from './drive.ts'
import { HUB, SEASON as CAMP_WINTER, SPAWN as WINTER_SPAWN, WAYS } from './owensCamp.ts'
import { curlyNow, playerClip, playerMotion, start } from './prologue.ts'
import { buildPlantGeometry, buildSnowFields, buildSurfaceFields, glossFromField, normalFromHeight, terrainMaterialSpec } from './campView.ts'
import type { Vec } from './world.ts'
import { distance, hits, vec } from './world.ts'

const distToSegment = (p: Vec, a: Vec, b: Vec): number => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len2 = dx * dx + dz * dz
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t))
}

const circleUnionArea = (a: Vec, b: Vec, r: number): number => {
  const d = distance(a, b)
  const one = Math.PI * r * r
  if (d >= 2 * r) return 2 * one
  if (d <= 0) return one
  const overlap = 2 * r * r * Math.acos(d / (2 * r)) - (d / 2) * Math.sqrt(4 * r * r - d * d)
  return 2 * one - overlap
}

test('camp dressing meets >= 1 prop/m² within 6 m of the cook tent and fire pit, and stays clustered inside 6 m', () => {
  const tentCenter = vec(TENT.x, TENT.z)
  const circleArea = Math.PI * CAMP_DENSITY_RADIUS * CAMP_DENSITY_RADIUS
  const unionArea = circleUnionArea(tentCenter, FIRE_RING, CAMP_DENSITY_RADIUS)

  const nearTent = CAMP_DRESSING.filter((p) => distance(p.at, tentCenter) <= CAMP_DENSITY_RADIUS)
  const nearFire = CAMP_DRESSING.filter((p) => distance(p.at, FIRE_RING) <= CAMP_DENSITY_RADIUS)

  assert.ok(nearTent.length / circleArea >= 1.0, `tent density ${(nearTent.length / circleArea).toFixed(2)} prop/m² < 1.0`)
  assert.ok(nearFire.length / circleArea >= 1.0, `fire density ${(nearFire.length / circleArea).toFixed(2)} prop/m² < 1.0`)
  assert.ok(
    CAMP_DRESSING.length / unionArea >= 1.0,
    `combined 6 m camp density ${(CAMP_DRESSING.length / unionArea).toFixed(2)} prop/m² < 1.0`,
  )

  for (const p of CAMP_DRESSING) {
    assert.ok(
      distance(p.at, tentCenter) <= CAMP_DENSITY_RADIUS || distance(p.at, FIRE_RING) <= CAMP_DENSITY_RADIUS,
      `${p.kind} at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)} sits beyond 6 m of tent and fire`,
    )
    assert.ok(p.size >= 0.15, `${p.kind} size ${p.size.toFixed(2)} m < 0.15 m`)
  }

  for (const kind of DRESSING_KINDS) {
    assert.ok(
      CAMP_DRESSING.some((p) => p.kind === kind),
      `camp dressing includes ${kind}`,
    )
  }
})

test('camp dressing stays clear of hide spots, walk paths, structures, spruce, creek and Curly sightlines', () => {
  const prologueSegments: (readonly [Vec, Vec])[] = []
  for (const pts of Object.values(routes)) {
    const full = [camp.spawn, ...pts.map(([x, z]) => vec(x, z))]
    for (let i = 1; i < full.length; i++) prologueSegments.push([full[i - 1]!, full[i]!])
  }
  const winterSegments: (readonly [Vec, Vec])[] = [[WINTER_SPAWN, HUB]]
  for (const way of Object.values(WAYS)) {
    const full = [HUB, ...way]
    for (let i = 1; i < full.length; i++) winterSegments.push([full[i - 1]!, full[i]!])
  }
  const allWalks = [...prologueSegments, ...winterSegments]
  const sightlines: readonly (readonly [Vec, Vec])[] = [
    [CURLY_AT, STOVE],
    [CURLY_AT, CACHE],
    [CURLY_AT, MARKER],
  ]

  const tentBox = { x: TENT.x, z: TENT.z, w: TENT.w, d: TENT.d }
  const cacheBox = { x: CACHE_BOX.x, z: CACHE_BOX.z, w: CACHE_BOX.w, d: CACHE_BOX.d }

  for (const p of CAMP_DRESSING) {
    assert.ok(!hits(p.at, tentBox, 0.25), `${p.kind} overlaps tent at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)}`)
    assert.ok(!hits(p.at, cacheBox, 0.25), `${p.kind} overlaps cache at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)}`)
    assert.ok(distance(p.at, FIRE_RING) >= 0.8, `${p.kind} inside fire ring`)
    assert.ok(p.at.z < CREEK_NEAR - 0.5, `${p.kind} in creek at z=${p.at.z.toFixed(2)}`)

    for (const s of camp.spots) {
      assert.ok(distance(p.at, s) >= s.r + 0.2, `${p.kind} crowds ${s.id} spot`)
    }
    for (const tree of SPRUCE_IN_CAMP) {
      assert.ok(distance(p.at, tree) >= 0.9, `${p.kind} overlaps spruce`)
    }
    for (const [a, b] of allWalks) {
      assert.ok(distToSegment(p.at, a, b) >= 0.85, `${p.kind} at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)} crowds walk path`)
    }
    if (p.kind === 'drum' || p.kind === 'stake') {
      for (const [a, b] of sightlines) {
        assert.ok(distToSegment(p.at, a, b) >= 0.75, `tall ${p.kind} intrudes on Curly sightline`)
      }
    }
  }
})

test('procedural camp PBR normal and roughness maps have non-flat variation and respect the roughness floor', () => {
  const n = 64
  const { height, smooth } = buildSurfaceFields(n)
  const normal = normalFromHeight(height, n, 1.8)
  const gloss = glossFromField(smooth, n, 0.35, 0.85)

  let minNx = 255
  let maxNx = 0
  let minNz = 255
  let minG = 255
  let maxG = 0
  for (let k = 0; k < n * n; k++) {
    const o = k * 4
    minNx = Math.min(minNx, normal[o]!)
    maxNx = Math.max(maxNx, normal[o]!)
    minNz = Math.min(minNz, normal[o + 2]!)
    minG = Math.min(minG, gloss[o + 1]!)
    maxG = Math.max(maxG, gloss[o + 1]!)
  }

  assert.ok(maxNx - minNx >= 12, `normal map x-variation too flat: ${minNx}..${maxNx}`)
  assert.ok(minNz > 128, `tangent-space normal z must stay positive (min ${minNz})`)
  assert.ok(maxG - minG >= 40, `gloss/roughness variation too flat: ${minG}..${maxG}`)
  // Effective gloss for matte camp materials (base gloss 0.34 * max glossMap 0.85 <= 0.29 => roughness >= 0.71 >= 0.3).
  assert.ok((maxG / 255) * 0.34 <= 0.7, 'matte camp materials never drop below 0.3 roughness')
})

const atCamp = () => flyNorth(walkLeg(toBed(writeLetter(toRoom(talk(start(), 'texas'))))))

test('Curly selects grounded clips across Prologue camp states (idle, patrol, swat, look, alarm, talk, fire) and respects reduced motion', () => {
  const campGame = atCamp()

  // Routine idle/work, patrol walk, swat, glance, and look/smoke beats.
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('refuel') + 0.5 })).clip, 'idle')
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('toFloat') + 0.2 })).clip, 'walk')
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('floats') + 0.2 })).clip, 'idle')
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('toTail') + 0.2 })).clip, 'walk')
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('toCans') + 0.2 })).clip, 'walk')
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('swat') + 0.2 })).clip, 'wave')
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: LOOK_FROM + 1.0 })).clip, 'drink')

  // Reduced motion softens the mosquito swat to idle without slowing his patrol walk stride.
  assert.equal(curlyCampAnim(curlyNow({ ...campGame, t: beatStart('swat') + 0.2 }), true).clip, 'idle')
  const walkAnim = curlyCampAnim(curlyNow({ ...campGame, t: beatStart('toFloat') + 0.2 }), true)
  assert.equal(walkAnim.clip, 'walk')
  assert.equal(walkAnim.rate, 1)

  // Alarmed by a noise: idles while turning and scanning.
  const alarmed = listen(calm, 1, { pos: vec(2, 0), vel: vec(JOG_SPEED, 0), surface: 'gravel' })
  assert.equal(curlyCampAnim(curlyPose(alarmed, 1 + ALARM_GLANCE / 2)).clip, 'idle')
  assert.equal(curlyCampAnim(curlyPose(alarmed, 1 + ALARM_GLANCE + 0.5)).clip, 'idle')

  // Caught Owen hiding or conversing while standing: plays talk.
  assert.equal(curlyCampAnim(curlyPose({ ...calm, caught: 0.2 }, 1, vec(1, 0))).clip, 'talk')
  const talkingPanel = { kind: 'talk' as const, title: 'Curly', text: 'Ready?', buttons: [] }
  assert.equal(
    curlyCampAnim(curlyNow({ ...campGame, pos: vec(CURLY_AT.x + 1.5, CURLY_AT.z), t: 0.5, panel: talkingPanel })).clip,
    'talk',
  )

  // After Owen hides the notes, Curly rests seated by the fire ring (sitDrink / sit), never watching for stealth.
  const hidden = holdWhenSafe(walk(campGame, routes.stove))
  const fireSip = curlyNow({ ...hidden, t: 1.0, pos: vec(6, 0) })
  const fireRest = curlyNow({ ...hidden, t: 6.0, pos: vec(6, 0) })
  assert.equal(fireSip.beat, 'fire')
  assert.deepEqual(fireSip.at, FIRE_SEAT)
  assert.equal(fireSip.eyes, false)
  assert.equal(curlyCampAnim(fireSip).clip, 'sitDrink')
  assert.equal(curlyCampAnim(fireRest).clip, 'sit')
  assert.equal(curlyCampAnim(fireSip, true).clip, 'sit', 'reduced motion holds calm sit at the fire')
  assert.equal(curlyCampAnim(fireSip, true).rate, 0.6)

  // Walking near Curly at the fire turns his head toward Owen; seated conversation stays seated.
  const nearFire = curlyFirePose(1.0, FIRE_SEAT, Math.atan2(FIRE_RING.x - FIRE_SEAT.x, FIRE_RING.z - FIRE_SEAT.z), vec(FIRE_SEAT.x + 1.2, FIRE_SEAT.z - 1.5))
  assert.ok(Math.abs(nearFire.head) > 0.1, 'Curly turns his head toward Owen passing the fire')
  const fireTalk = curlyNow({ ...hidden, t: 1.0, pos: vec(FIRE_SEAT.x + 1, FIRE_SEAT.z), panel: talkingPanel })
  assert.equal(curlyCampAnim(fireTalk).clip, 'sit')
})

test('Owen selects grounded clips across Prologue camp states (idle, walk, sneak, jog, hide, talk) and respects reduced motion', () => {
  const campGame = atCamp()
  const openGravel = vec(-6.0, 2.0)
  const inWillow = vec(-2.6, 1.8)
  const inTussock = vec(0.0, -6.0)
  assert.equal(isCover(openGravel), false)
  assert.equal(isCover(inWillow), true)
  assert.equal(isCover(inTussock), true)
  assert.equal(isCover(STOVE), true)

  // Standing still on open gravel -> idle.
  const idleState = { ...campGame, pos: openGravel, vel: vec(0, 0), t: beatStart('refuel') + 0.5 }
  assert.equal(playerClip(idleState).clip, 'idle')
  assert.equal(playerClip(idleState, true).rate, 0.6)

  // Walking on open gravel while Curly's back is turned -> walk.
  const openWalk = { ...idleState, vel: vec(WALK_SPEED, 0) }
  assert.equal(playerMotion(openWalk).sneaking, false)
  assert.equal(playerClip(openWalk).clip, 'walk')
  assert.equal(playerClip(openWalk, true).rate, 1, 'reduced motion does not slow walking stride')

  // Moving in willow or tussock cover, or near a hide spot -> sneak.
  assert.equal(playerClip({ ...openWalk, pos: inWillow }).clip, 'sneak')
  assert.equal(playerClip({ ...openWalk, pos: inTussock }).clip, 'sneak')
  assert.equal(playerClip({ ...openWalk, pos: vec(STOVE.x, STOVE.z + 1.0) }).clip, 'sneak')

  // Moving on open gravel while Curly is glancing, looking, or alarmed -> sneak.
  assert.equal(playerClip({ ...openWalk, t: beatStart('glance') + 0.2 }).clip, 'sneak')
  assert.equal(playerClip({ ...openWalk, t: LOOK_FROM + 0.5 }).clip, 'sneak')
  const alarmed = listen(calm, 1, { pos: vec(2, 0), vel: vec(JOG_SPEED, 0), surface: 'gravel' })
  assert.equal(playerClip({ ...openWalk, t: 1.5, watch: alarmed }).clip, 'sneak')

  // Jogging outdoors -> jog.
  assert.equal(playerClip({ ...openWalk, vel: vec(JOG_SPEED, 0) }).clip, 'jog')

  // After hiding the notes, Owen walks normally even through cover.
  const hidden = holdWhenSafe(walk(campGame, routes.stove))
  assert.equal(playerClip({ ...hidden, pos: inWillow, vel: vec(WALK_SPEED, 0) }).clip, 'walk')

  // Hiding poses: stove (sneak), cache climb (walk) & hatch (talk / idle reduced), marker (sneak).
  assert.equal(hidePose('stove', 0.5).clip, 'sneak')
  assert.equal(hidePose('cache', 0.2).clip, 'walk')
  assert.equal(hidePose('cache', 0.5, false).clip, 'talk')
  assert.equal(hidePose('cache', 0.5, true).clip, 'idle')
  assert.equal(hidePose('marker', 0.5).clip, 'sneak')
  assert.ok(hidePose('stove', 0.5, true).rate < hidePose('stove', 0.5, false).rate)

  // Conversing with Curly at camp -> talk.
  const talkingPanel = { kind: 'talk' as const, title: 'Curly', text: 'Ready?', buttons: [] }
  const conversing = { ...campGame, pos: vec(CURLY_AT.x + 1.5, CURLY_AT.z), vel: vec(0, 0), t: 0.5, panel: talkingPanel }
  assert.equal(playerClip(conversing).clip, 'talk')
})

test('every survey camp clip referenced for Curly and Owen exists in characters.json and on disk', () => {
  const manifest = JSON.parse(readFileSync(new URL('../assets/characters.json', import.meta.url), 'utf8')) as {
    characters: Record<string, unknown>
    clips: Record<string, unknown>
  }
  const publicDir = new URL('../public/', import.meta.url)

  const curlyClips = new Set<ClipId>()
  for (const beat of BEATS) {
    const pose = curlyPose(calm, beatStart(beat.id) + beat.time * 0.5)
    curlyClips.add(curlyCampAnim(pose, false).clip)
    curlyClips.add(curlyCampAnim(pose, true).clip)
  }
  curlyClips.add(curlyCampAnim(curlyPose({ ...calm, caught: 0.1 }, 1, vec(0, 0))).clip)
  curlyClips.add(curlyCampAnim(curlyFirePose(1, FIRE_SEAT, 0), false).clip)
  curlyClips.add(curlyCampAnim(curlyFirePose(6, FIRE_SEAT, 0), false).clip)
  curlyClips.add(curlyCampAnim(curlyFirePose(1, FIRE_SEAT, 0), true).clip)

  const owenClips = new Set<ClipId>(['idle', 'walk', 'sneak', 'jog', 'talk', 'sit'])
  for (const spot of ['stove', 'cache', 'marker'] as const) {
    for (const k of [0.1, 0.5, 0.9]) {
      owenClips.add(hidePose(spot, k, false).clip)
      owenClips.add(hidePose(spot, k, true).clip)
    }
  }

  const checkAll = (who: 'curly' | 'owen', clips: ReadonlySet<ClipId>): void => {
    assert.ok(who in manifest.characters, `${who} in characters.json`)
    for (const clip of clips) {
      assert.ok((clipIds as readonly string[]).includes(clip), `${who} clip "${clip}" in clipIds`)
      assert.ok(clip in manifest.clips, `${who} clip "${clip}" in characters.json`)
      const file = new URL(clipUrl('/', who, clip).replace(/^\//, ''), publicDir)
      assert.ok(existsSync(file), `${who} clip file missing: ${file.pathname}`)
    }
  }

  checkAll('curly', curlyClips)
  checkAll('owen', owenClips)
})

// #547: winter camp snow must not bind summer cobble maps, must keep matte roughness >= 0.80,
// and winter spruce must carry snow-loaded upper bough caps.
test('winter camp terrain selects wind-drifted snow maps with matte roughness >= 0.80 instead of summer cobbles', () => {
  const summer = terrainMaterialSpec()
  const winter = terrainMaterialSpec(CAMP_WINTER)
  assert.equal(summer.kind, 'cobble')
  assert.equal(winter.kind, 'snow')
  assert.ok(winter.bumpiness < summer.bumpiness, 'snow drift ripples are gentler than cobble stone relief')
  assert.ok(1 - winter.gloss >= 0.8, `base winter snow roughness ${(1 - winter.gloss).toFixed(2)} < 0.80`)

  const n = 64
  const { albedo, height, smooth } = buildSnowFields(n)
  const normal = normalFromHeight(height, n, 0.9)
  const gloss = glossFromField(smooth, n, winter.glossRange[0], winter.glossRange[1])

  let minAlbedo = 255
  let minNx = 255
  let maxNx = 0
  let minNz = 255
  let maxG = 0
  let minG = 255
  for (let k = 0; k < n * n; k++) {
    const o = k * 4
    minAlbedo = Math.min(minAlbedo, albedo[o]!, albedo[o + 1]!, albedo[o + 2]!)
    minNx = Math.min(minNx, normal[o]!)
    maxNx = Math.max(maxNx, normal[o]!)
    minNz = Math.min(minNz, normal[o + 2]!)
    minG = Math.min(minG, gloss[o + 1]!)
    maxG = Math.max(maxG, gloss[o + 1]!)
  }

  assert.ok(minAlbedo >= 220, `snow albedo has dark crack-like texels (min ${minAlbedo})`)
  assert.ok(maxNx - minNx >= 4, `snow normal map drift ripples too flat: ${minNx}..${maxNx}`)
  assert.ok(minNz > 128, `snow tangent-space normal z must stay positive (min ${minNz})`)
  assert.ok(maxG - minG >= 40, `snow gloss map needs matte/sparkle breakup (${minG}..${maxG})`)
  const minRoughness = 1 - (maxG / 255) * winter.gloss
  assert.ok(minRoughness >= 0.8, `winter snow effective roughness ${minRoughness.toFixed(3)} < 0.80`)
})

test('winter spruce geometry adds snow-loaded bough caps over summer bare spruce', () => {
  const summer = buildPlantGeometry('spruce')
  const winter = buildPlantGeometry('spruce', CAMP_WINTER)

  assert.ok(winter.positions.length > summer.positions.length, 'winter spruce includes extra bough snow-cap geometry')

  const brightCount = (colors: readonly number[]): number => {
    let count = 0
    for (let i = 0; i < colors.length; i += 4) {
      if (colors[i]! > 0.5 && colors[i + 1]! > 0.5 && colors[i + 2]! > 0.5) count++
    }
    return count
  }

  assert.equal(brightCount(summer.colors), 0, 'summer spruce has no snow-bright vertices')
  assert.ok(brightCount(winter.colors) > 0, 'winter spruce carries bright snow-loaded upper boughs')
})
