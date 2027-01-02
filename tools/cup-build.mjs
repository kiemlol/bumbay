import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { createHash } from 'node:crypto'
import * as three from 'three'

// The circuit has a separate document for its HUD, controls and renderer.
// Share the host Three namespace so garage and wardrobe meshes keep their
// original constructors, object IDs and shader hooks across the frame boundary.
async function assets(portable) {
  const { outputFiles } = await build({
    entryPoints: ['cup/main.js'],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    // WebGLAttributes uses instanceof to identify buffer formats. Allocate
    // circuit buffers in the same realm as the shared Three renderer.
    banner: {
      js: 'const {Float32Array,Float64Array,Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,ArrayBuffer,DataView}=window.parent;',
    },
    outdir: 'assets',
    write: false,
    minify: true,
    loader: { '.bin': 'file', '.woff2': 'dataurl', '.woff': 'dataurl' },
    plugins: [
      {
        name: 'bay-three',
        setup(ctx) {
          ctx.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'bay' }))
          ctx.onLoad({ filter: /.*/, namespace: 'bay' }, () => ({
            contents: Object.keys(three)
              .map((k) => 'export const ' + k + '=window.frameElement.bay.THREE.' + k)
              .join('\n'),
          }))
        },
      },
    ],
  })
  const file = (ext) => outputFiles.find((f) => f.path.endsWith(ext))
  const bin = file('.bin')
  const embedded = portable
    ? '<script type="application/octet-stream" id="cupData">' +
      Buffer.from(bin.contents).toString('base64') +
      '</script>'
    : ''
  const html = (await readFile('cup/index.html', 'utf8'))
    .replace('</head>', () => '<style>' + file('.css').text + '</style></head>')
    .replace(
      '<script type="module" src="./main.js"></script>',
      () =>
        embedded +
        '<script type="module">' +
        file('.js').text.replace(/<\/script/gi, '<\\/script') +
        '</script>'
    )
  return {
    html,
    bin,
    path: 'assets/cup-' + createHash('sha256').update(html).digest('hex').slice(0, 14) + '.html',
  }
}

export function raceCup(mode) {
  let dev
  const files = new Map()
  return {
    name: 'bay-race-cup',
    configureServer(server) {
      dev = server
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0]
        if (!files.has(path)) return next()
        res.setHeader(
          'Content-Type',
          path.endsWith('.html') ? 'text/html;charset=utf-8' : 'application/octet-stream'
        )
        res.end(files.get(path))
      })
    },
    resolveId(id) {
      if (id === 'virtual:cup') return '\0virtual:cup'
    },
    async load(id) {
      if (id !== '\0virtual:cup') return
      const portable = mode === 'offline'
      const { html, bin, path } = await assets(portable)
      if (portable) return 'export default ' + JSON.stringify(html)
      for (const [fileName, source] of [
        [path, html],
        ['assets/' + basename(bin.path), bin.contents],
      ]) {
        if (dev) files.set('/' + fileName, source)
        else this.emitFile({ type: 'asset', fileName, source })
      }
      return 'export default ' + JSON.stringify('/' + path)
    },
  }
}
