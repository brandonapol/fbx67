import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { lucyLetGo } from '../../text-game/src/logic.ts'
import { menu, place } from '../../text-game/src/story.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { initialState } from '../../text-game/src/state.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import { ACT3_PATH } from '../smoke/act3Plan.ts'
import { starts } from '../smoke/starts.ts'
import type { ConfessionSpace } from './confession.ts'
import { confessionEntry, confessionSpaces, isConfessionSpace } from './confession.ts'
import { FORGED_NAME, LEAVES, OPEN_FOLDER, SHUT_FOLDER, copies, folderSheet, signOuts } from './folder.ts'
import { solids, spaces } from './levels.ts'
import { lightingFor } from './lighting.ts'
import { engineSenders, parseAllowlist, walk } from './notesRatchet.ts'
import type { Game } from './prologue.ts'
import { available, focus, inWorld, interact, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { route } from './router.ts'
import { startFrom } from './start.ts'
import { angleTo, blocked, distance, sub, vec } from './world.ts'

// Lucy's confession (confession.ts, #148) played headless in the wired game: each rash plan, with Lucy still at the
// land office and let go from it, and each answer to decision 5, on to Joan's letter. Every state is checked against
// the text build's on the same `--choices` path.

const DT = 1 / 30
const at = (path: readonly number[]): Game => startFrom(`#path=${path.join(',')}`, '')
const textAt = (path: readonly number[]) => replay(path).at(-1)!

// First choices from a path on to the rash plans' prompt.
const toRash = (from: readonly number[]): readonly number[] => {
  const go = (path: readonly number[], n: number): readonly number[] => {
    if (textAt(path).scene === 'a3_rash') return path
    if (n > 40) throw new Error('no first-choice path to a3_rash')
    return go([...path, 1], n + 1)
  }
  return go(from, 0)
}

const campStart = starts.find((s) => s.scene === 'a3_camp')!.path.split(',').map(Number)
const standings = { 'kept her job': toRash(ACT3_PATH.split(',').map(Number)), 'let go': toRash(campStart) } as const

const PLANS = {
  safe: ['a3_confession_safe', 'tollivers'],
  burn: ['a3_confession_burn', 'tollivers'],
  gunpoint: ['a3_confession_gun', 'tollivers'],
  none: ['a3_confession_none', 'winterKitchen'],
} as const satisfies Readonly<Record<string, readonly [SceneId, ConfessionSpace]>>

// The notes each answer sends, the staged scene it leads to and the space that plays it.
const ANSWERS = {
  stay: { notes: ['stay'], staged: undefined },
  walk: { notes: ['walk', 'continue'], staged: ['a3_walk', 'barracks'] },
  turn: { notes: ['turn', 'continue'], staged: ['a3_turn', 'post'] },
} as const

const choose = (path: readonly number[], note: string): readonly number[] => {
  const o = menu(textAt(path)).options.find((x) => x.note === note)
  if (!o) throw new Error(`${textAt(path).scene} does not offer ${note}`)
  return [...path, o.n]
}

const confessionPath = (from: readonly number[], plan: string): readonly number[] => [...choose(from, plan), 1]

// Walks from where the scene starts Wade to within reach of its one spot, turns to it and uses it.
const useSpot = (g: Game): Game => {
  assert.equal(g.panel, undefined, 'nothing comes up until he walks to it')
  assert.equal(inWorld(g), true)
  const [spot, ...more] = available(g)
  assert.ok(spot)
  assert.deepEqual(more, [], 'one thing to do')
  const near = (cur: Game, n: number): Game => {
    if (distance(cur.pos, spot) <= spot.r - 0.1) return cur
    if (n > 30 * 30) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)}`)
    return near(tick(cur, { dir: sub(vec(spot.x, spot.z), cur.pos), hold: false }, DT), n + 1)
  }
  const there = near(g, 0)
  const facing = tick(there, { ...still, view: angleTo(there.pos, spot) }, DT)
  assert.equal(focus(facing)?.id, spot.id)
  return interact(facing)
}

test('the two standings are the two stories: Lucy at the land office, and Lucy let go from it', () => {
  assert.equal(lucyLetGo(textAt(standings['kept her job'])), false)
  assert.equal(lucyLetGo(textAt(standings['let go'])), true)
})

Object.entries(standings).forEach(([standing, rash]) =>
  Object.entries(PLANS).forEach(([plan, [scene, space]]) => {
    const path = confessionPath(rash, plan)

    test(`${plan}, ${standing}: she stops him where the plan left him, and plays the staged confession cutscene`, () => {
      const g = at(path)
      assert.equal(g.story.scene, scene)
      assert.equal(g.space, space)
      const cut = useSpot(g)
      assert.deepEqual(cut.story, g.story, 'hearing her out sends nothing')
      assert.equal(cut.panel, undefined)
      assert.ok(cut.cutscene?.id.startsWith('a3_confession_'), 'staged confession cutscene')
      assert.equal(/The land office let me go/.test(menu(g.story).text), standing === 'let go')
      const staged = skipActiveCutscene(cut)
      assert.equal(available(staged).length, 4, 'folder close-up + stay, walk, turn diegetic spots')
      assert.deepEqual(available(staged).map((s) => s.note).filter(Boolean), ['stay', 'walk', 'turn'])
    })

    Object.entries(ANSWERS).forEach(([answer, { notes, staged }]) =>
      test(`${plan}, ${standing}, ${answer}: the same state as the --choices path, on to Joan's letter`, () => {
        const asked = skipActiveCutscene(useSpot(at(path)))
        const first = press(asked, `note:${notes[0]}`)
        assert.deepEqual(first.story, textAt(choose(path, notes[0])))
        if (staged) {
          assert.deepEqual([first.story.scene, first.space], staged)
          const said = useSpot(first)
          assert.equal(said.panel, undefined)
          assert.ok(said.cutscene?.id === 'a3_walk_barracks' || said.cutscene?.id === 'a3_turn_post')
        }
        const end = staged ? skipActiveCutscene(useSpot(first)) : first
        const want = notes.reduce(choose, path)
        assert.deepEqual(end.path, want, 'the same notes, one per menu')
        assert.deepEqual(end.story, textAt(want))
        assert.equal(end.story.scene, 'a3_joan')
        assert.equal(end.story.afterConfession, answer)
        assert.equal(end.space, 'hospital')
        assert.equal(end.home?.hand, 'joan', 'the letter view opens')
      }),
    )
  }),
)

test('decision 5 has no clock: ten minutes at the staged spots change nothing, and it cannot be timed out', () => {
  const asked = skipActiveCutscene(useSpot(at(confessionPath(standings['let go'], 'safe'))))
  const later = Array.from({ length: 600 }).reduce<Game>((g) => tick(g, still, 1), asked)
  assert.equal(later.panel, undefined)
  assert.deepEqual([later.story, later.pos], [asked.story, asked.pos])
  assert.deepEqual(available(later).map((s) => s.id), available(asked).map((s) => s.id))
})

test('the folder opens leaf by leaf and goes back to the live room, and the story hears nothing of it', () => {
  const asked = skipActiveCutscene(useSpot(at(confessionPath(standings['let go'], 'none'))))
  const first = press(asked, OPEN_FOLDER.id)
  const last = Array.from({ length: LEAVES - 1 }).reduce<Game>((g) => press(g, g.panel!.buttons[0]!.id), first)
  assert.deepEqual([first.folder, last.folder], [0, LEAVES - 1])
  assert.ok(last.panel?.buttons.every((b) => !b.id.startsWith('note:')), 'decision 5 waits until he hands it back')
  const back = press(last, SHUT_FOLDER.id)
  assert.equal(back.folder, undefined)
  assert.equal(back.panel, undefined)
  assert.deepEqual([back.story, back.path], [asked.story, asked.path])
})

test('the forged signature reads on every line of the sign-outs, and it is the name the scene gives', () => {
  const path = confessionPath(standings['let go'], 'burn')
  const sheet = folderSheet(0, path)
  assert.equal(sheet.split(`<span class="forged">${FORGED_NAME}</span>`).length - 1, signOuts.length)
  assert.ok(menu(textAt(path)).text.includes(`signed ${FORGED_NAME}`))
  assert.ok(signOuts.reduce((n, r) => n + r.quantity, 0) >= 24, 'dozens of charges')
  assert.match(folderSheet(1, path), /Counted/)
})

test('the typed copies are the letters Wade wrote on this path, the flight date among them only if he wrote it', () => {
  Object.values(standings).forEach((rash) => {
    const path = confessionPath(rash, 'safe')
    const states = replay(path)
    const wrote = (['a1_letter', 'a2_letter_work', 'a2_letter_friends'] as const).map((id) => {
      const i = states.findIndex((s) => s.scene === id)
      return menu(states[i]!).options.find((o) => o.n === path[i])!.label
    })
    const typed = copies(path)
    assert.deepEqual(typed.map((c) => c.date), ['August 20, 1967', 'November 25, 1967'])
    assert.deepEqual(typed.flatMap((c) => c.lines), wrote)
    wrote.forEach((l) => assert.ok(folderSheet(2, path).includes(l)))
    assert.equal(/12th/.test(folderSheet(2, path)), textAt(path).leakedFlightDate)
  })
})

test('only the confession and what comes of it plays in these spaces: the lead-ins at the same places do not', () => {
  const played = Object.values(confessionSpaces).flatMap((s) => s.scenes ?? [])
  sceneIds.forEach((scene) => {
    const s = { ...initialState, scene }
    const r = route(s, 'story')
    assert.equal(r.to === 'space' && isConfessionSpace(r.space), played.includes(scene), scene)
    assert.equal(confessionEntry(s) !== undefined, played.includes(scene), scene)
  })
  assert.equal(played.length, 6)
  ;(['barracks', 'post'] as const).forEach((id) => spaces[id].scenes!.forEach((scene) => assert.equal(place({ ...initialState, scene }), spaces[id].place)))
})

test('it is dark where she stops him, and in his room at four in the morning, however clean he has kept', () => {
  ;(['tollivers', 'barracks'] as const).forEach((id) =>
    spaces[id].scenes!.forEach((scene) => {
      const light = lightingFor(spaces[id], { ...initialState, scene, heat: 0 })
      assert.deepEqual([light.sunUp, light.snowLoad], [false, true], scene)
    }),
  )
})

test('Wade starts each scene clear of walls and snowbanks', () => {
  Object.values(confessionSpaces).forEach((s) =>
    s.scenes!.forEach((scene) => assert.equal(blocked(confessionEntry({ ...initialState, scene })!.at, solids(s)), false, scene)),
  )
})

test('every folder prop in confession spaces rests flush on a supporting surface instead of floating', () => {
  for (const id of ['tollivers', 'winterKitchen', 'post'] as const) {
    const props = spaces[id].props
    const covers = props.filter((p) => p.color === '#c9b27a')
    assert.ok(covers.length > 0, `${id} has folder cover props`)
    for (const folder of covers) {
      const support = props.find(
        (p) =>
          p !== folder &&
          Math.abs((folder.y ?? 0) - ((p.y ?? 0) + p.h)) < 1e-6 &&
          Math.abs(folder.box.x - p.box.x) <= p.box.w / 2 &&
          Math.abs(folder.box.z - p.box.z) <= p.box.d / 2,
      )
      assert.ok(support, `${id}: folder at (${folder.box.x}, ${folder.y ?? 0}, ${folder.box.z}) must rest flush on a support`)
    }
  }
})

test('the ratchet counts all fourteen notes as sent from these spaces, and none is left on the allowlist', () => {
  const ours = (key: string): boolean => /^a3_(confession_\w+|walk|turn):/.test(key)
  const senders = engineSenders(walk().filter((s) => s.offers.some((o) => ours(o.key))))
  assert.equal(new Set(senders.map((s) => s.key)).size, 14)
  senders.forEach((s) => assert.ok(isConfessionSpace(s.space), s.key))
  const listed = parseAllowlist(readFileSync(new URL('../notes-allowlist.txt', import.meta.url), 'utf8'))
  assert.deepEqual(listed.filter(ours), [])
})
