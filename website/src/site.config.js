// Facts the page states about the project. Change them here, not in the markup.
export const SITE = {
  name: 'PrismTB',
  author: 'DeghneG',
  repo: 'https://github.com/DeghneG/PrismTB',
  version: '0.1.0',

  // Flip to true once v0.1.0 is published as a GitHub Release with the two files below attached.
  // While false, the Download buttons point at the repository instead of a release that does not exist yet.
  releasePublished: false,

  installer: { file: 'PrismTB-Setup-0.1.0.exe', size: '118 MB' },
  portable: { file: 'PrismTB-0.1.0-portable.exe', size: '107 MB' },
}

export const releaseUrl = (file) =>
  SITE.releasePublished ? `${SITE.repo}/releases/download/v${SITE.version}/${file}` : SITE.repo
export const latestUrl = SITE.releasePublished ? `${SITE.repo}/releases/latest` : SITE.repo
