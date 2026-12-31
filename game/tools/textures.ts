// The texture step both asset generators share: WebP by default, KTX2 (Basis Universal) when asked for and possible.
// See docs/art/pipeline.md#formats-and-compression.
import { execFile, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Document, Transform } from '@gltf-transform/core'
import { KHRTextureBasisu } from '@gltf-transform/extensions'
import { listTextureSlots } from '@gltf-transform/functions'

export type Format = 'webp' | 'ktx2'

// Served by the game from public/basis; the same names as basisConfig in src/props.ts.
export const TRANSCODER = ['basis.wasm.js', 'basis.wasm.wasm'] as const

const transcoderDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'basis')

// The largest edge, in pixels, each kind of texture ships at (docs/art/README.md#materials).
export const MAX_EDGE = { characterColor: 2048, character: 1024, prop: 1024, tiling: 512, atlas: 2048, loose: 2048 } as const

export type Tools = Readonly<{ toktx: boolean; transcoder: boolean }>

// KTX2 is opt-in, so what a machine happens to have installed never changes the committed output. Asked for without
// the encoder, or without the transcoder the game needs to read the result, it falls back to WebP and says why.
export const chooseFormat = (asked: string | undefined, has: Tools): Readonly<{ format: Format; warning?: string }> => {
  if (asked === undefined || asked === '' || asked === 'webp') return { format: 'webp' }
  if (asked !== 'ktx2') throw new Error(`TEXTURES=${asked}: expected webp or ktx2`)
  const missing = [
    ...(has.toktx ? [] : ['toktx is not on the PATH (KTX-Software 4.x)']),
    ...(has.transcoder ? [] : [`game/public/basis has no ${TRANSCODER.join(' and ')}`]),
  ]
  return missing.length === 0 ? { format: 'ktx2' } : { format: 'webp', warning: `TEXTURES=ktx2 falls back to WebP: ${missing.join('; ')}` }
}

export const formatFromEnv = (): Format => {
  const { format, warning } = chooseFormat(process.env.TEXTURES, {
    toktx: spawnSync('toktx', ['--version']).status === 0,
    transcoder: TRANSCODER.every((f) => existsSync(join(transcoderDir, f))),
  })
  if (warning) console.warn(warning)
  return format
}

const isColor = (slots: readonly string[]): boolean => slots.length > 0 && slots.every((s) => /^(baseColor|emissive)Texture$/.test(s))

// ETC1S for color. UASTC for normals and the packed map, where ETC1S blocks show up as facets in the light. The
// transfer function is forced: the source files carry no reliable tag.
export const toktxArgs = (slots: readonly string[], out: string, png: string): readonly string[] => [
  '--t2',
  '--genmipmap',
  '--assign_primaries', isColor(slots) ? 'bt709' : 'none',
  '--assign_oetf', isColor(slots) ? 'srgb' : 'linear',
  ...(isColor(slots) ? ['--encode', 'etc1s', '--clevel', '4', '--qlevel', '192'] : ['--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18']),
  out,
  png,
]

const run = promisify(execFile)

// What textureCompress should write: the shipped WebP, or a lossless PNG for toktx to read.
export const stillFormat = (format: Format): 'webp' | 'png' => (format === 'ktx2' ? 'png' : 'webp')

// Encodes every PNG in the document as KTX2 with mipmaps. Does nothing for WebP.
export const encodeTextures = (format: Format): Transform => async (doc: Document) => {
  if (format === 'webp') return
  const textures = doc.getRoot().listTextures()
  if (textures.length === 0) return
  doc.createExtension(KHRTextureBasisu).setRequired(true)
  const dir = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'ktx2-'))
  try {
    await Promise.all(
      textures.map(async (t, i) => {
        if (t.getMimeType() !== 'image/png') throw new Error(`${t.getName()}: expected a PNG to encode, got ${t.getMimeType()}`)
        const [png, out] = [join(dir, `${i}.png`), join(dir, `${i}.ktx2`)]
        await writeFile(png, t.getImage() ?? new Uint8Array())
        await run('toktx', [...toktxArgs(listTextureSlots(t), out, png)])
        t.setImage(new Uint8Array(await readFile(out))).setMimeType('image/ktx2').setURI('')
      }),
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
