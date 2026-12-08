// Runs after electron-builder has laid out the app, before it is packed: drops files PrismTB never uses.
// dxcompiler.dll / dxil.dll (about 25 MB) only compile WebGPU shaders; PrismTB draws with plain HTML and CSS.
const fs = require('fs')
const path = require('path')
exports.default = async function (context) {
  for (const f of ['dxcompiler.dll', 'dxil.dll']) {
    const p = path.join(context.appOutDir, f)
    try { if (fs.existsSync(p)) { fs.unlinkSync(p); console.log('after-pack: removed ' + f) } } catch (e) { console.log('after-pack: could not remove ' + f + ': ' + e.message) }
  }
}
