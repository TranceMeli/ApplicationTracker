/* Shared script of the test dashboard: header, theme, charts and the pages (overview, test level, browsers, trend).
   Plain JavaScript without libraries. The numbers come from data.js (window.TRACKER_REPORT), built from the Allure results. */
(function () {
  'use strict'
  var root = document.documentElement
  var NS = 'http://www.w3.org/2000/svg'
  var STATUS = [
    { key: 'passed', label: 'Passed', sym: '✓', css: 'c-pass', color: '--pass' },
    { key: 'failed', label: 'Failed', sym: '✗', css: 'c-fail', color: '--fail' },
    { key: 'broken', label: 'Broken', sym: '!', css: 'c-broken', color: '--broken' },
    { key: 'skipped', label: 'Skipped', sym: '–', css: 'c-skip', color: '--skip' }
  ]
  var LAYERS = [
    { name: 'Backend', page: 'backend.html', tool: 'Django TestCase', unit: 'test classes' },
    { name: 'Frontend-Logik', page: 'frontend.html', tool: 'Vitest', unit: 'test files' },
    { name: 'Browser', page: 'browser.html', tool: 'Playwright', unit: 'spec files' }
  ]
  var T = {}

  // ---------- small helpers ----------
  function el(tag, attrs, text) {
    var e = document.createElement(tag)
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]) })
    if (text !== undefined) e.textContent = text
    return e
  }
  function svg(tag, attrs, text) {
    var e = document.createElementNS(NS, tag)
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]) })
    if (text !== undefined) e.textContent = text
    return e
  }
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim() }
  function dur(ms) {
    if (ms < 1000) return ms + ' ms'
    var s = ms / 1000
    if (s < 60) return s.toFixed(1) + ' s'
    return Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s'
  }
  function when(iso) { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }
  function pct(a, b) { return b ? (Math.round((a / b) * 1000) / 10).toString().replace(/\.0$/, '') + ' %' : '–' }
  function statusOf(counts) { return counts.failed ? 'fail' : counts.broken ? 'broken' : counts.skipped ? 'skip' : 'pass' }
  function symOf(status) { return status === 'passed' ? '✓' : status === 'skipped' ? '–' : status === 'failed' ? '✗' : '!' }
  function classOf(status) { return status === 'passed' ? 'pass' : status === 'skipped' ? 'skip' : status === 'failed' ? 'fail' : 'broken' }
  function link(id) { return 'report/#/' + id }
  T.el = el

  // ---------- theme ----------
  function stored() { try { return localStorage.getItem('tracker.report.theme') } catch (e) { return null } }
  function save(v) { try { localStorage.setItem('tracker.report.theme', v) } catch (e) { /* the choice then lasts for this visit */ } }
  var redraw = function () {}
  function applyTheme(theme, button) {
    root.setAttribute('data-theme', theme)
    if (button) {
      button.setAttribute('aria-pressed', String(theme === 'dark'))
      button.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme'
    }
  }
  var initial = stored() || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  root.setAttribute('data-theme', initial)

  // ---------- header with navigation ----------
  function header(current, data) {
    var repo = data ? 'https://github.com/' + data.repository : 'https://github.com/TranceMeli/ApplicationTracker'
    var top = document.getElementById('header')
    top.className = 'top'
    var bar = el('div', { class: 'bar' })
    var brand = el('a', { class: 'brand', href: 'index.html' })
    brand.appendChild(el('img', { src: 'logo.svg', alt: '', width: '28', height: '28' }))
    brand.appendChild(el('span', {}, 'Bewerbungs Tracker'))
    bar.appendChild(brand)
    var nav = el('nav', { class: 'tabs', 'aria-label': 'Pages' })
    ;[['index.html', 'Overview', 'overview'], ['backend.html', 'Backend', 'backend'], ['frontend.html', 'Frontend', 'frontend'],
      ['browser.html', 'Browser', 'browser'], ['trend.html', 'Trend', 'trend']].forEach(function (p) {
      var a = el('a', { href: p[0] }, p[1])
      if (p[2] === current) a.setAttribute('aria-current', 'page')
      nav.appendChild(a)
    })
    bar.appendChild(nav)
    var tools = el('div', { class: 'tools' })
    tools.appendChild(el('a', { href: 'report/' }, 'Full report'))
    tools.appendChild(el('a', { href: repo }, 'Repository'))
    var button = el('button', { type: 'button', id: 'theme' })
    tools.appendChild(button)
    bar.appendChild(tools)
    top.appendChild(bar)
    applyTheme(root.getAttribute('data-theme'), button)
    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
      save(next); applyTheme(next, button); redraw()
    })
  }

  function footer(data) {
    var f = document.getElementById('footer')
    f.appendChild(document.createTextNode('The tests are described in '))
    f.appendChild(el('a', { href: 'https://github.com/' + data.repository + '/blob/main/TESTING.md' }, 'TESTING.md'))
    f.appendChild(document.createTextNode('. This page and the '))
    f.appendChild(el('a', { href: 'report/' }, 'full Allure report'))
    f.appendChild(document.createTextNode(' are built automatically after every push to main.'))
  }

  function meta(data, target) {
    target.textContent = 'Last run ' + when(data.generatedAt) + ' · commit '
    target.appendChild(el('a', { href: 'https://github.com/' + data.repository + '/commit/' + data.commit, class: 'mono' }, data.commit.slice(0, 7)))
    target.appendChild(document.createTextNode(' · branch '))
    target.appendChild(el('span', { class: 'mono' }, data.branch))
  }

  // ---------- charts ----------
  function colorOf(key) { return css({ passed: '--pass', failed: '--fail', broken: '--broken', skipped: '--skip' }[key]) }

  // A ring with the pass rate in the middle, the arcs are the results.
  function ring(counts, size, caption) {
    var r = size / 2 - 9, c = 2 * Math.PI * r, total = counts.total || 1
    var rate = counts.total - counts.skipped ? counts.passed / (counts.total - counts.skipped) : 0
    var label = pct(counts.passed, counts.total - counts.skipped) + ' passed. ' + STATUS.map(function (s) { return counts[s.key] + ' ' + s.label.toLowerCase() }).join(', ')
    var s = svg('svg', { viewBox: '0 0 ' + size + ' ' + size, width: size, height: size, role: 'img', 'aria-label': label })
    s.appendChild(svg('circle', { cx: size / 2, cy: size / 2, r: r, fill: 'none', stroke: css('--line'), 'stroke-width': 12 }))
    var offset = 0
    STATUS.forEach(function (st) {
      var len = (counts[st.key] / total) * c
      if (!len) return
      var arc = svg('circle', {
        cx: size / 2, cy: size / 2, r: r, fill: 'none', stroke: colorOf(st.key), 'stroke-width': 12,
        'stroke-dasharray': len + ' ' + (c - len), 'stroke-dashoffset': -offset, transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'
      })
      arc.appendChild(svg('title', {}, counts[st.key] + ' ' + st.label.toLowerCase()))
      s.appendChild(arc)
      offset += len
    })
    s.appendChild(svg('text', { x: size / 2, y: size / 2 + (caption ? 2 : 6), 'text-anchor': 'middle', fill: css('--ink'), 'font-size': size > 100 ? 24 : size > 90 ? 18 : 13, 'font-weight': 700, 'font-family': 'ui-monospace, Consolas, monospace' }, counts.total - counts.skipped ? Math.round(rate * 100) + ' %' : '–'))
    if (caption) s.appendChild(svg('text', { x: size / 2, y: size / 2 + 20, 'text-anchor': 'middle', fill: css('--mid'), 'font-size': 12 }, caption))
    return s
  }

  function stackedBar(counts) {
    var bar = el('div', { class: 'sbar', 'aria-hidden': 'true' })
    STATUS.forEach(function (st) {
      if (!counts[st.key]) return
      var i = el('i'); i.style.width = (counts[st.key] / counts.total) * 100 + '%'; i.style.background = colorOf(st.key)
      bar.appendChild(i)
    })
    return bar
  }

  function legend(target) {
    target.textContent = ''
    STATUS.forEach(function (s) {
      var span = el('span'); var sw = el('span', { class: 'sw', 'aria-hidden': 'true' }); sw.style.background = colorOf(s.key)
      span.appendChild(sw); span.appendChild(document.createTextNode(s.sym + ' ' + s.label)); target.appendChild(span)
    })
  }

  // One tile per group (test class or file): colour, count and a small result bar. A click jumps to its test list.
  function tiles(target, groups, anchorPrefix) {
    target.textContent = ''
    var box = el('div', { class: 'tiles' })
    groups.forEach(function (g, i) {
      var a = el('a', { class: 'tile ' + statusOf(g), href: '#' + anchorPrefix + i })
      a.appendChild(el('div', { class: 'nm' }, g.name))
      var ct = el('div', { class: 'ct' })
      ct.appendChild(el('span', {}, g.total + ' tests'))
      ct.appendChild(el('span', {}, dur(g.duration)))
      a.appendChild(ct)
      a.appendChild(stackedBar(g))
      box.appendChild(a)
    })
    target.appendChild(box)
  }

  // Where the time goes: the slowest groups as bars.
  function durationBars(target, groups, count) {
    target.textContent = ''
    var rows = groups.slice().sort(function (a, b) { return b.duration - a.duration }).slice(0, count)
    if (!rows.length) { target.appendChild(el('p', { class: 'empty' }, 'No data.')); return }
    var max = Math.max.apply(null, rows.map(function (g) { return g.duration })) || 1
    var W = 720, left = 190, right = 90, rowH = 30, H = rows.length * rowH + 8
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Test time per group, the ' + rows.length + ' slowest' })
    rows.forEach(function (g, i) {
      var y = 4 + i * rowH
      s.appendChild(svg('text', { x: 0, y: y + 18, fill: css('--ink'), 'font-size': 13, 'font-family': 'ui-monospace, Consolas, monospace' }, g.name.length > 24 ? g.name.slice(0, 23) + '…' : g.name))
      var w = Math.max(2, (g.duration / max) * (W - left - right))
      var r = svg('rect', { x: left, y: y + 3, width: w, height: 20, fill: css('--ink'), opacity: 0.82 })
      r.appendChild(svg('title', {}, g.name + ': ' + dur(g.duration)))
      s.appendChild(r)
      s.appendChild(svg('text', { x: left + w + 8, y: y + 18, fill: css('--mid'), 'font-size': 13, 'font-family': 'ui-monospace, Consolas, monospace' }, dur(g.duration)))
    })
    target.appendChild(s)
  }

  // Stacked bars, one per layer.
  function distribution(target) {
    target.textContent = ''
    var rows = LAYERS.filter(function (l) { return T.data.layers[l.name] })
    var max = Math.max.apply(null, rows.map(function (l) { return T.data.layers[l.name].total }).concat([1]))
    var W = 720, left = 130, right = 70, rowH = 44, H = rows.length * rowH + 16
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Tests per level, stacked by result' })
    rows.forEach(function (layer, i) {
      var l = T.data.layers[layer.name], y = 8 + i * rowH, x = left
      s.appendChild(svg('text', { x: 0, y: y + 24, fill: css('--ink'), 'font-size': 14 }, layer.name))
      STATUS.forEach(function (st) {
        var w = (l[st.key] / max) * (W - left - right)
        if (!w) return
        var r = svg('rect', { x: x, y: y, width: w, height: 30, fill: colorOf(st.key) })
        r.appendChild(svg('title', {}, layer.name + ': ' + l[st.key] + ' ' + st.label.toLowerCase()))
        s.appendChild(r)
        x += w
      })
      s.appendChild(svg('text', { x: x + 8, y: y + 21, fill: css('--ink'), 'font-size': 14, 'font-family': 'monospace' }, String(l.total)))
    })
    target.appendChild(s)
  }

  // A line chart of one value over the last runs. Every point can be focused and read out.
  function lineChart(target, tip, runs, opts) {
    target.textContent = ''
    if (runs.length < 2) { target.appendChild(el('p', { class: 'empty' }, 'The trend appears after the second run (' + runs.length + ' so far).')); return }
    var W = 720, H = 220, L = 56, R = 24, Tp = 16, B = 34
    var values = runs.map(opts.value)
    var max = opts.max !== undefined ? opts.max : Math.max.apply(null, values) * 1.1 || 1
    var min = opts.min !== undefined ? opts.min : 0
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.title + ' over the last ' + runs.length + ' runs' })
    function x(i) { return L + (i / (runs.length - 1)) * (W - L - R) }
    function y(v) { return Tp + (1 - (v - min) / (max - min || 1)) * (H - Tp - B) }
    ;[0, 0.5, 1].forEach(function (g) {
      var v = min + g * (max - min), yy = y(v)
      s.appendChild(svg('line', { x1: L, x2: W - R, y1: yy, y2: yy, stroke: css('--line') }))
      s.appendChild(svg('text', { x: L - 8, y: yy + 4, fill: css('--mid'), 'font-size': 12, 'text-anchor': 'end' }, opts.axis(v)))
    })
    s.appendChild(svg('polyline', { fill: 'none', stroke: css(opts.color || '--ink'), 'stroke-width': 2, points: runs.map(function (r, i) { return x(i) + ',' + y(values[i]) }).join(' ') }))
    runs.forEach(function (r, i) {
      var text = when(r.time) + ' · ' + opts.read(r)
      var g = svg('g', { tabindex: 0, role: 'img', 'aria-label': text })
      g.appendChild(svg('circle', { cx: x(i), cy: y(values[i]), r: 5, fill: css(opts.color || '--ink'), stroke: css('--surface'), 'stroke-width': 2 }))
      var show = function () { tip.textContent = text }
      g.addEventListener('mouseenter', show); g.addEventListener('focus', show)
      s.appendChild(g)
    })
    ;[0, runs.length - 1].forEach(function (i) {
      s.appendChild(svg('text', { x: x(i), y: H - 10, fill: css('--mid'), 'font-size': 12, 'text-anchor': i ? 'end' : 'start' }, new Date(runs[i].time).toLocaleDateString('en-GB', { dateStyle: 'medium' })))
    })
    target.appendChild(s)
  }


  // ---------- more charts ----------
  var MONO = 'ui-monospace, Consolas, monospace'
  // Generic horizontal bars: rows of {label, value, text, color, href}.
  function hbars(target, rows, aria, labelW) {
    target.textContent = ''
    if (!rows.length) { target.appendChild(el('p', { class: 'empty' }, 'No data.')); return }
    var max = Math.max.apply(null, rows.map(function (r) { return r.value })) || 1
    var W = 720, left = labelW || 190, right = 100, rowH = 28, H = rows.length * rowH + 8
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': aria })
    rows.forEach(function (r, i) {
      var y = 4 + i * rowH
      var name = r.label.length > 26 ? r.label.slice(0, 25) + '…' : r.label
      s.appendChild(svg('text', { x: 0, y: y + 18, fill: css('--ink'), 'font-size': 13, 'font-family': MONO }, name))
      var w = Math.max(2, (r.value / max) * (W - left - right))
      var b = svg('rect', { x: left, y: y + 3, width: w, height: 18, fill: r.color ? colorOf(r.color) : css('--ink'), opacity: r.color ? 1 : 0.82 })
      b.appendChild(svg('title', {}, r.label + ': ' + r.text))
      s.appendChild(b)
      s.appendChild(svg('text', { x: left + w + 8, y: y + 18, fill: css('--mid'), 'font-size': 13, 'font-family': MONO }, r.text))
    })
    target.appendChild(s)
  }

  // How long do the tests take? Counts per time bucket.
  function histogram(target, tests) {
    var buckets = [['< 10 ms', 10], ['< 100 ms', 100], ['< 1 s', 1000], ['< 5 s', 5000], ['< 30 s', 30000], ['30 s +', Infinity]]
    var counts = buckets.map(function () { return 0 })
    tests.forEach(function (t) { for (var i = 0; i < buckets.length; i++) if (t.duration < buckets[i][1]) { counts[i]++; break } })
    target.textContent = ''
    var max = Math.max.apply(null, counts.concat([1])), W = 720, H = 200, B = 30, T0 = 22, bw = (W - 20) / buckets.length
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Number of tests per duration: ' + buckets.map(function (b, i) { return counts[i] + ' ' + b[0] }).join(', ') })
    buckets.forEach(function (b, i) {
      var h = (counts[i] / max) * (H - B - T0), x = 10 + i * bw
      var r = svg('rect', { x: x + 8, y: H - B - h, width: bw - 16, height: h, fill: css('--ink'), opacity: 0.82 })
      r.appendChild(svg('title', {}, counts[i] + ' tests ' + b[0]))
      s.appendChild(r)
      s.appendChild(svg('text', { x: x + bw / 2, y: H - B - h - 6, 'text-anchor': 'middle', fill: css('--ink'), 'font-size': 13, 'font-family': MONO }, String(counts[i])))
      s.appendChild(svg('text', { x: x + bw / 2, y: H - 10, 'text-anchor': 'middle', fill: css('--mid'), 'font-size': 12 }, b[0]))
    })
    s.appendChild(svg('line', { x1: 10, x2: W - 10, y1: H - B, y2: H - B, stroke: css('--line') }))
    target.appendChild(s)
  }

  // One square per test, one row per group. Colour is the result, a skipped test also shows a dash.
  function strips(target, groups, aria) {
    target.textContent = ''
    var sq = 12, gap = 3, left = 190, W = 720, perRow = Math.floor((W - left) / (sq + gap))
    var rows = groups.map(function (g) { return Math.max(1, Math.ceil(g.tests.length / perRow)) })
    var H = rows.reduce(function (a, n) { return a + n * (sq + gap) + 10 }, 4)
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': aria })
    var y = 4
    groups.forEach(function (g, gi) {
      s.appendChild(svg('text', { x: 0, y: y + 11, fill: css('--ink'), 'font-size': 12, 'font-family': MONO }, g.name.length > 24 ? g.name.slice(0, 23) + '…' : g.name))
      g.tests.forEach(function (t, i) {
        var x = left + (i % perRow) * (sq + gap), yy = y + Math.floor(i / perRow) * (sq + gap)
        var key = t.status === 'passed' ? 'passed' : t.status === 'skipped' ? 'skipped' : t.status === 'failed' ? 'failed' : 'broken'
        var r = svg('rect', { x: x, y: yy, width: sq, height: sq, fill: colorOf(key) })
        r.appendChild(svg('title', {}, t.name + ' · ' + t.status))
        s.appendChild(r)
        if (key === 'skipped') s.appendChild(svg('line', { x1: x + 3, x2: x + sq - 3, y1: yy + sq / 2, y2: yy + sq / 2, stroke: css('--surface'), 'stroke-width': 2 }))
        if (key === 'failed' || key === 'broken') s.appendChild(svg('text', { x: x + sq / 2, y: yy + 10, 'text-anchor': 'middle', fill: '#fff', 'font-size': 10, 'font-weight': 700 }, '!'))
      })
      y += rows[gi] * (sq + gap) + 10
    })
    target.appendChild(s)
  }

  // Heat map: spec file × browser, colour by the share of passed tests, text with the numbers.
  function heatmap(target, files, fileNames, names) {
    target.textContent = ''
    var left = 190, cw = 150, rh = 30, W = left + names.length * cw + 10, H = 34 + fileNames.length * rh
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Heat map of passed tests per spec file and browser' })
    names.forEach(function (n, j) { s.appendChild(svg('text', { x: left + j * cw + cw / 2, y: 20, 'text-anchor': 'middle', fill: css('--ink'), 'font-size': 13, 'font-weight': 700 }, n)) })
    fileNames.forEach(function (f, i) {
      var y = 30 + i * rh
      s.appendChild(svg('text', { x: 0, y: y + 19, fill: css('--ink'), 'font-size': 12, 'font-family': MONO }, f))
      names.forEach(function (n, j) {
        var list = files[f].map(function (r) { return r.results[n] }).filter(Boolean)
        var passed = list.filter(function (x) { return x.status === 'passed' }).length
        var skipped = list.filter(function (x) { return x.status === 'skipped' }).length
        var bad = list.length - passed - skipped
        var key = bad ? 'failed' : skipped ? 'skipped' : list.length ? 'passed' : null
        var x = left + j * cw
        var r = svg('rect', { x: x + 2, y: y + 2, width: cw - 4, height: rh - 4, fill: key ? colorOf(key) : css('--line'), opacity: key === 'passed' ? 0.9 : 1 })
        r.appendChild(svg('title', {}, f + ' in ' + n + ': ' + passed + ' of ' + list.length + ' passed' + (skipped ? ', ' + skipped + ' skipped' : '') + (bad ? ', ' + bad + ' failed' : '')))
        s.appendChild(r)
        s.appendChild(svg('text', { x: x + cw / 2, y: y + 20, 'text-anchor': 'middle', fill: key ? '#fff' : css('--mid'), 'font-size': 13, 'font-family': MONO, 'font-weight': 700 }, list.length ? (bad ? '✗ ' : skipped ? '– ' : '✓ ') + passed + '/' + list.length : 'not run'))
      })
    })
    target.appendChild(s)
  }

  // Time per spec file, side by side for every browser.
  function groupedBars(target, files, fileNames, names) {
    target.textContent = ''
    var left = 190, W = 720, right = 90, bh = 12, rowH = names.length * (bh + 2) + 12
    var rows = fileNames.map(function (f) {
      var per = names.map(function (n) { return files[f].reduce(function (a, r) { return a + (r.results[n] ? r.results[n].duration : 0) }, 0) })
      var ran = names.map(function (n) { return files[f].some(function (r) { return r.results[n] }) })
      return { f: f, per: per, ran: ran, total: per.reduce(function (a, b) { return a + b }, 0) }
    }).sort(function (a, b) { return b.total - a.total }).slice(0, 10)
    var max = Math.max.apply(null, rows.map(function (r) { return Math.max.apply(null, r.per) }).concat([1]))
    var shades = [1, 0.62, 0.32]
    var H = rows.length * rowH + 30
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Time per spec file in every browser, the 10 slowest files' })
    rows.forEach(function (r, i) {
      var y = 4 + i * rowH
      s.appendChild(svg('text', { x: 0, y: y + 14, fill: css('--ink'), 'font-size': 12, 'font-family': MONO }, r.f))
      r.per.forEach(function (v, j) {
        if (!r.ran[j]) return
        var w = Math.max(1, (v / max) * (W - left - right))
        var b = svg('rect', { x: left, y: y + j * (bh + 2), width: w, height: bh, fill: css('--ink'), opacity: shades[j % 3] })
        b.appendChild(svg('title', {}, r.f + ' in ' + names[j] + ': ' + dur(v)))
        s.appendChild(b)
        s.appendChild(svg('text', { x: left + w + 6, y: y + j * (bh + 2) + 10, fill: css('--mid'), 'font-size': 11, 'font-family': MONO }, dur(v)))
      })
    })
    names.forEach(function (n, j) {
      var x = left + j * 110, y = H - 10
      s.appendChild(svg('rect', { x: x, y: y - 10, width: 12, height: 12, fill: css('--ink'), opacity: shades[j % 3] }))
      s.appendChild(svg('text', { x: x + 18, y: y, fill: css('--ink'), 'font-size': 12 }, n))
    })
    target.appendChild(s)
  }

  // One column per run, stacked by result.
  function runColumns(target, tip, runs) {
    target.textContent = ''
    if (runs.length < 2) { target.appendChild(el('p', { class: 'empty' }, 'Columns appear after the second run.')); return }
    var W = 720, H = 220, L = 56, B = 34, T0 = 14, max = Math.max.apply(null, runs.map(function (r) { return r.total })) * 1.08
    var bw = (W - L - 10) / runs.length
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Results of the last ' + runs.length + ' runs' })
    ;[0, 0.5, 1].forEach(function (g) {
      var yy = T0 + (1 - g) * (H - B - T0)
      s.appendChild(svg('line', { x1: L, x2: W - 10, y1: yy, y2: yy, stroke: css('--line') }))
      s.appendChild(svg('text', { x: L - 8, y: yy + 4, fill: css('--mid'), 'font-size': 12, 'text-anchor': 'end' }, String(Math.round(g * max))))
    })
    runs.forEach(function (r, i) {
      var other = Math.max(0, r.total - r.passed - (r.skipped || 0))
      var parts = [['failed', other], ['skipped', r.skipped || 0], ['passed', r.passed]]
      var y = H - B, x = L + i * bw + 3
      var text = when(r.time) + ' · ' + r.passed + ' passed, ' + (r.skipped || 0) + ' skipped, ' + other + ' failed'
      var g = svg('g', { tabindex: 0, role: 'img', 'aria-label': text })
      parts.forEach(function (p) {
        var h = (p[1] / max) * (H - B - T0); if (!h) return
        y -= h; g.appendChild(svg('rect', { x: x, y: y, width: Math.max(2, bw - 6), height: h, fill: colorOf(p[0]) }))
      })
      var show = function () { tip.textContent = text }
      g.addEventListener('mouseenter', show); g.addEventListener('focus', show)
      s.appendChild(g)
    })
    target.appendChild(s)
  }

  function flat(groups) { return groups.reduce(function (a, g) { return a.concat(g.tests) }, []) }

  // ---------- lists of tests ----------
  function testLists(target, groups, anchorPrefix, withBrowser) {
    target.textContent = ''
    groups.forEach(function (g, i) {
      var d = el('details', { class: 'group', id: anchorPrefix + i })
      if (g.failed || g.broken) d.setAttribute('open', '')
      var sum = el('summary')
      sum.appendChild(el('span', { class: 'nm' }, g.name))
      sum.appendChild(el('span', { class: 'c-' + statusOf(g) }, symOf(statusOf(g) === 'pass' ? 'passed' : statusOf(g) === 'skip' ? 'skipped' : statusOf(g) === 'fail' ? 'failed' : 'broken') + ' ' + g.passed + '/' + g.total))
      sum.appendChild(el('span', { class: 'ct' }, dur(g.duration)))
      d.appendChild(sum)
      var ul = el('ul')
      g.tests.forEach(function (t) {
        var li = el('li')
        li.appendChild(el('span', { class: 'st c-' + classOf(t.status) }, symOf(t.status)))
        var span = el('span', { class: 't' })
        span.appendChild(el('a', { href: link(t.id) }, t.name))
        if (withBrowser && t.browser) span.appendChild(el('span', { class: 'meta' }, '  ' + t.browser))
        li.appendChild(span)
        li.appendChild(el('span', { class: 'd' }, dur(t.duration)))
        ul.appendChild(li)
      })
      d.appendChild(ul)
      target.appendChild(d)
    })
  }
  // A link to #group-3 opens that group.
  function openTarget() {
    var id = location.hash.slice(1)
    var d = id && document.getElementById(id)
    if (d && d.tagName === 'DETAILS') d.setAttribute('open', '')
  }

  // ---------- loading ----------
  function begin(current) {
    var data = window.TRACKER_REPORT
    T.data = data
    header(current, data)
    var main = document.getElementById('content')
    if (!data) {
      main.textContent = ''
      main.appendChild(el('p', {}, 'No results found (data.js is missing). Build the report first.'))
      return null
    }
    footer(data)
    return data
  }
  function statCard(box, num, lab) {
    var d = el('div', { class: 'stat' })
    d.appendChild(el('div', { class: 'num' }, num))
    d.appendChild(el('div', { class: 'lab' }, lab))
    box.appendChild(d)
  }
  function countsList(counts) {
    var dl = el('dl', { class: 'counts' })
    STATUS.forEach(function (s) {
      dl.appendChild(el('dt', {}, s.label))
      dl.appendChild(el('dd', { class: counts[s.key] && s.key !== 'passed' ? s.css : '' }, s.sym + ' ' + counts[s.key]))
    })
    dl.appendChild(el('dt', {}, 'Time'))
    dl.appendChild(el('dd', {}, dur(counts.duration)))
    return dl
  }
  function list(target, items, extra, emptyText) {
    var box = document.getElementById(target)
    if (!items.length) { box.appendChild(el('p', { class: 'empty' }, emptyText || 'No data.')); return }
    var ul = el('ul', { class: 'plain' })
    items.forEach(function (i) {
      var li = el('li'), left = el('div')
      left.appendChild(el('a', { href: link(i.id) }, i.name))
      left.appendChild(el('p', { class: 'reason' }, i.layer + (i.browser ? ' · ' + i.browser : '')))
      li.appendChild(left)
      li.appendChild(el('span', { class: 'mono' }, extra(i)))
      ul.appendChild(li)
    })
    box.appendChild(ul)
  }
  function skippedList(target) {
    var names = Object.keys(T.data.browsers).sort()
    names.forEach(function (n) {
      var tests = T.data.browsers[n].skippedTests
      if (!tests.length) return
      target.appendChild(el('h3', { style: 'margin-top:1rem' }, 'Skipped in ' + n))
      var ul = el('ul', { class: 'plain' })
      tests.forEach(function (s) {
        var li = el('li'), box = el('div')
        box.appendChild(el('a', { href: link(s.id) }, s.name))
        if (s.reason) box.appendChild(el('p', { class: 'reason' }, 'Reason: ' + s.reason))
        li.appendChild(box); ul.appendChild(li)
      })
      target.appendChild(ul)
    })
  }

  // ---------- page: overview ----------
  T.overview = function () {
    var data = begin('overview'); if (!data) return
    meta(data, document.getElementById('meta'))
    var t = data.total, bad = t.failed + t.broken
    var hero = document.getElementById('hero')
    var ringBox = el('div', { class: 'ringbox' })
    var ringHost = el('div'); ringBox.appendChild(ringHost); ringBox.appendChild(el('div', { class: 'cap' }, 'pass rate of all tests'))
    hero.appendChild(ringBox)
    var stats = el('div', { class: 'stats' })
    var verdict = el('div', { class: 'stat verdict' + (bad ? ' bad' : ''), role: 'status' })
    verdict.appendChild(el('span', { 'aria-hidden': 'true' }, bad ? '✗' : '✓'))
    verdict.appendChild(el('span', {}, bad ? bad + ' of ' + t.total + ' tests failed' : 'All tests passed'))
    stats.appendChild(verdict)
    statCard(stats, String(t.total), 'tests in 3 levels')
    statCard(stats, dur(data.wallClock), 'total time')
    statCard(stats, String(t.skipped), 'skipped, with a reason below')
    statCard(stats, String(Object.keys(data.browsers).length), 'browsers')
    hero.appendChild(stats)

    var cards = document.getElementById('layers')
    LAYERS.forEach(function (layer) {
      var l = data.layers[layer.name]; if (!l) return
      var card = el('article', { class: 'card', 'aria-label': layer.name })
      var h = el('h3'); h.appendChild(el('a', { href: layer.page }, layer.name)); card.appendChild(h)
      card.appendChild(el('p', { class: 'tool' }, layer.tool + ' · ' + (data.groups[layer.name] || []).length + ' ' + layer.unit))
      card.appendChild(el('div', { class: 'big' }, String(l.total)))
      var rh = el('div', { class: 'ring' }); card.appendChild(rh)
      card.appendChild(countsList(l))
      var more = el('p', { class: 'more' }); more.appendChild(el('a', { href: layer.page }, 'Open the ' + layer.name + ' page →')); card.appendChild(more)
      cards.appendChild(card)
    })

    var names = Object.keys(data.browsers).sort()
    var bbox = document.getElementById('browsers')
    if (!names.length) bbox.appendChild(el('p', { class: 'empty' }, 'No browser results in this run.'))
    else {
      var table = el('table')
      var head = el('tr')
      ;['Browser', 'Tests', 'Passed', 'Failed', 'Skipped', 'Time'].forEach(function (h, i) { head.appendChild(el('th', { scope: 'col', class: i ? 'n' : '' }, h)) })
      var thead = el('thead'); thead.appendChild(head); table.appendChild(thead)
      var tbody = el('tbody')
      names.forEach(function (n) {
        var b = data.browsers[n], tr = el('tr')
        tr.appendChild(el('th', { scope: 'row' }, n))
        ;[b.total, '✓ ' + b.passed, (b.failed + b.broken ? '✗ ' : '') + (b.failed + b.broken), (b.skipped ? '– ' : '') + b.skipped, dur(b.duration)].forEach(function (v) { tr.appendChild(el('td', { class: 'n' }, String(v))) })
        tbody.appendChild(tr)
      })
      table.appendChild(tbody); bbox.appendChild(table)
      skippedList(document.getElementById('skipped'))
      var more = el('p', { class: 'meta', style: 'margin-top:.75rem' }); more.appendChild(el('a', { href: 'browser.html' }, 'Compare the browsers test by test →'))
      document.getElementById('skipped').appendChild(more)
    }
    list('failing', data.failing, function (i) { return '✗ ' + i.status }, 'None. ✓ Every test passed.')
    list('slowest', data.slowest, function (i) { return dur(i.duration) })

    var tip = document.getElementById('tip')
    redraw = function () {
      ringHost.textContent = ''; ringHost.appendChild(ring(t, 132, 'passed'))
      document.querySelectorAll('.card .ring').forEach(function (h, i) {
        var l = data.layers[LAYERS[i].name]; h.textContent = ''; h.appendChild(ring(l, 76))
      })
      distribution(document.getElementById('dist')); legend(document.getElementById('legend'))
      hbars(document.getElementById('share'), LAYERS.filter(function (l) { return data.layers[l.name] }).map(function (l) { return { label: l.name, value: data.layers[l.name].duration, text: dur(data.layers[l.name].duration) + ' · ' + pct(data.layers[l.name].duration, LAYERS.reduce(function (a, x) { return a + (data.layers[x.name] ? data.layers[x.name].duration : 0) }, 0)) } }), 'Share of the test time per level', 130)
      hbars(document.getElementById('fast'), data.slowest.map(function (t) { return { label: t.name, value: t.duration, text: dur(t.duration) } }), 'The slowest tests', 330)
      runColumns(document.getElementById('runcols'), tip, data.trend)
      lineChart(document.getElementById('trend'), tip, data.trend, { title: 'Pass rate', color: '--pass', min: 0, max: 1, value: function (r) { return r.rate }, axis: function (v) { return Math.round(v * 100) + ' %' }, read: function (r) { return r.total + ' tests · ' + pct(r.passed, r.total) + ' passed' } })
    }
    redraw()
  }

  // ---------- page: one test level ----------
  T.layer = function (name, current) {
    var data = begin(current); if (!data) return
    var layer = LAYERS.filter(function (l) { return l.name === name })[0]
    var l = data.layers[name], groups = data.groups[name] || []
    document.getElementById('title').textContent = name + ' tests'
    meta(data, document.getElementById('meta'))
    document.getElementById('tool').textContent = layer.tool + ' · ' + groups.length + ' ' + layer.unit
    var hero = document.getElementById('hero')
    var rings = el('div', { class: 'ringbox' }); var host = el('div'); rings.appendChild(host); rings.appendChild(el('div', { class: 'cap' }, 'pass rate')); hero.appendChild(rings)
    var stats = el('div', { class: 'stats' })
    statCard(stats, String(l.total), 'tests'); statCard(stats, dur(l.duration), 'time of all tests'); statCard(stats, String(l.failed + l.broken), 'failed or broken'); statCard(stats, String(l.skipped), 'skipped')
    hero.appendChild(stats)
    var browsers = Object.keys(data.browsers).sort()
    if (name === 'Browser' && browsers.length) {
      var rs = document.getElementById('browserRings'); rs.className = 'rings'
      browsers.forEach(function (b) {
        var box = el('div', { class: 'ringbox' }); var h = el('div'); h.setAttribute('data-browser', b); box.appendChild(h)
        box.appendChild(el('div', { class: 'cap' }, b + ' · ' + data.browsers[b].total + ' tests · ' + dur(data.browsers[b].duration)))
        rs.appendChild(box)
      })
    }
    var anchor = 'g-'
    if (document.getElementById('lists')) testLists(document.getElementById('lists'), groups, anchor, name === 'Browser')
    document.getElementById('unit').textContent = layer.unit
    redraw = function () {
      host.textContent = ''; host.appendChild(ring(l, 132, 'passed'))
      document.querySelectorAll('[data-browser]').forEach(function (h) { h.textContent = ''; h.appendChild(ring(data.browsers[h.getAttribute('data-browser')], 100)) })
      tiles(document.getElementById('tiles'), groups, anchor)
      legend(document.getElementById('legend'))
      durationBars(document.getElementById('bars'), groups, 10)
      var all = flat(groups)
      histogram(document.getElementById('hist'), all)
      hbars(document.getElementById('slow'), all.slice().sort(function (a, b) { return b.duration - a.duration }).slice(0, 10).map(function (t) { return { label: t.name + (t.browser ? ' [' + t.browser + ']' : ''), value: t.duration, text: dur(t.duration) } }), 'The 10 slowest tests', 330)
      hbars(document.getElementById('count'), groups.slice().sort(function (a, b) { return b.total - a.total }).slice(0, 12).map(function (g) { return { label: g.name, value: g.total, text: g.total + ' tests', color: g.failed ? 'failed' : g.broken ? 'broken' : 'passed' } }), 'Tests per group, the 12 largest')
      strips(document.getElementById('strips'), groups, 'Every test as a square, grouped by ' + layer.unit)
    }
    redraw(); openTarget(); window.addEventListener('hashchange', openTarget)
  }

  // ---------- page: browser comparison ----------
  // Called after T.layer('Browser'): adds the comparison of the browsers to the same page.
  T.browsers = function () {
    var data = T.data; if (!data) return
    var names = Object.keys(data.browsers).sort()
    var rows = data.compare
    var differs = rows.filter(function (r) {
      var states = names.filter(function (n) { return r.results[n] }).map(function (n) { return r.results[n].status })
      return states.some(function (s) { return s !== states[0] })
    })
    var hero = document.getElementById('cmpstats')
    var stats = el('div', { class: 'stats' })
    statCard(stats, String(rows.length), 'browser tests (one row each)')
    statCard(stats, String(names.length), 'browsers: ' + names.join(', '))
    statCard(stats, String(differs.length), 'tests with a different result in the browsers that ran them')
    hero.appendChild(stats)

    // per file: one cell per browser with the number of passed tests
    var files = {}
    rows.forEach(function (r) { (files[r.file] = files[r.file] || []).push(r) })
    var fileNames = Object.keys(files).sort()
    var box = document.getElementById('matrix')
    var table = el('table')
    var head = el('tr'); head.appendChild(el('th', { scope: 'col' }, 'Spec file'))
    names.forEach(function (n) { head.appendChild(el('th', { scope: 'col', class: 'n' }, n)) })
    var thead = el('thead'); thead.appendChild(head); table.appendChild(thead)
    var tbody = el('tbody')
    fileNames.forEach(function (f) {
      var tr = el('tr'); tr.appendChild(el('th', { scope: 'row', class: 'mono' }, f))
      names.forEach(function (n) {
        var list = files[f].map(function (r) { return r.results[n] }).filter(Boolean)
        var passed = list.filter(function (x) { return x.status === 'passed' }).length
        var skipped = list.filter(function (x) { return x.status === 'skipped' }).length
        var bad = list.length - passed - skipped
        var cls = bad ? 'c-fail' : skipped ? 'c-skip' : 'c-pass'
        var td = el('td', { class: 'n ' + cls }, (bad ? '✗ ' : skipped ? '– ' : '✓ ') + passed + '/' + list.length + (skipped ? ' (' + skipped + ' skipped)' : ''))
        tr.appendChild(td)
      })
      tbody.appendChild(tr)
    })
    table.appendChild(tbody)
    var wrap = el('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Results per spec file and browser, scrollable' }); wrap.appendChild(table); box.appendChild(wrap)

    // the differences, then every test per file
    var diffBox = document.getElementById('differs')
    if (!differs.length) diffBox.appendChild(el('p', { class: 'empty' }, '✓ Every test has the same result in every browser.'))
    else {
      var ul = el('ul', { class: 'plain' })
      differs.forEach(function (r) {
        var li = el('li'), left = el('div'); left.appendChild(el('span', { class: 'mono' }, r.file + ' › ')); left.appendChild(document.createTextNode(r.name)); li.appendChild(left)
        var chips = el('span'); names.forEach(function (n) { chips.appendChild(chip(r, n)) }); li.appendChild(chips); ul.appendChild(li)
      })
      diffBox.appendChild(ul)
    }
    var lists = document.getElementById('cmplists')
    fileNames.forEach(function (f, i) {
      var d = el('details', { class: 'group', id: 'g-' + i })
      var sum = el('summary'); sum.appendChild(el('span', { class: 'nm' }, f)); sum.appendChild(el('span', { class: 'ct' }, files[f].length + ' tests')); d.appendChild(sum)
      var ulx = el('ul')
      files[f].forEach(function (r) {
        var li = el('li'); li.appendChild(el('span', { class: 't' }, r.name))
        var chips = el('span'); names.forEach(function (n) { chips.appendChild(chip(r, n)) }); li.appendChild(chips); ulx.appendChild(li)
      })
      d.appendChild(ulx); lists.appendChild(d)
    })
    var sk = document.getElementById('skipped'); skippedList(sk)
    redraw = (function (prev) { return function () {
      prev()
      heatmap(document.getElementById('heat'), files, fileNames, names)
      groupedBars(document.getElementById('gbars'), files, fileNames, names)
      var bs = document.getElementById('bstrips'); bs.textContent = ''
      names.forEach(function (n) {
        bs.appendChild(el('h4', { style: 'margin:.75rem 0 .25rem' }, n))
        var host = el('div', { class: 'chart', tabindex: '0', role: 'region', 'aria-label': n + ', scrollable' }); bs.appendChild(host)
        var gs = fileNames.map(function (f) { return { name: f, tests: files[f].filter(function (r) { return r.results[n] }).map(function (r) { return { name: r.name, status: r.results[n].status } }) } })
        strips(host, gs, 'Every test in ' + n + ' as a square, per spec file')
      })
    } })(redraw)
    redraw()
    openTarget()
  }
  function chip(r, browser) {
    var x = r.results[browser]
    if (!x) return el('span', { class: 'chip missing' }, browser + ' ?')
    var a = el('a', { class: 'chip ' + classOf(x.status), href: link(x.id), title: browser + ': ' + x.status }, symOf(x.status) + ' ' + browser)
    return a
  }

  // ---------- page: trend ----------
  T.trend = function () {
    var data = begin('trend'); if (!data) return
    meta(data, document.getElementById('meta'))
    var runs = data.trend
    var tip = document.getElementById('tip')
    var table = el('table')
    var head = el('tr')
    ;['Run', 'Tests', 'Passed', 'Skipped', 'Pass rate', 'Time'].forEach(function (h, i) { head.appendChild(el('th', { scope: 'col', class: i ? 'n' : '' }, h)) })
    var thead = el('thead'); thead.appendChild(head); table.appendChild(thead)
    var tbody = el('tbody')
    runs.slice().reverse().forEach(function (r) {
      var tr = el('tr'); tr.appendChild(el('th', { scope: 'row' }, when(r.time)))
      ;[r.total, r.passed, r.skipped || 0, pct(r.passed, r.total), dur(r.duration || 0)].forEach(function (v) { tr.appendChild(el('td', { class: 'n' }, String(v))) })
      tbody.appendChild(tr)
    })
    table.appendChild(tbody)
    var wrap = el('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'The last runs, scrollable' }); wrap.appendChild(table); document.getElementById('runs').appendChild(wrap)
    redraw = function () {
      runColumns(document.getElementById('c-cols'), tip, runs)
      lineChart(document.getElementById('c-count'), tip, runs, { title: 'Number of tests', color: '--ink', value: function (r) { return r.total }, axis: function (v) { return String(Math.round(v)) }, read: function (r) { return r.total + ' tests' } })
      lineChart(document.getElementById('c-rate'), tip, runs, { title: 'Pass rate', color: '--pass', min: 0, max: 1, value: function (r) { return r.rate }, axis: function (v) { return Math.round(v * 100) + ' %' }, read: function (r) { return pct(r.passed, r.total) + ' passed' } })
      lineChart(document.getElementById('c-time'), tip, runs, { title: 'Time of a run', color: '--skip', value: function (r) { return (r.duration || 0) / 1000 }, axis: function (v) { return Math.round(v) + ' s' }, read: function (r) { return dur(r.duration || 0) } })
    }
    redraw()
  }

  window.Tracker = T
})()
