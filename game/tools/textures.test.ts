import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Document } from '@gltf-transform/core'
import { chooseFormat, encodeTextures, toktxArgs } from './textures.ts'

test('KTX2 is the default when tools are present; TEXTURES=webp opts out', () => {
  assert.deepEqual(chooseFormat(undefined, { toktx: true, transcoder: true }), { format: 'ktx2' })
  assert.deepEqual(chooseFormat('', { toktx: true, transcoder: true }), { format: 'ktx2' })
  assert.deepEqual(chooseFormat('ktx2', { toktx: true, transcoder: true }), { format: 'ktx2' })
  assert.deepEqual(chooseFormat('webp', { toktx: true, transcoder: true }), { format: 'webp' })
  assert.deepEqual(chooseFormat('webp', { toktx: false, transcoder: false }), { format: 'webp' })
  assert.throws(() => chooseFormat('basis', { toktx: true, transcoder: true }), /expected webp or ktx2/)
})

test('KTX2 without its encoder or its transcoder falls back to WebP and names what is missing', () => {
  const noEncoder = chooseFormat(undefined, { toktx: false, transcoder: true })
  assert.equal(noEncoder.format, 'webp')
  assert.match(noEncoder.warning ?? '', /toktx is not on the PATH/)
  assert.doesNotMatch(noEncoder.warning ?? '', /public\/basis/)
  const noTranscoder = chooseFormat('ktx2', { toktx: true, transcoder: false })
  assert.equal(noTranscoder.format, 'webp')
  assert.match(noTranscoder.warning ?? '', /public\/basis has no basis\.wasm\.js/)
})

test('albedo is sRGB ETC1S; normals and the packed map are linear UASTC+zstd; all get mipmaps', () => {
  const color = toktxArgs(['baseColorTexture'], 'o.ktx2', 'i.png').join(' ')
  assert.match(color, /--assign_oetf srgb --encode etc1s --clevel 4 --qlevel 192/)
  for (const slots of [['normalTexture'], ['occlusionTexture', 'metallicRoughnessTexture'], ['baseColorTexture', 'normalTexture'], []]) {
    assert.match(toktxArgs(slots, 'o.ktx2', 'i.png').join(' '), /--assign_oetf linear --encode uastc --uastc_quality 2 --zcmp 18/)
  }
  assert.match(color, /--genmipmap/)
  assert.deepEqual(toktxArgs(['normalTexture'], 'o.ktx2', 'i.png').slice(-2), ['o.ktx2', 'i.png'])
})

test('the WebP path leaves a document alone', async () => {
  const doc = new Document()
  const t = doc.createTexture('t').setMimeType('image/webp').setImage(new Uint8Array([1, 2]))
  await doc.transform(encodeTextures('webp'))
  assert.equal(t.getMimeType(), 'image/webp')
  assert.deepEqual(doc.getRoot().listExtensionsUsed(), [])
})
