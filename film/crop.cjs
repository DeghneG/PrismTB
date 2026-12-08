// Cuts the bar band (bottom 130 css px) out of each 4x capture.
const sharp = require('sharp')
const path = require('path')
const f = (n) => path.join(__dirname, 'footage', n)
;(async () => {
  for (const n of ['islands', 'strip', 'clear']) await sharp(f(n + '.png')).extract({ left: 0, top: 4320 - 520, width: 7680, height: 520 }).toFile(path.join(__dirname, 'promo', 'assets', n + '-band.png'))
})()
