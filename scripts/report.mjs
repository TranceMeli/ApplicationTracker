// Helper for the Allure dashboard. Works on Windows and Linux, uses only Node.
//   node scripts/report.mjs clean     removes allure-results/ and allure-report/ (results of older runs would be mixed in)
//   node scripts/report.mjs collect   labels every result with its layer (and browser) and writes environment.properties
//   node scripts/report.mjs build     builds allure-report/ (also adds the dashboard start page, see "site")
//   node scripts/report.mjs open      shows the built report on this computer
//   node scripts/report.mjs site      puts the start page and the report together in site/, the folder that is published
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { arch, platform, release } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDashboardData } from './dashboard-data.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const results = join(root, 'allure-results')
const report = join(root, 'allure-report')
const site = join(root, 'site')
const allureCli = join(root, 'frontend', 'node_modules', 'allure', 'cli.js')

// Folder name in allure-results/ -> label "parentSuite" (the test layer) and the extra label "browser" for the browser tests.
const LAYERS = { backend: 'Backend', frontend: 'Frontend-Logik' }
const layerOf = (folder) => {
  if (LAYERS[folder]) return { parentSuite: LAYERS[folder] }
  const browser = /^browser-(.+)$/.exec(folder)?.[1]
  return browser ? { parentSuite: 'Browser', browser } : null
}

const run = (command, args, options = {}) => spawnSync(command, args, { encoding: 'utf8', cwd: root, shell: false, ...options })
const version = (command, args, pattern) => {
  const out = run(command, args)
  return (out.stdout + out.stderr).match(pattern)?.[1] ?? 'n/a'
}
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

function pythonCommand() {
  const venv = join(root, 'backend', '.venv', platform() === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  return existsSync(venv) ? venv : 'python'
}

function environmentLines(folder) {
  const sha = (process.env.REPORT_SHA ?? process.env.GITHUB_SHA ?? run('git', ['rev-parse', 'HEAD']).stdout.trim()).slice(0, 7)
  const branch = process.env.REPORT_BRANCH ?? process.env.GITHUB_REF_NAME ?? run('git', ['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim()
  const python = pythonCommand()
  const frontendPackage = (name) => {
    try {
      return readJson(join(root, 'frontend', 'node_modules', name, 'package.json')).version
    } catch {
      return 'n/a'
    }
  }
  const lines = {
    'Operating system': `${platform()} ${release()} (${arch()})`,
    'Git commit': sha,
    'Git branch': branch,
  }
  if (folder === 'backend') {
    lines.Python = version(python, ['--version'], /Python ([\d.]+)/)
    lines.Django = version(python, ['-c', 'import django;print(django.get_version())'], /([\d.]+)/)
    lines.Pytest = version(python, ['-m', 'pytest', '--version'], /pytest ([\d.]+)/)
  } else {
    lines.Node = process.version.replace(/^v/, '')
    if (folder === 'frontend') lines.Vitest = frontendPackage('vitest')
    else {
      lines.Playwright = frontendPackage('@playwright/test')
      lines[`Browser ${folder.replace(/^browser-/, '')}`] = 'tested'
    }
  }
  return Object.entries(lines).map(([key, value]) => `${key.replaceAll(' ', '_')}=${value}`)
}

function collect() {
  if (!existsSync(results)) throw new Error('allure-results/ does not exist. Run the tests first (see TESTING.md, "Allure dashboard").')
  let labelled = 0
  const folders = []
  for (const folder of readdirSync(results, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    const layer = layerOf(folder)
    if (!layer) {
      console.warn(`allure-results/${folder} is not a known layer and stays as it is`)
      continue
    }
    for (const file of readdirSync(join(results, folder)).filter((f) => f.endsWith('-result.json'))) {
      const path = join(results, folder, file)
      const result = readJson(path)
      // The layer replaces the folder name the adapters put there; the other labels (suite, tags ...) stay.
      result.labels = [...(result.labels ?? []).filter((l) => !(l.name in layer)), ...Object.entries(layer).map(([name, value]) => ({ name, value }))]
      if (layer.browser) {
        // The same test runs in every browser. Without this Allure would take the runs for retries of one test and show only one of them.
        result.parameters = [...(result.parameters ?? []).filter((p) => p.name !== 'browser'), { name: 'browser', value: layer.browser }]
        result.historyId = `${result.historyId}:${layer.browser}`
        if (result.testCaseId) result.testCaseId = `${result.testCaseId}:${layer.browser}`
      }
      writeFileSync(path, JSON.stringify(result))
      labelled++
    }
    folders.push(folder)
  }
  // Allure shows one environment for the whole report, so every layer folder gets the same file with the facts of all layers.
  const lines = [...new Set(folders.flatMap(environmentLines))]
  for (const folder of folders) writeFileSync(join(results, folder, 'environment.properties'), lines.join('\n') + '\n')
  console.log(`${labelled} results labelled`)
}

function build() {
  collect()
  const out = run(process.execPath, [allureCli, '--no-update-notifier', 'generate', '--clean', '--config', join(root, 'allurerc.mjs'), '--cwd', root], { stdio: 'inherit' })
  if (out.status !== 0) process.exit(out.status ?? 1)
  removeAnalytics()
  brandReport()
  copyFileSync(join(root, 'dashboard', 'logo.svg'), join(report, 'logo.svg'))
  makeSite()
}

// The Awesome report always loads Google Analytics (the tag is built into its page template, there is no option for it).
// The report is public, so a visitor's browser must not talk to Google: the two script tags are cut out again.
function removeAnalytics() {
  const file = join(report, 'index.html')
  const html = readFileSync(file, 'utf8')
  const cleaned = html
    .replace(/<script async src="https:\/\/www\.googletagmanager\.com\/[^"]*"><\/script>/g, '')
    .replace(/<script>\s*window\.dataLayer[\s\S]*?<\/script>/g, '')
  if (/googletagmanager|google-analytics|gtag\(/.test(cleaned)) throw new Error('The analytics code of the report could not be removed. Update removeAnalytics() in scripts/report.mjs.')
  writeFileSync(file, cleaned)
}

// A thin bar above the Allure report with the logo and the links back to the pages of the dashboard (same look as those pages).
function brandReport() {
  const file = join(report, 'index.html')
  const links = [['../index.html', 'Overview'], ['../backend.html', 'Backend'], ['../frontend.html', 'Frontend'], ['../browser.html', 'Browser'], ['../trend.html', 'Trend']]
  const bar = `<nav id="tracker-bar" aria-label="Test dashboard"><a class="brand" href="../index.html"><img src="logo.svg" alt="" width="22" height="22">Bewerbungs Tracker</a>${links
    .map(([href, text]) => `<a href="${href}">${text}</a>`)
    .join('')}<span>Full report</span></nav>`
  const style = `<style>
#tracker-bar{position:fixed;top:0;left:0;right:0;z-index:2147483000;height:40px;display:flex;align-items:center;gap:1.1rem;padding:0 1rem;background:#fff;color:#1F2328;border-bottom:1px solid #DDDEDA;border-top:3px solid #C6E03B;font:14px/1 system-ui,'Segoe UI',Roboto,sans-serif}
#tracker-bar a{color:inherit;text-underline-offset:.2em}#tracker-bar .brand{display:flex;align-items:center;gap:.5rem;font-weight:700;text-decoration:none;margin-right:.5rem}
#tracker-bar span{margin-left:auto;font-weight:700}
@media (prefers-color-scheme:dark){#tracker-bar{background:#1F2328;color:#F6F6F3;border-bottom-color:#434950}}
#tracker-bar a:focus-visible{outline:2px solid currentColor;outline-offset:2px}
html{padding-top:40px}
@media (max-width:40rem){#tracker-bar{gap:.7rem;overflow-x:auto}#tracker-bar span{display:none}}
</style>`
  let html = readFileSync(file, 'utf8')
  html = html.replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="logo.svg" type="image/svg+xml">')
  html = html.replace('</head>', `${style}\n</head>`).replace(/<body([^>]*)>/, `<body$1>${bar}`)
  writeFileSync(file, html)
}

// The start page next to the report, the layout that is published: index.html and report/.
function makeSite() {
  rmSync(site, { recursive: true, force: true })
  mkdirSync(site, { recursive: true })
  cpSync(join(root, 'dashboard'), site, { recursive: true })
  cpSync(report, join(site, 'report'), { recursive: true })
  const git = (...args) => run('git', args).stdout.trim()
  const repository = process.env.GITHUB_REPOSITORY ?? 'TranceMeli/ApplicationTracker'
  buildDashboardData({
    reportDir: report,
    historyFile: join(root, 'allure-history', 'history.jsonl'),
    outFile: join(site, 'data.js'),
    repository,
    commit: process.env.REPORT_SHA ?? process.env.GITHUB_SHA ?? git('rev-parse', 'HEAD'),
    branch: process.env.REPORT_BRANCH ?? process.env.GITHUB_REF_NAME ?? git('rev-parse', '--abbrev-ref', 'HEAD'),
  })
  console.log('site/ is ready (index.html and report/)')
}

const commands = {
  clean: () => {
    rmSync(results, { recursive: true, force: true })
    rmSync(report, { recursive: true, force: true })
    rmSync(site, { recursive: true, force: true })
  },
  collect,
  build,
  site: makeSite,
  open: () => {
    const out = run(process.execPath, [allureCli, '--no-update-notifier', 'open', report], { stdio: 'inherit' })
    process.exit(out.status ?? 0)
  },
}
const command = commands[process.argv[2]]
if (!command) {
  console.error(`Use one of: ${Object.keys(commands).join(', ')}`)
  process.exit(1)
}
command()
