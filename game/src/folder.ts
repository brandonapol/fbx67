import { replay } from '../../text-game/src/engine.ts'
import { N } from '../../text-game/src/names.ts'
import { clock, menu } from '../../text-game/src/story.ts'
import { handFor } from './letters.ts'
import type { Button, Panel } from './prologue.ts'
import { months } from './room.ts'

// The Major's folder, as Lucy holds it out at the confession (confession.ts, #148): three leaves, each a close-up the
// player reads. The forged sign-out sheet, the summer's igloo count sheets under it, and the typed copies of Wade's
// letters behind them. The scene's text says what the folder is; this file only draws the paper, and reading it sends
// nothing. The letters are the ones Wade wrote on this path, line for line as the letter view (letters.ts) wrote them.

export const FORGED_NAME = `${N.wade} ${N.wadeLast}`

// October's sign-outs, dozens of charges, every line signed with the same signature, drawn the same each time.
export const signOuts: readonly Readonly<{ day: number; quantity: number }>[] = [3, 6, 11, 17, 24, 30].map((day) => ({ day, quantity: 8 }))

// The Friday counts before the first forged sheet: what the book says, and what was in the igloo.
export const counts: readonly Readonly<{ date: string; book: number; counted: number }>[] = [
  ['July 7', 236],
  ['July 14', 232],
  ['July 21', 228],
  ['July 28', 220],
  ['August 4', 216],
  ['August 11', 208],
].map(([date, counted]) => ({ date: String(date), book: 240, counted: Number(counted) }))

export type Copy = Readonly<{ date: string; lines: readonly string[] }>

const dated = (at: string): string => {
  const [y, m, d] = at.slice(0, 10).split('-').map(Number) as [number, number, number]
  return `${months[m - 1]} ${d}, ${y}`
}

// The letters home Wade has written on this path, one copy per date: November's two topics are one letter. A scene
// that offers one line is Mama's reply (a3_curly), not a letter of his.
export const copies = (path: readonly number[]): readonly Copy[] =>
  replay(path).reduce<readonly Copy[]>((out, s, i) => {
    const at = clock(s)
    const options = menu(s).options
    const line = options.find((o) => o.n === path[i])?.label
    if (handFor(s) !== 'wade' || options.length < 2 || !at || !line) return out
    const date = dated(at)
    const last = out.at(-1)
    return last?.date === date ? [...out.slice(0, -1), { date, lines: [...last.lines, line] }] : [...out, { date, lines: [line] }]
  }, [])

const escaped = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const table = (head: readonly string[], rows: readonly (readonly string[])[]): string =>
  `<table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`

const signature = `<span class="forged">${FORGED_NAME}</span>`
// Initials nobody could swear to: a scrawl, not a clue.
const initials = '<svg class="initials" viewBox="0 0 40 16" role="img" aria-label="initialed"><path d="M2 13 L8 3 L11 13 L17 4 L20 12 Q26 2 30 9 T38 7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'

type Leaf = Readonly<{ title: string; html: (path: readonly number[]) => string }>

const leaves: readonly Leaf[] = [
  {
    title: 'Munitions sign-out, October 1967',
    html: () => table(['Date', 'Item', 'Qty', 'Signed'], signOuts.map((r) => [`Oct ${r.day}`, 'Charge, demolition', String(r.quantity), signature])),
  },
  {
    title: 'Igloo count, demolition, summer 1967',
    html: () => table(['Week ending', 'On the book', 'Counted', 'Checked'], counts.map((r) => [r.date, String(r.book), String(r.counted), initials])),
  },
  {
    title: 'Typed copies',
    html: (path) =>
      copies(path)
        .map((c) => `<div class="typed"><p>${c.date}</p><p>Dear Mama,</p>${c.lines.map((l) => `<p>${escaped(l)}</p>`).join('')}<p>${N.wade}</p></div>`)
        .join(''),
  },
]

export const LEAVES = leaves.length

export const OPEN_FOLDER: Button = { id: 'folder:0', label: 'Look through the folder.' }
export const SHUT_FOLDER: Button = { id: 'folder:shut', label: 'Hand it back to her.' }

// The leaf a folder button turns to; undefined when it shuts the folder.
export const leafOf = (button: string): number | undefined => (button === SHUT_FOLDER.id ? undefined : Number(button.slice('folder:'.length)))

// The close-up's panel: its text is empty, and the view draws folderSheet in its place, as with Owen's survey maps.
export const folderPanel = (leaf: number): Panel => ({
  kind: 'story',
  title: leaves[leaf]!.title,
  text: '',
  buttons: [...(leaf + 1 < LEAVES ? [{ id: `folder:${leaf + 1}`, label: 'Turn it over.' }] : []), ...(leaf > 0 ? [{ id: `folder:${leaf - 1}`, label: 'Turn back.' }] : []), SHUT_FOLDER],
})

export const folderSheet = (leaf: number, path: readonly number[]): string => `<div class="folder-leaf">${leaves[leaf]!.html(path)}</div>`
