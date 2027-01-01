import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import type { Quat, Rest, Stance } from './retarget.ts'
import { angleBetween, checkJoints, clampCervicalDelta, cleanNeckWeights, footHeights, ground, legScale, planted, popsOf, qinv, qmul, restOf, retarget, retargetRotation, smoothPops, stabilizeNeckHead } from './retarget.ts'

const norm = (q: readonly number[]): Quat => {
  const n = Math.hypot(...q)
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n]
}

// The same rotation, either sign.
const same = (a: Quat, b: Quat, what: string): void => {
  const dot = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])
  assert.ok(dot > 1 - 1e-6, `${what}: ${a.join(',')} vs ${b.join(',')}`)
}

// Rest poses that differ the way two Meshy rigs do: a few degrees of tilt at every joint.
const sp = norm([-0.023, -0.003, -0.003, 1])
const tp = norm([-0.04, 0.01, 0.002, 1])
const sb = norm([0.1, 0.02, -0.05, 1])
const tb = norm([0.07, -0.03, 0.01, 1])
const q = norm([0.4, 0.1, 0.2, 0.9])

test('a clip on its own rig is unchanged', () => {
  same(retargetRotation(q, sb, sb, sp, sp), q, 'same rig')
})

// #62: the old form, q·inv(sb)·tb, ignored the parents' rest rotations, so on Hank and Wade every joint down the leg
// bent a little wrong and the feet hung 3 to 12 cm above the ground.
test('the target joint turns from its rest as the source joint does, in the world', () => {
  const qt = retargetRotation(q, sb, tb, sp, tp)
  const sourceTurn = qmul(qmul(sp, q), qinv(qmul(sp, sb)))
  same(qmul(qmul(tp, qt), qinv(qmul(tp, tb))), sourceTurn, 'world turn')
  const old = qmul(q, qmul(qinv(sb), tb))
  assert.ok(Math.abs(qmul(qmul(tp, old), qinv(qmul(tp, tb)))[0] - sourceTurn[0]) > 1e-4, 'the old form misses it')
})

test('down a chain, each joint keeps the source turn when its parent moves too', () => {
  // Root (identity) > thigh > shin, each rig with its own rest; the clip moves both joints.
  const [sThigh, tThigh, sShin, tShin] = [sb, tb, norm([0.02, 0.2, 0.03, 1]), norm([-0.03, 0.17, 0.05, 1])]
  const [qThigh, qShin] = [q, norm([-0.3, 0.05, 0.1, 0.95])]
  const tThighQ = retargetRotation(qThigh, sThigh, tThigh, sp, tp)
  const tShinQ = retargetRotation(qShin, sShin, tShin, qmul(sp, sThigh), qmul(tp, tThigh))
  const sourceTurn = qmul(qmul(qmul(sp, qThigh), qShin), qinv(qmul(qmul(sp, sThigh), sShin)))
  same(qmul(qmul(qmul(tp, tThighQ), tShinQ), qinv(qmul(qmul(tp, tThigh), tShin))), sourceTurn, 'shin world turn')
})

const rest = (joints: readonly string[], hipsY = 1): Rest => ({
  rotations: new Map(joints.map((j) => [j, [0, 0, 0, 1] as Quat] as const)),
  parents: new Map(joints.map((j) => [j, [0, 0, 0, 1] as Quat] as const)),
  hips: [0, hipsY, 0],
  joints: [],
})

test('a joint missing from either rig fails the run, naming it, while terminal *_end leaf bones on the target are allowed', () => {
  assert.doesNotThrow(() => checkJoints(rest(['Hips', 'Spine']), rest(['Hips', 'Spine']), 'idle', 'hank'))
  assert.doesNotThrow(() =>
    checkJoints(rest(['Hips', 'Spine']), rest(['Hips', 'Spine', 'LeftHand_End', 'LeftToe_end']), 'idle', 'eli'),
  )
  assert.throws(() => checkJoints(rest(['Hips', 'Spine', 'Tail']), rest(['Hips', 'Spine']), 'idle', 'hank'), /idle.*hank.*Tail/)
  assert.throws(() => checkJoints(rest(['Hips']), rest(['Hips', 'Spine']), 'idle', 'hank'), /Spine/)
})

test('checkJoints allows Meshy 7 terminal *_end leaf bones on the target rig', () => {
  assert.doesNotThrow(() =>
    checkJoints(rest(['Hips', 'Head', 'LeftHand']), rest(['Hips', 'Head', 'LeftHand', 'head_end', 'LeftHand_End']), 'idle', 'jake'),
  )
  assert.throws(
    () => checkJoints(rest(['Hips', 'Head']), rest(['Hips', 'Head', 'head_end', 'Tail']), 'idle', 'jake'),
    /Tail/,
  )
})

test('the hips move by the ratio of the two rigs leg lengths', () => {
  assert.equal(legScale(rest(['Hips'], 1), rest(['Hips'], 1.05)), 1.05)
})

test('retarget rewrites a rotation channel and refuses one on a joint the target lacks', () => {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const armature = doc.createNode('Armature')
  const hips = doc.createNode('Hips').setRotation([...sb])
  armature.addChild(hips)
  doc.createSkin().addJoint(hips)
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0])).setBuffer(buffer)
  const output = doc.createAccessor().setType('VEC4').setArray(new Float32Array(q)).setBuffer(buffer)
  const sampler = doc.createAnimationSampler().setInput(input).setOutput(output)
  doc.createAnimation('idle').addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(hips).setTargetPath('rotation').setSampler(sampler))
  const source = restOf(doc, 'Hips')
  assert.deepEqual([...source.rotations.keys()], ['Hips'])
  const target: Rest = { ...source, rotations: new Map([['Hips', tb]]) }
  retarget(doc, source, target, 1, 'Hips')
  same(Array.from(output.getArray() as Float32Array) as unknown as Quat, retargetRotation(q, sb, tb, [0, 0, 0, 1], [0, 0, 0, 1]), 'hips')
  assert.throws(() => retarget(doc, source, rest(['Spine']), 1, 'Hips'), /Hips/)
})

// A leg: Hips > Knee > LeftToeBase, straight down with the toe `rest` above the floor, in a one-frame clip that turns
// the knee by `bend` about x and sets the hips' height.
const leg = (rest: number, shin: number, foot: number, bend: number, hipsY: number) => {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const hips = doc.createNode('Hips').setTranslation([0, rest + shin + foot, 0])
  const knee = doc.createNode('Knee').setTranslation([0, -shin, 0])
  const toe = doc.createNode('LeftToeBase').setTranslation([0, -foot, 0])
  hips.addChild(knee)
  knee.addChild(toe)
  doc.createScene().addChild(doc.createNode('Armature').addChild(hips))
  doc.createSkin().addJoint(hips).addJoint(knee).addJoint(toe)
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0])).setBuffer(buffer)
  const channel = (node: typeof hips, path: 'rotation' | 'translation', values: readonly number[]) => {
    const out = doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setArray(new Float32Array(values)).setBuffer(buffer)
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(out)
    return { sampler, channel: doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler), out }
  }
  const k = channel(knee, 'rotation', [Math.sin(bend / 2), 0, 0, Math.cos(bend / 2)])
  const h = channel(hips, 'translation', [0, hipsY, 0])
  doc.createAnimation('clip').addSampler(k.sampler).addChannel(k.channel).addSampler(h.sampler).addChannel(h.channel)
  return { doc, hipsOut: h.out }
}

// #62: Hank's legs are longer for his height than the clips' rig, so his lowest foot hung 4 cm above the ground at idle
// and 12 cm in the sneak.
test('the lowest foot is measured from where it stands at rest', () => {
  const { doc } = leg(0.5, 0.4, 0.1, Math.PI / 2, 1.0)
  // The knee folds the foot forward level with it, 0.4 under the hips: 0.6 up, 0.1 above where it stands at rest.
  const [h] = footHeights(doc, restOf(doc, 'Hips'))
  assert.ok(Math.abs(h - 0.1) < 1e-6, `foot height ${h}`)
})

test('grounding moves the hips so the lowest foot is as high as the clip wants it', () => {
  const { doc, hipsOut } = leg(0.5, 0.4, 0.1, Math.PI / 2, 1.0)
  const rest = restOf(doc, 'Hips')
  ground(doc, rest, [0.02], 'Hips')
  const [h] = footHeights(doc, rest)
  assert.ok(Math.abs(h - 0.02) < 1e-6, `foot height ${h}`)
  assert.ok(Math.abs((hipsOut.getArray() as Float32Array)[1] - 0.92) < 1e-6)
})

const qAxis = (axis: 'x' | 'y' | 'z', deg: number): Quat => {
  const a = (deg * Math.PI) / 360
  return axis === 'x' ? [Math.sin(a), 0, 0, Math.cos(a)] : axis === 'y' ? [0, Math.sin(a), 0, Math.cos(a)] : [0, 0, Math.sin(a), Math.cos(a)]
}

const angleDeg = (a: Quat, b: Quat): number =>
  (2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180) / Math.PI

test('clampCervicalDelta caps extreme yaw, pitch, and roll to human cervical limits', () => {
  const extremeYaw = clampCervicalDelta(qAxis('y', 55))
  assert.ok(angleDeg([0, 0, 0, 1], extremeYaw) <= 34.1)
  const extremeRoll = clampCervicalDelta(qAxis('z', -35))
  assert.ok(angleDeg([0, 0, 0, 1], extremeRoll) <= 22.1)
  // #581: seated and running forward leans require up to ~45 deg of cervical extension (-X) to keep the head level,
  // while chin-down flexion (+X) stays capped at 28 deg.
  const seatedExtension = clampCervicalDelta(qAxis('x', -42))
  assert.ok(Math.abs(angleDeg([0, 0, 0, 1], seatedExtension) - 42) < 0.2, 'preserves natural -42 deg extension')
  const extremeExtension = clampCervicalDelta(qAxis('x', -65))
  assert.ok(angleDeg([0, 0, 0, 1], extremeExtension) <= 45.1)
  const extremeFlexion = clampCervicalDelta(qAxis('x', 50))
  assert.ok(angleDeg([0, 0, 0, 1], extremeFlexion) <= 28.1)
})

test('stabilizeNeckHead cancels opposite-sign gooseneck bends and splits yaw 40/60 even with a 90-deg Head rest', () => {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const hips = doc.createNode('Hips').setTranslation([0, 1, 0])
  const neck = doc.createNode('neck').setTranslation([0, 0.4, 0])
  // Simulate Wade's ~90-degree rotated Head rest bone.
  const headRest = norm([0.65, -0.2, -0.7, 0.2])
  const head = doc.createNode('Head').setTranslation([0, 0.09, 0]).setRotation([...headRest])
  hips.addChild(neck)
  neck.addChild(head)
  doc.createScene().addChild(doc.createNode('Armature').addChild(hips))
  doc.createSkin().addJoint(hips).addJoint(neck).addJoint(head)
  const rest = restOf(doc, 'Hips')

  // Frame 0: walk gooseneck (-27 deg neck pitch, +22 deg head pitch -> net -5 deg).
  // Frame 1: idle whip (0 deg neck yaw, +52 deg head yaw -> clamped to +34 deg, split 40/60).
  const nParent = rest.parents.get('neck')!
  const hParent = rest.parents.get('Head')!
  const localFromWorldDelta = (parent: Quat, base: Quat, delta: Quat): Quat =>
    qmul(qmul(qmul(qinv(parent), delta), parent), base)

  const nKeys = [
    localFromWorldDelta(nParent, [0, 0, 0, 1], qAxis('x', -27)),
    localFromWorldDelta(nParent, [0, 0, 0, 1], [0, 0, 0, 1]),
  ]
  const hKeys = [
    localFromWorldDelta(hParent, headRest, qAxis('x', 22)),
    localFromWorldDelta(hParent, headRest, qAxis('y', 52)),
  ]
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 0.5])).setBuffer(buffer)
  const nOut = doc.createAccessor().setType('VEC4').setArray(new Float32Array(nKeys.flat())).setBuffer(buffer)
  const hOut = doc.createAccessor().setType('VEC4').setArray(new Float32Array(hKeys.flat())).setBuffer(buffer)
  const nS = doc.createAnimationSampler().setInput(input).setOutput(nOut)
  const hS = doc.createAnimationSampler().setInput(input).setOutput(hOut)
  doc.createAnimation('test')
    .addSampler(nS).addChannel(doc.createAnimationChannel().setTargetNode(neck).setTargetPath('rotation').setSampler(nS))
    .addSampler(hS).addChannel(doc.createAnimationChannel().setTargetNode(head).setTargetPath('rotation').setSampler(hS))

  stabilizeNeckHead(doc, rest, 0.4)
  const nAfter = Array.from(nOut.getArray() as Float32Array)
  const hAfter = Array.from(hOut.getArray() as Float32Array)

  // Frame 0: -27 + 22 = -5 deg total -> neck ~2 deg, head ~3 deg (no 27-degree gooseneck!).
  const f0Neck = angleDeg([0, 0, 0, 1], nAfter.slice(0, 4) as unknown as Quat)
  const f0Head = angleDeg(headRest, hAfter.slice(0, 4) as unknown as Quat)
  assert.ok(f0Neck < 3, `expected neck bend < 3 deg, got ${f0Neck.toFixed(1)}`)
  assert.ok(f0Head < 4, `expected head bend < 4 deg, got ${f0Head.toFixed(1)}`)

  // Frame 1: 52 deg yaw clamped to 34 deg and split ~13.6 deg neck / ~20.4 deg head.
  const f1Neck = angleDeg([0, 0, 0, 1], nAfter.slice(4, 8) as unknown as Quat)
  const f1Head = angleDeg(headRest, hAfter.slice(4, 8) as unknown as Quat)
  assert.ok(Math.abs(f1Neck - 13.6) < 0.5, `expected ~13.6 deg on neck, got ${f1Neck.toFixed(1)}`)
  assert.ok(Math.abs(f1Head - 20.4) < 0.5, `expected ~20.4 deg on head, got ${f1Head.toFixed(1)}`)
})

test('cleanNeckWeights makes the skull rigid on Head, collapses head_end, and removes Head bleed below collar', () => {
  const doc = new Document()
  const buf = doc.createBuffer()
  const spine = doc.createNode('Spine').setTranslation([0, 1.38, 0])
  const neck = doc.createNode('neck').setTranslation([0, 0.07, 0])
  const head = doc.createNode('Head').setTranslation([0, 0.09, 0])
  const headEnd = doc.createNode('head_end').setTranslation([0, 0.24, 0])
  spine.addChild(neck)
  neck.addChild(head)
  head.addChild(headEnd)
  doc.createScene().addChild(doc.createNode('Armature').addChild(spine))
  // Joint indices: 0=Spine, 1=neck, 2=Head, 3=head_end
  doc.createSkin().addJoint(spine).addJoint(neck).addJoint(head).addJoint(headEnd)

  // Vertex 0: crown of skull (y=1.75) polluted with neck + head_end weights.
  // Vertex 1: chest below collar (y=1.39) polluted with Head weight.
  const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array([0, 1.75, 0, 0, 1.39, 0])).setBuffer(buf)
  const joints = doc.createAccessor().setType('VEC4').setArray(new Uint16Array([1, 3, 0, 0, 2, 1, 0, 0])).setBuffer(buf)
  const weights = doc.createAccessor().setType('VEC4').setArray(new Float32Array([0.5, 0.5, 0, 0, 0.4, 0.6, 0, 0])).setBuffer(buf)
  const prim = doc.createPrimitive().setAttribute('POSITION', pos).setAttribute('JOINTS_0', joints).setAttribute('WEIGHTS_0', weights)
  doc.createMesh('body').addPrimitive(prim)

  cleanNeckWeights(doc)
  const jOut = Array.from(joints.getArray() as Uint16Array)
  const wOut = Array.from(weights.getArray() as Float32Array)
  // Vertex 0: 100% Head (index 2), zero neck/head_end.
  assert.equal(jOut[0], 2)
  assert.ok(Math.abs(wOut[0] - 1) < 1e-6)
  // Vertex 1: zero Head weight (index 2), transferred to Spine (0) + neck (1), normalized to 1.
  const v1Joints = jOut.slice(4, 8)
  const v1Weights = wOut.slice(4, 8)
  assert.ok(!v1Joints.some((j, k) => j === 2 && v1Weights[k] > 0), 'Head weight leaked below collar')
  assert.ok(Math.abs(v1Weights.reduce((a, b) => a + b, 0) - 1) < 1e-6)
})

test('a still clip keeps a toe down at every key, a gait puts its lowest toe down, a seated clip is left alone', () => {
  assert.deepEqual(planted([-2.5, -1, -2.5], 'still'), [0, 0, 0])
  assert.deepEqual(planted([2, 5, 3], 'gait'), [0, 3, 1])
  assert.deepEqual(planted([-2, -3], undefined), [-2, -3])
})

// A 40-key turn about x, by the angle at each key.
const turning = (angle: (i: number) => number): readonly Quat[] => Array.from({ length: 40 }, (_, i) => qAxis('x', angle(i)))

test('a jump in a slow passage is a pop; a fast even swing and a quick smooth gesture are not', () => {
  assert.deepEqual(popsOf(turning((i) => (i < 20 ? 0 : 10))), [0, 20])
  assert.deepEqual(popsOf(turning((i) => 60 * Math.sin((2 * Math.PI * i) / 20))), [])
  assert.deepEqual(popsOf(turning((i) => 15 * (1 - Math.cos((2 * Math.PI * i) / 40)))), [])
})

test('smoothPops spreads a jump over the keys around it, with its chain, and leaves an even swing as it was', () => {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(40).map((_, i) => i / 30)).setBuffer(buffer)
  const anim = doc.createAnimation('clip')
  const add = (name: string, keys: readonly Quat[]) => {
    const out = doc.createAccessor().setType('VEC4').setArray(new Float32Array(keys.flat())).setBuffer(buffer)
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(out)
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(doc.createNode(name)).setTargetPath('rotation').setSampler(sampler))
    return () => keysOf(out.getArray()!)
  }
  const swing = turning((i) => 60 * Math.sin((2 * Math.PI * i) / 20))
  const left = add('LeftArm', turning((i) => (i < 20 ? 0 : 10)))
  const right = add('RightArm', swing)
  smoothPops(doc)
  assert.ok(fastest(left()) < 2.5, `the jump is still ${fastest(left())} degrees a key`)
  assert.ok(angleBetween(left()[10], qAxis('x', 0)) < 0.01 && angleBetween(left()[30], qAxis('x', 10)) < 0.01, 'the poses either side moved')
  right().forEach((q, i) => assert.ok(angleBetween(q, swing[i]) < 0.01, `the swing changed at key ${i}`))
})

const keysOf = (v: ArrayLike<number>): readonly Quat[] => Array.from({ length: v.length / 4 }, (_, i): Quat => [v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]])

const fastest = (keys: readonly Quat[]): number => Math.max(...keys.slice(1).map((q, i) => angleBetween(q, keys[i])))

// --- The shipped files: every rig in every clip (#532).

const manifest = JSON.parse(readFileSync(new URL('../assets/characters.json', import.meta.url), 'utf8')) as {
  characters: Record<string, unknown>
  clips: Record<string, { stance?: Stance }>
}
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const shipped = (path: string): Promise<Document> => io.read(fileURLToPath(new URL(`../public/characters/${path}.glb`, import.meta.url)))

const casts = await Promise.all(
  Object.keys(manifest.characters).map(async (who) => ({
    who,
    rest: restOf(await shipped(who), 'Hips'),
    clips: await Promise.all(Object.entries(manifest.clips).map(async ([clip, { stance }]) => ({ clip, stance, doc: await shipped(`anims/${who}/${clip}`) }))),
  })),
)
const shippedClips = casts.flatMap(({ who, rest, clips }) => clips.map((c) => ({ ...c, rest, name: `${who} ${c.clip}` })))

const tracks = (doc: Document) =>
  new Map(
    doc.getRoot().listAnimations().flatMap((a) => a.listChannels()).filter((c) => c.getTargetPath() === 'rotation').map((c) => {
      const s = c.getSampler()!
      return [c.getTargetNode()!.getName(), { keys: keysOf(s.getOutput()!.getArray()!), times: Array.from(s.getInput()!.getArray() as ArrayLike<number>) }] as const
    }),
  )

// Degrees a second. The spine's and the shoulders' limits are the sprint's own, which is even.
const LIMITS: Readonly<Record<string, number>> = { neck: 125, Head: 185, Spine: 350, Spine01: 350, Spine02: 350, LeftShoulder: 260, RightShoulder: 260 }

test('no shipped clip pops or whips a joint of the neck, spine, shoulders or arms', () => {
  shippedClips.forEach(({ name, doc }) => {
    const t = tracks(doc)
    Object.entries(LIMITS).forEach(([joint, limit]) => {
      const { keys, times } = t.get(joint)!
      const speed = Math.max(...keys.slice(1).map((q, i) => angleBetween(q, keys[i]) / (times[i + 1] - times[i])))
      assert.ok(speed < limit, `${name}: ${joint} turns at ${speed.toFixed(0)} degrees a second`)
    })
    ;[...Object.keys(LIMITS), 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'].forEach((joint) => {
      assert.deepEqual(popsOf(t.get(joint)!.keys), [], `${name}: ${joint} pops`)
    })
  })
})

test('no shipped clip bends two neighboring spine joints hard against each other', () => {
  const chain = ['Spine02', 'Spine01', 'Spine']
  shippedClips.forEach(({ name, doc, rest }) => {
    const t = tracks(doc)
    const bends = chain.map((j) => {
      const p = rest.parents.get(j)!
      return t.get(j)!.keys.map((q) => {
        const d = qmul(qmul(p, qmul(q, qinv(rest.rotations.get(j)!))), qinv(p))
        return [d[0], d[1], d[2]].map((v) => (2 * Math.asin(Math.min(1, Math.max(-1, d[3] < 0 ? -v : v))) * 180) / Math.PI)
      })
    })
    bends.slice(1).forEach((upper, j) =>
      upper.forEach((b, i) =>
        b.forEach((v, axis) => {
          const w = bends[j][i][axis]
          assert.ok(v * w >= 0 || Math.min(Math.abs(v), Math.abs(w)) < 8, `${name}: ${chain[j]} ${w.toFixed(1)} against ${chain[j + 1]} ${v.toFixed(1)} at key ${i}`)
        }),
      ),
    )
  })
})

// #581: before asymmetric cervical extension limits, clamping pitch at -22 deg forced seated characters' heads 46 deg
// downward into the table during the forward lean of `sit` (and tilted `sneak` heads 29.5 deg sideways).
test('seated characters keep their heads up during the forward lean of sit', () => {
  const chain = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head']
  shippedClips
    .filter(({ clip }) => clip === 'sit')
    .forEach(({ name, doc, rest }) => {
      const t = tracks(doc)
      const count = t.get('Head')!.keys.length
      let maxDownPitch = 0
      for (let i = 0; i < count; i++) {
        let wAnim: Quat = [0, 0, 0, 1]
        let wRest: Quat = [0, 0, 0, 1]
        for (const j of chain) {
          wAnim = qmul(wAnim, t.get(j)?.keys[i] ?? rest.rotations.get(j)!)
          wRest = qmul(wRest, rest.rotations.get(j)!)
        }
        const [x, y, z, w] = norm(qmul(wAnim, qinv(wRest)))
        const pitch = (Math.asin(Math.max(-1, Math.min(1, 2 * (w * x - y * z)))) * 180) / Math.PI
        if (pitch > maxDownPitch) maxDownPitch = pitch
      }
      assert.ok(maxDownPitch < 32, `${name}: head pitches ${maxDownPitch.toFixed(1)} deg down during seated lean`)
    })
})

test('the sprint still swings its arms', () => {
  shippedClips.filter(({ clip }) => clip === 'run').forEach(({ name, doc }) =>
    ['LeftArm', 'RightArm'].forEach((j) => {
      const { keys } = tracks(doc).get(j)!
      const swing = Math.max(...keys.flatMap((a) => keys.map((b) => angleBetween(a, b))))
      assert.ok(swing > 90, `${name}: ${j} swings ${swing.toFixed(0)} degrees`)
    }),
  )
})

// Before #532 the toes sank 2.5 cm into the floor in talk, drink and wave, and hung 2 to 4 cm up in sneak, jog and run.
test('on every rig the feet meet the floor: at every key standing still, at the lowest of a gait', () => {
  const CM = 0.1
  shippedClips.filter(({ stance }) => stance !== undefined).forEach(({ name, stance, doc, rest }) => {
    const h = footHeights(doc, rest)
    assert.ok(Math.abs(Math.min(...h)) < CM, `${name}: lowest toe at ${Math.min(...h).toFixed(2)} cm`)
    if (stance === 'still') assert.ok(Math.max(...h) < CM, `${name}: both toes ${Math.max(...h).toFixed(2)} cm up`)
  })
  assert.deepEqual(Object.entries(manifest.clips).filter(([, c]) => c.stance === undefined).map(([id]) => id).sort(), ['sit', 'sitDrink'])
})
