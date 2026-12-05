// Facts the page states about the project. Change them here, not in the markup.
export const SITE = {
  name: 'PrismTB',
  author: 'DeghneG',
  repo: 'https://github.com/DeghneG/PrismTB',
  version: '0.2.0',

  // true once this version is published as a GitHub Release with the two files below attached.
  // While false, the Download buttons point at the repository instead of a release that does not exist yet.
  releasePublished: true,

  installer: { file: 'PrismTB-Setup-0.2.0.exe', size: '120 MB' },
  portable: { file: 'PrismTB-0.2.0-portable.exe', size: '108 MB' },
}

export const releaseUrl = (file) =>
  SITE.releasePublished ? `${SITE.repo}/releases/download/v${SITE.version}/${file}` : SITE.repo
export const latestUrl = SITE.releasePublished ? `${SITE.repo}/releases/latest` : SITE.repo
