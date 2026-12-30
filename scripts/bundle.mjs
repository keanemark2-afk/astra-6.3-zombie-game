import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
export async function bundle(entry, output, dev = false) {
  const result = await build({
    bundle: true,
    entryPoints: [entry],
    minify: !dev,
    write: false,
    format: 'iife',
    target: 'es2022',
    outdir: '.test',
    legalComments: 'none',
    define: { __TEST__: JSON.stringify(dev) },
    loader: {
      '.wav': 'binary',
      '.png': 'dataurl',
      '.webp': 'dataurl',
      '.woff2': 'dataurl',
      '.woff': 'dataurl',
      '.svg': 'dataurl',
    },
  })
  const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text || ''
  const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script')
  const title = 'Dead Shift'
  const icon = encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#03121a"/><path fill="#ff4927" d="M9 5h5L9 27H4zm7 0h5l-5 22h-5zm7 0h5l-5 22h-5z"/></svg>',
  )
  const licenses = await Promise.all(
    ['three', '@fontsource/barlow-condensed', '@fontsource/ibm-plex-mono'].map(
      async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
    ),
  )
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, height=device-height, initial-scale=1, viewport-fit=cover, user-scalable=no">
  <meta name="theme-color" content="#05131b">
  <link rel="icon" href="data:image/svg+xml,${icon}">
  <title>${title}</title>
  <style>body{margin:0;background:#03121b;color:#fff1d6}${css}</style>
</head>
<body>
<noscript>Open Dead Shift in a browser with JavaScript and WebGL 2 enabled.</noscript>
<script>${js}</script>
<!--
${licenses.join('\n\n').replaceAll('--', '—')}
-->
</body>
</html>`
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, html)
  console.log(output + ' (' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MB)')
}
