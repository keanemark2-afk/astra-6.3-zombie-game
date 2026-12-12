import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { bundle } from './bundle.mjs'
const file = '.test/dev.html'
let pending = null
const server = createServer(async (req, res) => {
  if (req.url !== '/' && req.url !== '/index.html') {
    res.writeHead(404)
    res.end()
    return
  }
  try {
    pending ??= bundle('src/main.ts', file, true).finally(() => (pending = null))
    await pending
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    res.end(await readFile(file))
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain' })
    res.end(String(error))
  }
})
const port = Number(process.env.PORT ?? 4173)
server.listen(port, '127.0.0.1', () =>
  console.log('Dead Shift is running at http://127.0.0.1:' + port + '/ • Reload to rebuild'),
)
