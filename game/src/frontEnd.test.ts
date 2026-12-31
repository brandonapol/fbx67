import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState } from '../../text-game/src/state.ts'
import { goal, menu, notebook } from '../../text-game/src/story.ts'
import { N } from '../../text-game/src/names.ts'
import {
  HELP_GAP,
  HELP_INITIAL_TIME,
  HELP_REAPPEAR_TIME,
  HELP_SETTLE_TIME,
  OBJECTIVE_TIME,
  PROMPT_MARGIN,
  back,
  castFiles,
  defaultPrefs,
  emptyLog,
  fallbackPromptBottom,
  firstScreen,
  helpActivity,
  helpScheme,
  helpToggle,
  helpVisible,
  isCastFile,
  parseLog,
  promptClearance,
  saveLog,
  titleScene,
  journal,
  loadFailure,
  loadOrReport,
  loadShare,
  metAt,
  objectiveFor,
  objectiveShown,
  parsePrefs,
  recall,
  reduced,
  runs,
  savePath,
  savedPath,
  storySoFar,
  talkHeard,
} from './frontEnd.ts'
import { replayPath, startFrom } from './start.ts'
import { start } from './prologue.ts'

const flood = [1, 1, 1, 1, 1, 1]

test('a plain visit opens on the title; a path link or the test harness starts in the game', () => {
  assert.equal(firstScreen('', ''), 'title')
  assert.equal(firstScreen('#path=1,1', ''), 'play')
  assert.equal(firstScreen('', '?from=1,1'), 'play')
  assert.equal(firstScreen('', '?test=1'), 'play')
})

test('only play runs the story clock; Esc steps back to the pause menu, then the game, and never leaves the title', () => {
  assert.deepEqual(
    (['title', 'play', 'pause', 'journal', 'map'] as const).map((s) => [runs(s), back(s)]),
    [
      [false, 'title'],
      [true, 'play'],
      [false, 'play'],
      [false, 'pause'],
      [false, 'pause'],
    ],
  )
})

test('the objective is goal(state), shown when the goal changes, held for its time, and recalled on demand', () => {
  const o = objectiveFor(undefined, initialState, 10)
  assert.equal(objectiveShown(o, 10), goal(initialState))
  assert.equal(objectiveShown(o, 10 + OBJECTIVE_TIME - 0.1), goal(initialState))
  assert.equal(objectiveShown(o, 10 + OBJECTIVE_TIME), undefined)
  assert.equal(objectiveFor(o, initialState, 99), o, 'the same scene keeps its line')
  assert.equal(objectiveShown(recall(o, 50), 52), goal(initialState))
  const s = replayPath(flood.join(','))
  assert.ok('story' in s)
  const next = objectiveFor(o, s.story, 40)
  assert.equal(objectiveShown(next, 41), goal(s.story))
})

test('a scene change with the same goal does not flash the line again', () => {
  const o = objectiveFor(undefined, initialState, 0)
  const same = objectiveFor({ ...o, scene: 'elsewhere' as typeof o.scene }, initialState, 100)
  assert.equal(objectiveShown(same, 100), undefined)
})

test('the story so far is the title of every scene played, in order, without the current one', () => {
  assert.deepEqual(storySoFar([]), [])
  const path = flood
  const titles = path.map((_, i) => {
    const r = replayPath(path.slice(0, i).join(','))
    assert.ok('story' in r)
    return menu(r.story).title
  })
  assert.deepEqual(storySoFar(path), [...new Set(titles)])
  const r = replayPath(path.join(','))
  assert.ok('story' in r)
  assert.ok(!storySoFar(path).includes(menu(r.story).title))
})

test('a new game journal holds nothing the player has not done', () => {
  const j = journal(start(), emptyLog)
  assert.deepEqual(j.sofar, [])
  assert.deepEqual(j.met, [])
  assert.deepEqual(j.heard, [])
  assert.deepEqual(j.known, notebook(initialState).map((e) => e.line))
  assert.equal(j.now, menu(initialState).title)
  assert.equal(j.goal, goal(initialState))
})

test('the journal reads the notebook of the state the path reached', () => {
  const g = startFrom('#path=1,1,1,1,1,1,1,1,1,2,1,1,1', '')
  const j = journal(g, emptyLog)
  assert.deepEqual(j.known, notebook(g.story).map((e) => e.line))
  assert.equal(j.sofar.length > 5, true)
})

test('people met: the figure interacted with, by the story name; a door or a spot is no one', () => {
  const g = start()
  const met = metAt(metAt(metAt(emptyLog, g, 'curly'), g, 'door'), g, 'curly')
  assert.deepEqual(met.met, [N.curly])
  assert.deepEqual(metAt(emptyLog, g, 'hank').met, [N.bartender])
  assert.deepEqual(metAt(emptyLog, g, undefined).met, [])
})

test('a talk panel records the person and each line by its speaker, once', () => {
  const text = 'Evening, Mr. Marsh.\n\nThe boarder: Which room is his?'
  const log = talkHeard(talkHeard(emptyLog, 'the landlady', text), 'the landlady', text)
  assert.deepEqual(log.met, ['The landlady'])
  assert.deepEqual(log.heard, [
    { who: 'The landlady', text: 'Evening, Mr. Marsh.' },
    { who: 'The boarder', text: 'Which room is his?' },
  ])
})

test('a save is the path in the text build format; Continue takes only a path the story accepts', () => {
  assert.equal(savePath(flood), '1,1,1,1,1,1')
  assert.equal(savedPath('1,1,1,1,1,1'), '1,1,1,1,1,1')
  assert.equal(savedPath(null), undefined)
  assert.equal(savedPath(''), undefined)
  assert.equal(savedPath('1,x'), undefined)
  assert.equal(savedPath('9'), undefined)
})

test('prefs round-trip and fall back to the defaults on anything else', () => {
  assert.deepEqual(parsePrefs(null), defaultPrefs)
  assert.deepEqual(parsePrefs('not json'), defaultPrefs)
  assert.deepEqual(parsePrefs('{"text":"huge","motion":"sometimes"}'), defaultPrefs)
  const p = { text: 'large', motion: 'on', contrast: true, cone: true, help: true, tapHold: true } as const
  assert.deepEqual(parsePrefs(JSON.stringify(p)), p)
  assert.equal(parsePrefs('{"cone":"yes"}').cone, false, 'the sight cone is off unless set')
  assert.equal(parsePrefs('{"text":"large","motion":"on","cone":true}').contrast, false, 'prefs saved before high contrast keep the rest')
  assert.equal(parsePrefs('{"text":"large","motion":"on","cone":true}').help, false, 'prefs saved before always-show controls default to auto-fade')
  assert.equal(parsePrefs('{"text":"large","motion":"on","cone":true}').tapHold, false, 'prefs saved before tap-to-hold default to false')
  assert.equal(reduced(defaultPrefs, true), true)
  assert.equal(reduced(defaultPrefs, false), false)
  assert.equal(reduced({ ...defaultPrefs, motion: 'off' }, true), false)
  assert.equal(reduced({ ...defaultPrefs, motion: 'on' }, false), true)
})

test('controls hint (#help): auto-fades after timeout or once moved and interacted, reappears on scheme change, and toggles via keybind or Settings', () => {
  const initial = helpScheme(undefined, 'keyboard:walk', 0)
  assert.equal(helpVisible(initial, 0, false), true)
  assert.equal(helpVisible(initial, HELP_INITIAL_TIME - 0.1, false), true)
  assert.equal(helpVisible(initial, HELP_INITIAL_TIME, false), false, 'auto-fades after initial timeout without input')

  // Moving alone keeps it up; moving + interacting settles and fades quickly.
  const moved = helpActivity(initial, true, false, 1)
  assert.equal(helpVisible(moved, 1 + HELP_SETTLE_TIME + 1, false), true, 'moving alone does not cut the hint short')
  const settled = helpActivity(moved, false, true, 3)
  assert.equal(helpVisible(settled, 3 + HELP_SETTLE_TIME - 0.1, false), true)
  assert.equal(helpVisible(settled, 3 + HELP_SETTLE_TIME, false), false, 'fades cleanly once moved and interacted')
  assert.equal(helpActivity(settled, true, true, 4), settled, 'no-op once already moved and interacted')

  // Scheme change (e.g. entering a1_barfight or switching input device) reappears briefly.
  const fight = helpScheme(settled, 'keyboard:fight', 40)
  assert.equal(helpVisible(fight, 40, false), true, 'reappears when entering barfight')
  assert.equal(helpVisible(fight, 40 + HELP_REAPPEAR_TIME - 0.1, false), true)
  assert.equal(helpVisible(fight, 40 + HELP_REAPPEAR_TIME, false), false, 'fades again after reappear window')
  assert.equal(helpScheme(fight, 'keyboard:fight', 45), fight, 'unchanged scheme does not reset timer')

  // Keybind toggle (H / ?): pins on when faded, dismisses when visible.
  const pinned = helpToggle(fight, 60, false)
  assert.equal(helpVisible(pinned, 60, false), true)
  assert.equal(helpVisible(pinned, 999, false), true, 'stays visible while pinned')
  const unpinned = helpToggle(pinned, 100, false)
  assert.equal(helpVisible(unpinned, 100, false), false, 'toggling off hides immediately')
  const dismissedEarly = helpToggle(initial, 2, false)
  assert.equal(helpVisible(dismissedEarly, 2, false), false, 'toggling while initially visible hides immediately')

  // Settings "Always show controls" keeps it visible even after fading.
  assert.equal(helpVisible(settled, 999, true), true)
  assert.equal(helpVisible(undefined, 999, true), true)
})

test('fallback and low-anchored prompt clearance sits cleanly above #help when visible', () => {
  assert.equal(promptClearance(false, 40), 0)
  assert.equal(fallbackPromptBottom(false, 40), PROMPT_MARGIN)
  assert.equal(fallbackPromptBottom(true, 18), PROMPT_MARGIN, 'single-line #help already clears PROMPT_MARGIN')
  assert.equal(fallbackPromptBottom(true, 44), 16 + 44 + HELP_GAP, 'multi-line #help lifts fallback prompt cleanly above it')
  assert.ok(fallbackPromptBottom(true, 44) > 16 + 44, 'strictly above the top edge of #help')
})

test('loading fills by the cast files that have arrived', () => {
  const files = castFiles('summer')
  assert.equal(loadShare(0, files), 0)
  assert.equal(loadShare(files, files), 1)
  assert.equal(loadShare(files * 2, files), 1)
  assert.ok(castFiles('winter') > files, 'a game opening in the cold waits for the winter clothes too')
  assert.ok(isCastFile('http://x/fbx67/play/characters/anims/owen/walk.glb'))
  assert.ok(isCastFile('http://x/fbx67/play/characters/owen.glb'))
  assert.ok(!isCastFile('http://x/fbx67/play/props/crate.glb'))
})

// #62: a failed load left "Loading" on screen forever, with the error only in the console.
test('a failed load is reported on screen and still rejects', async () => {
  const shown: string[] = []
  await assert.rejects(loadOrReport(() => Promise.reject(new Error('404 fetching characters/owen.glb')), (m) => shown.push(m)), /404/)
  assert.deepEqual(shown, [loadFailure(new Error('404 fetching characters/owen.glb'))])
  assert.match(shown[0], /404 fetching characters\/owen\.glb/)
  assert.equal(await loadOrReport(() => Promise.resolve(7), (m) => shown.push(m)), 7)
  assert.equal(shown.length, 1, 'a good load reports nothing')
  assert.match(loadFailure('offline'), /offline/)
})

test('the journal log goes with the save and is dropped for any other path', () => {
  const log = talkHeard(emptyLog, 'the landlady', 'Evening.')
  const raw = saveLog(flood, log)
  assert.deepEqual(parseLog(raw, '1,1,1,1,1,1'), log)
  assert.deepEqual(parseLog(raw, '1,1'), emptyLog)
  assert.deepEqual(parseLog('{"path":"1","met":[3],"heard":[{"who":1}]}', '1'), emptyLog)
  assert.deepEqual(parseLog('nope', '1'), emptyLog)
})

test('the title stands Owen on Second Avenue at the story start, and plays nothing', () => {
  const g = titleScene()
  assert.equal(g.space, 'downtown')
  assert.equal(g.story, initialState)
  assert.deepEqual(g.path, [])
})
