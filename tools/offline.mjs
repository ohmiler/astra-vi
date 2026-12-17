// Produce a portable WebGL build, including the locally authored cafe and beach props.
import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
const out = await build({
  mode: 'offline',
  publicDir: false,
  build: { write: false, modulePreload: false, rolldownOptions: { output: { codeSplitting: false } } },
})
const parts = out.output
const scripts = parts.filter((f) => f.type === 'chunk')
if (scripts.length !== 1) throw Error('Expected one program')
let js = scripts[0].code
for (const name of ['key-cafe', 'sol-chair']) {
  const ref = '/models/' + name + '.glb'
  if (!js.includes(ref)) throw Error('Missing ' + name)
  js = js.replaceAll(
    ref,
    'data:model/gltf-binary;base64,' + readFileSync('public' + ref).toString('base64'),
  )
}
const licenses = ['three', 'rapier']
  .map((n) => readFileSync('public/licenses/' + n + '.txt', 'utf8'))
  .join('\n')
const css = parts.find((f) => f.fileName.endsWith('.css')).source
const template = String(parts.find((f) => f.fileName === 'index.html').source)
const html = template
  .replace(/<script[^>]*src=[^>]*><\/script>/g, '')
  .replace(/<link [^>]*stylesheet[^>]*>/g, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () =>
      '<script type="text/plain" id="licenses">' +
      licenses +
      '</script><script type="module">' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script></body>',
  )
if (!html.includes('data:model/gltf-binary;base64,') || /<script[^>]*src="\/assets\//.test(html))
  throw Error('Asset bundling incomplete')
writeFileSync('Astra-VI-Offline.html', html)
console.log('Astra-VI-Offline.html', Buffer.byteLength(html))
