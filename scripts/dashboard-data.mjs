// Reads the built Allure report and the history and writes the numbers of the start page (dashboard/index.html) to a data.js file.
// Everything is calculated from the results, nothing is typed in by hand.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const STATUSES = ['passed', 'failed', 'broken', 'skipped']
const TOOLS = { Backend: 'Django TestCase', 'Frontend-Logik': 'Vitest', Browser: 'Playwright' }
const ORDER = ['Backend', 'Frontend-Logik', 'Browser']

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const label = (result, name) => result.labels?.find((l) => l.name === name)?.value
const empty = () => ({ total: 0, passed: 0, failed: 0, broken: 0, skipped: 0, duration: 0 })

function add(sum, result) {
  sum.total++
  sum[STATUSES.includes(result.status) ? result.status : 'broken']++
  sum.duration += result.duration ?? 0
}

export function buildDashboardData({ reportDir, historyFile, outFile, repository, commit, branch }) {
  const dir = join(reportDir, 'data', 'test-results')
  // A retried test appears several times, only the last attempt counts.
  const results = readdirSync(dir)
    .map((f) => readJson(join(dir, f)))
    .filter((r) => !r.isRetry)

  const total = empty()
  const layers = Object.fromEntries(ORDER.map((name) => [name, { ...empty(), tool: TOOLS[name] }]))
  const browsers = {}
  for (const r of results) {
    add(total, r)
    const layer = label(r, 'parentSuite') ?? 'Other'
    layers[layer] ??= { ...empty(), tool: '' }
    add(layers[layer], r)
    const browser = label(r, 'browser')
    if (browser) {
      browsers[browser] ??= { ...empty(), skippedTests: [] }
      add(browsers[browser], r)
      if (r.status === 'skipped') {
        browsers[browser].skippedTests.push({ id: r.id, name: r.name, reason: r.error?.message ?? r.statusDetails?.message ?? '' })
      }
    }
  }
  const brief = (r) => ({ id: r.id, name: r.name, layer: label(r, 'parentSuite') ?? '', browser: label(r, 'browser') ?? '', status: r.status, duration: r.duration ?? 0 })
  const failing = results.filter((r) => r.status === 'failed' || r.status === 'broken').map(brief).slice(0, 5)
  const slowest = [...results].sort((a, b) => (b.duration ?? 0) - (a.duration ?? 0)).slice(0, 5).map(brief)

  const starts = results.map((r) => r.start).filter(Boolean)
  const stops = results.map((r) => r.stop).filter(Boolean)
  const trend = existsSync(historyFile)
    ? readFileSync(historyFile, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .map((run) => {
          const all = Object.values(run.testResults ?? {})
          const passed = all.filter((t) => t.status === 'passed').length
          return { time: run.timestamp, total: all.length, passed, rate: all.length ? passed / all.length : 0 }
        })
        .slice(-20)
    : []

  const data = {
    generatedAt: new Date().toISOString(),
    repository,
    commit,
    branch,
    total,
    // The time from the first start to the last stop of all tests (the layers run one after another in CI).
    wallClock: starts.length ? Math.max(...stops) - Math.min(...starts) : 0,
    layers,
    browsers,
    failing,
    slowest,
    trend,
  }
  writeFileSync(outFile, `window.TRACKER_REPORT = ${JSON.stringify(data)};\n`)
  return data
}
