// Tiny CDP helper: node scripts/cdp.cjs "<js expression>"  (runs inside the real PrismTB renderer)
const http = require('http')
const get = (u) => new Promise((res, rej) => http.get(u, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => res(JSON.parse(d))) }).on('error', rej))
;(async () => {
  const [t] = await get('http://127.0.0.1:9222/json')
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  ws.onmessage = (m) => { const j = JSON.parse(m.data); if (j.id === 1) { console.log(JSON.stringify(j.result?.result?.value ?? j.result ?? j.error)); ws.close() } }
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: process.argv[2], awaitPromise: true, returnByValue: true } }))
})()
