// Captures the real PrismTB bar as it runs on the website (sample data), 1920x1080 at 4x, on the brand navy.
// Usage: node film/capture.cjs   (needs `npx vite --config website/vite.config.js --port 5180` running in the repo root)
const puppeteer = require('./node_modules/puppeteer-core')
const fs = require('fs'), path = require('path')
const out = path.join(__dirname, 'footage'); fs.mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const HIDE = 'html,body{background:#0b1020 !important} body *:not(.bar-host):not(.bar-host *){visibility:hidden !important;} .bar-host,.bar-host *{visibility:visible} .s-wallpaper{display:none!important}'
;(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 4 } })
  const p = await b.newPage()
  const load = async () => { await p.goto('http://localhost:5180/', { waitUntil: 'networkidle0' }); await p.addStyleTag({ content: HIDE }) }
  // hover preview: the page opens it by itself 2.8 s after load and holds it 6.5 s
  
  await load(); await wait(10500) // let the page's own hover demo pass
  for (const [name, label] of [['islands', 'Islands'], ['strip', 'Bar'], ['clear', 'Clear']]) {
    await p.evaluate((l) => [...document.querySelectorAll('.s-try-looks button')].find((x) => x.textContent === l).click(), label)
    await wait(2200); await p.screenshot({ path: path.join(out, name + '.png') })
  }
  console.log(await p.evaluate(() => [...document.querySelectorAll('.bar-host .island, .bar-host .strip')].map((e) => e.className + ' ' + JSON.stringify(e.getBoundingClientRect())).join('\n')))
  await b.close()
})()
