/**
 * Single source for public project links and the build version.
 * `__APP_VERSION__` is injected by Vite from package.json.
 */
export const APP_VERSION = __APP_VERSION__

export const GITHUB_USER = 'Axgaldo'
export const GITHUB_URL = `https://github.com/${GITHUB_USER}`
export const REPOSITORY_NAME = 'beyond-the-panels'
export const REPOSITORY_URL = `${GITHUB_URL}/${REPOSITORY_NAME}`
export const LIVE_URL = `https://${GITHUB_USER.toLowerCase()}.github.io/${REPOSITORY_NAME}/`
