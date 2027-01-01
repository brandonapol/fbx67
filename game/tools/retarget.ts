import type { Document, Node } from '@gltf-transform/core'

// Moving a clip authored on one Meshy rig onto another (tools/characters.ts). The rigs share joint names but not rest
// poses: every joint sits a few degrees differently. Each target joint is made to turn from its own rest exactly as
// the source joint turns from its rest, measured in the world, which is the parent-space form
// q' = C·(q·inv(sb))·inv(C)·tb with C = inv(tp)·sp, sp and tp the two rigs' parent rest rotations in the world. The
// hips' translation moves by the ratio of the two rigs' leg lengths, then each frame is grounded: the hips move up or
// down so the lowest foot is as high off the floor as on the clip's own rig (docs/art/pipeline.md).

export type Quat = readonly [number, number, number, number]

export const qmul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]

export const qinv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]]

export const qnorm = (q: Quat): Quat => {
  const n = Math.hypot(q[0], q[1], q[2], q[3])
  return n > 0 ? [q[0] / n, q[1] / n, q[2] / n, q[3] / n] : [0, 0, 0, 1]
}

export const qslerp = (a: Quat, b: Quat, t: number): Quat => {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  const q: Quat = dot < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b
  dot = Math.min(1, Math.abs(dot))
  if (dot > 0.9995) {
    return qnorm([
      a[0] + t * (q[0] - a[0]),
      a[1] + t * (q[1] - a[1]),
      a[2] + t * (q[2] - a[2]),
      a[3] + t * (q[3] - a[3]),
    ])
  }
  const theta = Math.acos(dot)
  const s = Math.sin(theta)
  const wa = Math.sin((1 - t) * theta) / s
  const wb = Math.sin(t * theta) / s
  return [wa * a[0] + wb * q[0], wa * a[1] + wb * q[1], wa * a[2] + wb * q[2], wa * a[3] + wb * q[3]]
}

const IDENTITY: Quat = [0, 0, 0, 1]

type Vec3 = readonly [number, number, number]

const rotate = (q: Quat, v: Vec3): Vec3 => {
  const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), qinv(q))
  return [p[0], p[1], p[2]]
}

// A joint at rest, in its parent's space; the joints run parents first, the root's parent being the armature.
export type Joint = Readonly<{ name: string; parent?: string; t: Vec3; r: Quat }>

// A rig at rest: each joint's local rotation, the world rotation of its parent, the hips' rest position and the
// skeleton, for posing.
export type Rest = Readonly<{
  rotations: ReadonlyMap<string, Quat>
  parents: ReadonlyMap<string, Quat>
  hips: Vec3
  joints: readonly Joint[]
}>

// q is the source joint's animated local rotation; sb and tb the two joints' rest rotations; sp and tp their
// parents' rest rotations in the world.
export const retargetRotation = (q: Quat, sb: Quat, tb: Quat, sp: Quat, tp: Quat): Quat => {
  const c = qmul(qinv(tp), sp)
  return qmul(qmul(c, qmul(q, qinv(sb))), qmul(qinv(c), tb))
}

const rotationOf = (n: Node): Quat => n.getRotation() as unknown as Quat

const parentWorld = (n: Node): Quat => {
  const p = n.getParentNode()
  return p ? qmul(parentWorld(p), rotationOf(p)) : IDENTITY
}

const depth = (n: Node): number => {
  const p = n.getParentNode()
  return p ? 1 + depth(p) : 0
}

export const restOf = (doc: Document, rootName: string): Rest => {
  const joints = [...new Set(doc.getRoot().listSkins().flatMap((s) => s.listJoints()))].sort((a, b) => depth(a) - depth(b))
  const t = joints.find((n) => n.getName() === rootName)?.getTranslation()
  if (!t) throw new Error(`rig has no ${rootName} joint`)
  const names = new Set(joints.map((n) => n.getName()))
  const parentName = (n: Node): string | undefined => {
    const p = n.getParentNode()?.getName()
    return p !== undefined && names.has(p) ? p : undefined
  }
  return {
    rotations: new Map(joints.map((n) => [n.getName(), rotationOf(n)] as const)),
    parents: new Map(joints.map((n) => [n.getName(), parentWorld(n)] as const)),
    hips: [t[0], t[1], t[2]],
    joints: joints.map((n) => {
      const [x, y, z] = n.getTranslation()
      return { name: n.getName(), parent: parentName(n), t: [x, y, z], r: rotationOf(n) }
    }),
  }
}

// --- Grounding. Heights are in the armature's units, the same on every Meshy rig.

type Frame = ReadonlyMap<string, Readonly<{ t?: Vec3; r?: Quat }>>

const FEET = ['LeftToeBase', 'RightToeBase']

const lowestFoot = (rest: Rest, frame: Frame): number => {
  const world = new Map<string, Readonly<{ p: Vec3; r: Quat }>>()
  rest.joints.forEach((j) => {
    const parent = j.parent === undefined ? undefined : world.get(j.parent)
    const [t, r] = [frame.get(j.name)?.t ?? j.t, frame.get(j.name)?.r ?? j.r]
    if (!parent) return world.set(j.name, { p: t, r })
    const d = rotate(parent.r, t)
    world.set(j.name, { p: [parent.p[0] + d[0], parent.p[1] + d[1], parent.p[2] + d[2]], r: qmul(parent.r, r) })
  })
  const feet = FEET.flatMap((f) => world.get(f)?.p[1] ?? [])
  if (feet.length === 0) throw new Error(`rig has none of the foot joints ${FEET.join(', ')}`)
  return Math.min(...feet)
}

// The clip's poses, one per key. Meshy bakes every channel on the same keys; a clip that does not cannot be grounded.
const framesOf = (doc: Document): readonly Frame[] => {
  const channels = doc.getRoot().listAnimations().flatMap((a) => a.listChannels())
  const keys = channels.map((c) => Array.from((c.getSampler()?.getInput()?.getArray() ?? []) as ArrayLike<number>))
  if (keys.some((k) => k.length !== keys[0].length || k.some((t, i) => Math.abs(t - keys[0][i]) > 1e-6)))
    throw new Error('the clip\'s channels are not keyed on the same times, so it cannot be grounded')
  return (keys[0] ?? []).map((_, i) => {
    const frame = new Map<string, { t?: Vec3; r?: Quat }>()
    channels.forEach((c) => {
      const name = c.getTargetNode()?.getName() ?? ''
      const v = Array.from((c.getSampler()?.getOutput()?.getArray() ?? []) as ArrayLike<number>)
      const e = frame.get(name) ?? {}
      if (c.getTargetPath() === 'rotation') e.r = [v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]]
      if (c.getTargetPath() === 'translation') e.t = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]
      frame.set(name, e)
    })
    return frame
  })
}

// How far the lowest foot is above where it stands at rest, at each key of the clip, posed on this rig.
export const footHeights = (doc: Document, rest: Rest): readonly number[] => {
  const floor = lowestFoot(rest, new Map())
  return framesOf(doc).map((f) => lowestFoot(rest, f) - floor)
}

// Moves the hips up or down at each key so the lowest foot is `wanted` above where it stands at rest.
export const ground = (doc: Document, rest: Rest, wanted: readonly number[], rootName: string): Document => {
  const hips = doc.getRoot().listAnimations().flatMap((a) => a.listChannels()).find((c) => c.getTargetPath() === 'translation' && c.getTargetNode()?.getName() === rootName)
  const out = hips?.getSampler()?.getOutput()
  if (!out) throw new Error(`the clip does not move ${rootName}, so it cannot be grounded`)
  const now = footHeights(doc, rest)
  if (now.length !== wanted.length) throw new Error(`grounding ${now.length} keys to ${wanted.length} heights`)
  const values = Array.from(out.getArray() as ArrayLike<number>)
  out.setArray(new Float32Array(values.map((v, i) => (i % 3 === 1 ? v + wanted[(i - 1) / 3] - now[(i - 1) / 3] : v))))
  return doc
}

// How a clip meets the floor. 'still': standing in place, so the lowest toe is down at every key. 'gait': a toe lifts
// between steps (or both do, in flight), so the whole clip moves by one height that puts its lowest toe down. A seated
// clip has neither: its hips belong to the chair.
export type Stance = 'still' | 'gait'

// The lowest-foot heights to ground a clip to, from the heights its own rig has.
export const planted = (heights: readonly number[], stance?: Stance): readonly number[] => {
  if (stance === undefined) return heights
  const low = Math.min(...heights)
  return heights.map((h) => (stance === 'still' ? 0 : h - low))
}

// Both rigs must have the same joints: a joint only one has would play its rest pose, or not at all.
// Meshy 7 rigs add terminal leaf end-effectors (*_end / *_End) that carry no animation; ignore those on the target.
const isEndEffector = (name: string): boolean => /_end$/i.test(name)

export const checkJoints = (source: Rest, target: Rest, clip: string, who: string): void => {
  const notInTarget = [...source.rotations.keys()].filter((j) => !target.rotations.has(j))
  const notInSource = [...target.rotations.keys()].filter((j) => !source.rotations.has(j) && !isEndEffector(j))
  if (notInTarget.length + notInSource.length === 0) return
  throw new Error(`retargeting ${clip} onto ${who}: joints missing from ${who}: [${notInTarget.join(', ')}]; missing from the clip's rig: [${notInSource.join(', ')}]`)
}

// The hips rise and fall with the legs, so they move by the ratio of the rigs' rest hip heights, not overall heights.
export const legScale = (source: Rest, target: Rest): number => target.hips[1] / source.hips[1]

export const retarget = (doc: Document, source: Rest, target: Rest, scale: number, rootName: string): Document => {
  doc.getRoot().listAnimations().forEach((anim) =>
    anim.listChannels().forEach((c) => {
      const name = c.getTargetNode()?.getName() ?? ''
      const out = c.getSampler()?.getOutput()
      const arr = out?.getArray()
      if (!out || !arr) return
      const values = Array.from(arr as ArrayLike<number>)
      if (c.getTargetPath() === 'rotation') {
        const [sb, tb, sp, tp] = [source.rotations.get(name), target.rotations.get(name), source.parents.get(name), target.parents.get(name)]
        if (!sb || !tb || !sp || !tp) throw new Error(`a rotation channel targets ${name}, which is not a joint of both rigs`)
        const next = Array.from({ length: values.length / 4 }, (_, i) => retargetRotation(values.slice(i * 4, i * 4 + 4) as unknown as Quat, sb, tb, sp, tp)).flat()
        out.setArray(new Float32Array(next))
      }
      if (c.getTargetPath() === 'translation' && name === rootName) {
        out.setArray(new Float32Array(values.map((v, i) => target.hips[i % 3] + (v - source.hips[i % 3]) * scale)))
      }
    }),
  )
  return doc
}

// --- Cervical (neck + Head) bone mechanics.
// Meshy's generic clips often pitch `neck` backward (-27 deg) while pitching `Head` forward (+22 deg) in walk/jog
// (an S-curve gooseneck), or dump 50+ deg yaw / 30+ deg roll onto `Head` alone in idle/sneak, causing candy-wrapper
// neck collapse. Combining both joints' world deltas cancels opposite-sign bends, clamping enforces human cervical
// limits, a light 3-tap filter removes single-frame snaps, and splitting 40% neck / 60% Head keeps both joints bending
// smoothly together regardless of per-rig rest orientations (e.g. Wade's 90-degree Head rest pose).

const DEG = Math.PI / 180
const clampVal = (lo: number, hi: number, x: number): number => Math.min(hi, Math.max(lo, x))

// Extract intrinsic YXZ Euler angles (yaw about Y, pitch about X, roll about Z) from a unit quaternion, clamp to
// anatomical cervical limits, and reconstruct the unit quaternion. Extension (-X, tilting the head up to look forward
// while leaning over a table in sit or leaning into a jog/run) has a wider natural range (~45 deg) than flexion (+X,
// chin down, ~28 deg); symmetric +/-22 deg clamping forced seated/leaning heads down into the table (#581).
export const clampCervicalDelta = (
  q: Quat,
  maxPitchDeg = 28,
  maxYawDeg = 34,
  maxRollDeg = 22,
  minPitchDeg = -45,
): Quat => {
  const [x, y, z, w] = qnorm(q)
  const sinPitch = clampVal(-1, 1, 2 * (w * x - y * z))
  const pitch = clampVal(minPitchDeg * DEG, maxPitchDeg * DEG, Math.asin(sinPitch))
  const yaw = clampVal(
    -maxYawDeg * DEG,
    maxYawDeg * DEG,
    Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)),
  )
  const roll = clampVal(
    -maxRollDeg * DEG,
    maxRollDeg * DEG,
    Math.atan2(2 * (w * z + x * y), 1 - 2 * (x * x + z * z)),
  )
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2)
  const cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2)
  const cz = Math.cos(roll / 2), sz = Math.sin(roll / 2)
  // q = qy * qx * qz
  return qnorm(qmul(qmul([0, sy, 0, cy], [sx, 0, 0, cx]), [0, 0, sz, cz]))
}

// Combines, clamps, lightly smooths, and redistributes `neck` (40%) and `Head` (60%) rotations in world-delta space.
export const stabilizeNeckHead = (doc: Document, rest: Rest, neckShare = 0.4): Document => {
  const nRest = rest.rotations.get('neck')
  const hRest = rest.rotations.get('Head')
  const nParent = rest.parents.get('neck')
  const hParent = rest.parents.get('Head')
  if (!nRest || !hRest || !nParent || !hParent) return doc

  doc.getRoot().listAnimations().forEach((anim) => {
    const chs = anim.listChannels()
    const nCh = chs.find((c) => c.getTargetPath() === 'rotation' && c.getTargetNode()?.getName() === 'neck')
    const hCh = chs.find((c) => c.getTargetPath() === 'rotation' && c.getTargetNode()?.getName() === 'Head')
    const nOut = nCh?.getSampler()?.getOutput()
    const hOut = hCh?.getSampler()?.getOutput()
    const nArr = nOut?.getArray()
    const hArr = hOut?.getArray()
    if (!nOut || !hOut || !nArr || !hArr || nArr.length !== hArr.length) return

    const count = nArr.length / 4
    const clamped: Quat[] = Array.from({ length: count }, (_, i) => {
      const qn: Quat = [nArr[i * 4], nArr[i * 4 + 1], nArr[i * 4 + 2], nArr[i * 4 + 3]]
      const qh: Quat = [hArr[i * 4], hArr[i * 4 + 1], hArr[i * 4 + 2], hArr[i * 4 + 3]]
      const dn = qmul(qmul(nParent, qmul(qn, qinv(nRest))), qinv(nParent))
      const dh = qmul(qmul(hParent, qmul(qh, qinv(hRest))), qinv(hParent))
      return clampCervicalDelta(qmul(dn, dh))
    })

    // One 3-tap binomial smoothing pass ([0.25, 0.5, 0.25]) to remove single-frame whip snaps while preserving endpoints.
    const smoothed: Quat[] = clamped.map((cur, i) => {
      if (count < 3) return cur
      const prev = clamped[i === 0 ? 0 : i - 1]
      const next = clamped[i === count - 1 ? count - 1 : i + 1]
      return qslerp(cur, qslerp(prev, next, 0.5), 0.5)
    })

    const nextNeck: number[] = []
    const nextHead: number[] = []
    smoothed.forEach((total) => {
      const dnNew = qslerp(IDENTITY, total, neckShare)
      const dhNew = qslerp(IDENTITY, total, 1 - neckShare)
      const qnNew = qnorm(qmul(qmul(qmul(qinv(nParent), dnNew), nParent), nRest))
      const qhNew = qnorm(qmul(qmul(qmul(qinv(hParent), dhNew), hParent), hRest))
      nextNeck.push(...qnNew)
      nextHead.push(...qhNew)
    })
    nOut.setArray(new Float32Array(nextNeck))
    hOut.setArray(new Float32Array(nextHead))
  })
  return doc
}

// --- Joint pops. A few library clips jump between two keys in the middle of a slow passage (sitDrink's left shoulder and
// arm turn 9 and 10 degrees in one key; walk's left forearm twitches 6 and back; idle's head whips round). A pop is a
// step far larger than the steps around it, so a fast but even motion, a sprint's arm swing or a wave, is never one.
// Only the keys around a pop are smoothed. The joints of a chain are smoothed together, so they stay in time.

const CHAINS: readonly (readonly string[])[] = [
  ['Spine02', 'Spine01', 'Spine'],
  ['neck', 'Head'],
  ['LeftShoulder', 'LeftArm', 'LeftForeArm'],
  ['RightShoulder', 'RightArm', 'RightForeArm'],
]
const POP_WINDOW = 6
const POP_RATIO = 2
const POP_CLIP_RATIO = 3
const POP_MIN_DEG = 2.4
const SMOOTH_SIGMA = 2
const SMOOTH_REACH = 6

export const angleBetween = (a: Quat, b: Quat): number => {
  const d = qmul(a, qinv(b))
  return (2 * Math.atan2(Math.hypot(d[0], d[1], d[2]), Math.abs(d[3]))) / DEG
}

const wrap = (i: number, n: number): number => ((i % n) + n) % n

// Two thirds of the steps are smaller: high enough that a motion a few keys long is measured against itself.
const BRISK = 2 / 3
const quantile = (xs: readonly number[], q: number): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * q)]

// The keys whose step from the key before is a pop. Every clip loops, so key 0 steps from the last key.
export const popsOf = (keys: readonly Quat[]): readonly number[] => {
  const n = keys.length
  if (n <= 2 * POP_WINDOW) return []
  const steps = keys.map((q, i) => angleBetween(q, keys[wrap(i - 1, n)]))
  // A joint that is always quick, as in a sprint, has no pops: a pop also stands out from the whole clip.
  const floor = Math.max(POP_MIN_DEG, POP_CLIP_RATIO * quantile(steps, 0.5))
  return steps.flatMap((s, i) => {
    const around = Array.from({ length: 2 * POP_WINDOW + 1 }, (_, k) => k - POP_WINDOW).filter((k) => k !== 0).map((k) => steps[wrap(i + k, n)])
    return s > floor && s > POP_RATIO * quantile(around, BRISK) ? [i] : []
  })
}

const gaussian = (k: number): number => Math.exp(-(k * k) / (2 * SMOOTH_SIGMA * SMOOTH_SIGMA))

const smoothedAt = (keys: readonly Quat[], i: number): Quat => {
  const sum = [0, 0, 0, 0]
  for (let k = -SMOOTH_REACH; k <= SMOOTH_REACH; k++) {
    const q = keys[wrap(i + k, keys.length)]
    const w = gaussian(k) * (q[0] * keys[i][0] + q[1] * keys[i][1] + q[2] * keys[i][2] + q[3] * keys[i][3] < 0 ? -1 : 1)
    q.forEach((v, c) => (sum[c] += v * w))
  }
  return qnorm([sum[0], sum[1], sum[2], sum[3]])
}

export const smoothPops = (doc: Document): Document => {
  doc.getRoot().listAnimations().forEach((anim) =>
    CHAINS.forEach((chain) => {
      const joints = anim.listChannels()
        .filter((c) => c.getTargetPath() === 'rotation' && chain.includes(c.getTargetNode()?.getName() ?? ''))
        .flatMap((c) => {
          const out = c.getSampler()?.getOutput()
          const v = Array.from((out?.getArray() ?? []) as ArrayLike<number>)
          const keys = Array.from({ length: v.length / 4 }, (_, i): Quat => [v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]])
          return out ? [{ out, keys }] : []
        })
      const pops = [...new Set(joints.flatMap((j) => popsOf(j.keys)))]
      if (pops.length === 0) return
      joints.forEach(({ out, keys }) => {
        // Full smoothing at the pop's two keys, easing to none at SMOOTH_REACH keys away.
        const weight = (i: number): number => {
          const away = Math.min(...pops.flatMap((p) => [p, p - 1]).map((p) => Math.min(wrap(i - p, keys.length), wrap(p - i, keys.length))))
          return clampVal(0, 1, (SMOOTH_REACH - away) / SMOOTH_SIGMA)
        }
        out.setArray(new Float32Array(keys.flatMap((q, i) => (weight(i) > 0 ? qslerp(q, smoothedAt(keys, i), weight(i)) : q))))
      })
    }),
  )
  return doc
}

// Fixes Meshy auto-rig skin-weight bleed across the collar, neck, and skull:
// 1) Collapses static Head child joints (`head_end`, `headfront`) onto `Head`.
// 2) Keeps the cranium rigid on `Head` above `headY + 0.03 m` (stops skull taffy-stretch on Wade/Owen).
// 3) Removes stray `Head` bleed below the collar (`neckY - 0.01 m`) so turning the head never yanks the shirt/shoulders.
// 4) Smoothly blends cervical weight (`neck` + `Head`) across the neck band using smoothstep.
export const cleanNeckWeights = (doc: Document): Document => {
  const skin = doc.getRoot().listSkins()[0]
  if (!skin) return doc
  const joints = skin.listJoints()
  const indexOf = (name: string): number => joints.findIndex((j) => j.getName() === name)
  const iSpine = indexOf('Spine')
  const iNeck = indexOf('neck')
  const iHead = indexOf('Head')
  if (iNeck < 0 || iHead < 0) return doc
  const headChildren = new Set([indexOf('head_end'), indexOf('headfront')].filter((i) => i >= 0))

  const worldY = (idx: number): number => {
    let y = 0
    let cur: Node | null = joints[idx]
    while (cur) {
      y = y * cur.getScale()[1] + cur.getTranslation()[1]
      cur = cur.getParentNode()
    }
    return y
  }
  const neckY = worldY(iNeck)
  const headY = worldY(iHead)
  const collarY = neckY - 0.01
  const skullY = headY + 0.03
  const span = Math.max(0.02, skullY - collarY)
  const smoothstep = (t: number): number => t * t * (3 - 2 * t)

  doc.getRoot().listMeshes().forEach((mesh) => {
    mesh.listPrimitives().forEach((prim) => {
      const posAcc = prim.getAttribute('POSITION')
      const jAcc = prim.getAttribute('JOINTS_0')
      const wAcc = prim.getAttribute('WEIGHTS_0')
      if (!posAcc || !jAcc || !wAcc) return
      const pos = posAcc.getArray()
      const jArr = jAcc.getArray()
      const wArr = wAcc.getArray()
      if (!pos || !jArr || !wArr) return

      const nextJ = new Uint16Array(jArr.length)
      const nextW = new Float32Array(wArr.length)
      const verts = pos.length / 3
      for (let v = 0; v < verts; v++) {
        const y = pos[v * 3 + 1]
        const map = new Map<number, number>()
        for (let k = 0; k < 4; k++) {
          let ji = jArr[v * 4 + k]
          const wi = wArr[v * 4 + k]
          if (wi <= 0) continue
          if (headChildren.has(ji)) ji = iHead
          map.set(ji, (map.get(ji) ?? 0) + wi)
        }
        const wNeck = map.get(iNeck) ?? 0
        const wHead = map.get(iHead) ?? 0
        const wCerv = wNeck + wHead
        if (wCerv > 0) {
          map.delete(iNeck)
          map.delete(iHead)
          if (y >= skullY) {
            map.set(iHead, wCerv)
          } else if (y <= collarY) {
            if (wHead > 0 && y < neckY - 0.04 && iSpine >= 0) {
              map.set(iSpine, (map.get(iSpine) ?? 0) + wHead)
              if (wNeck > 0) map.set(iNeck, wNeck)
            } else {
              map.set(iNeck, wCerv)
            }
          } else {
            const t = smoothstep(Math.min(1, Math.max(0, (y - collarY) / span)))
            const h = wCerv * t
            const n = wCerv - h
            if (n > 1e-4) map.set(iNeck, n)
            if (h > 1e-4) map.set(iHead, h)
          }
        }
        const top = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
        const sum = top.reduce((s, [, w]) => s + w, 0) || 1
        for (let k = 0; k < 4; k++) {
          nextJ[v * 4 + k] = top[k]?.[0] ?? 0
          nextW[v * 4 + k] = top[k] ? top[k][1] / sum : 0
        }
      }
      jAcc.setArray(nextJ)
      wAcc.setArray(nextW)
    })
  })
  return doc
}
