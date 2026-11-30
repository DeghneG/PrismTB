// Reads an app's real icon straight from its resources (an .exe, .dll, .cpl or .ico), at a given icon index.
// Electron's getFileIcon returns Windows' blank placeholder for many programs (Notepad, Task Manager, Roblox...)
// and cannot read icons stored at an index inside a DLL; PrivateExtractIcons handles both.
const koffi = require('koffi')
const { nativeImage } = require('electron')

const ICONINFO = koffi.struct('IC_ICONINFO', { fIcon: 'int32', xHotspot: 'uint32', yHotspot: 'uint32', hbmMask: 'uintptr_t', hbmColor: 'uintptr_t' })
const BIH = koffi.struct('IC_BIH', {
  biSize: 'uint32', biWidth: 'int32', biHeight: 'int32', biPlanes: 'uint16', biBitCount: 'uint16', biCompression: 'uint32',
  biSizeImage: 'uint32', biXPelsPerMeter: 'int32', biYPelsPerMeter: 'int32', biClrUsed: 'uint32', biClrImportant: 'uint32',
})
const user32 = koffi.load('user32.dll')
const gdi32 = koffi.load('gdi32.dll')
const PrivateExtractIconsW = user32.func('uint32 __stdcall PrivateExtractIconsW(str16 file, int index, int cx, int cy, _Out_ uintptr_t *phicon, _Out_ uint32 *piconid, uint32 n, uint32 flags)')
const GetIconInfo = user32.func('bool __stdcall GetIconInfo(uintptr_t hicon, _Out_ IC_ICONINFO *info)')
const DestroyIcon = user32.func('bool __stdcall DestroyIcon(uintptr_t hicon)')
const GetDC = user32.func('uintptr_t __stdcall GetDC(uintptr_t hwnd)')
const ReleaseDC = user32.func('int __stdcall ReleaseDC(uintptr_t hwnd, uintptr_t hdc)')
const GetDIBits = gdi32.func('int __stdcall GetDIBits(uintptr_t hdc, uintptr_t hbm, uint32 start, uint32 lines, void *bits, _Inout_ IC_BIH *bmi, uint32 usage)')
const DeleteObject = gdi32.func('bool __stdcall DeleteObject(uintptr_t obj)')

// Top-down 32-bit BGRA pixels of a bitmap.
function bitmapBits(hdc, hbm, size) {
  const bih = { biSize: 40, biWidth: size, biHeight: -size, biPlanes: 1, biBitCount: 32, biCompression: 0, biSizeImage: 0, biXPelsPerMeter: 0, biYPelsPerMeter: 0, biClrUsed: 0, biClrImportant: 0 }
  const buf = Buffer.alloc(size * size * 4)
  return GetDIBits(hdc, hbm, 0, size, buf, bih, 0) ? buf : null
}

// Returns a NativeImage (size x size) or null when the file has no icon at that index.
function extractIcon(file, index = 0, size = 32) {
  let hicon = 0
  try {
    const handles = [0]
    const ids = [0]
    const n = PrivateExtractIconsW(file, index, size, size, handles, ids, 1, 0)
    hicon = handles[0]
    if (!n || n === 0xffffffff || !hicon) return null

    const info = {}
    if (!GetIconInfo(hicon, info) || !info.hbmColor) return null
    const hdc = GetDC(0)
    let color = null, mask = null
    try {
      color = bitmapBits(hdc, info.hbmColor, size)
      mask = info.hbmMask ? bitmapBits(hdc, info.hbmMask, size) : null
    } finally {
      ReleaseDC(0, hdc)
      DeleteObject(info.hbmColor)
      if (info.hbmMask) DeleteObject(info.hbmMask)
    }
    if (!color) return null

    // Icons without a real alpha channel carry their transparency in the mask bitmap instead.
    let hasAlpha = false
    for (let i = 3; i < color.length; i += 4) if (color[i]) { hasAlpha = true; break }
    for (let i = 0; i < color.length; i += 4) {
      const a = hasAlpha ? color[i + 3] : (mask && mask[i] === 0 && mask[i + 1] === 0 && mask[i + 2] === 0 ? 255 : 0) || (mask ? 0 : 255)
      // the bitmap format Electron expects is premultiplied BGRA
      color[i] = (color[i] * a / 255) | 0
      color[i + 1] = (color[i + 1] * a / 255) | 0
      color[i + 2] = (color[i + 2] * a / 255) | 0
      color[i + 3] = a
    }
    const img = nativeImage.createFromBitmap(color, { width: size, height: size })
    return img.isEmpty() ? null : img
  } catch {
    return null
  } finally {
    if (hicon) { try { DestroyIcon(hicon) } catch {} }
  }
}

module.exports = { extractIcon }
