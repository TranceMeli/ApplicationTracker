# Testing

The tracker has three layers of automated tests. Each layer catches a different kind of mistake, so they complement each other instead of repeating each other.

| Layer | Tool | Where | Tests | Runs against | Takes |
|---|---|---|---|---|---|
| Backend | Django `TestCase` | `backend/application/tests.py`, `test_launcher.py` | 58 | the API with a temporary test database | a few seconds |
| Frontend logic | Vitest + jsdom | `frontend/tests/` | 107 | single functions, no browser | about 5 seconds |
| Browser (end to end) | Playwright + Edge, Chromium, Firefox or WebKit | `frontend/e2e/` | 106 | the real app with its own backend and database | about 3 minutes |

## Quick start

```bash
# Backend (from the project root)
cd backend
python manage.py test

# Frontend logic
cd frontend
npm test

# Browser tests
cd frontend
npm run test:e2e
```

Requirements: the Python packages from `backend/requirements.txt`, `npm install` in `frontend/`, and Microsoft Edge for the browser tests (it is part of Windows). To use another browser, install it once (`npx playwright install chromium`, `firefox` or `webkit`) and set `E2E_BROWSER` to `chromium`, `firefox` or `webkit` (default: `edge`), in PowerShell for example `$env:E2E_BROWSER='firefox'; npm run test:e2e`. All four pass; a few tests are skipped where a browser cannot do what the test needs (a script-made paste event in Firefox, the clipboard permissions outside Chromium, Tab onto links in WebKit).

Useful variations:

```bash
python manage.py test application.tests.KindTests      # one backend test class
npx vitest                                             # frontend logic in watch mode, reruns on every save
npx vitest run tests/calendar.test.js                  # one frontend file
npx playwright test e2e/documents.spec.js              # one browser file
npx playwright test -g "viewer"                        # browser tests whose name contains "viewer"
npx playwright test --headed                           # watch the browser while the tests run
npx playwright test --ui                               # interactive runner with time travel
```

If a browser test fails, Playwright keeps a screenshot and a trace in `frontend/test-results/`. Open the trace with `npx playwright show-trace <path>/trace.zip` to step through the test and see what the page looked like at every action.

## Your real data is safe

The browser tests never touch your own applications:

- They start their own backend on port **8021** and their own frontend on port **5190**, so a running tracker on 8000/8001 and 5173 does not interfere.
- The backend gets `TRACKER_DATA_DIR`, which points to a new folder in the temporary directory. The database, the uploads and the backups of the tests all live there. `backend/config/settings.py` reads this variable, without it the real folders are used.
- Every browser test starts by emptying that test database.

The Django tests use Django's own temporary test database and a temporary media folder.

## Backend tests

`backend/application/tests.py` calls the REST API the way the frontend does and checks the responses and what ends up in the database. Uploaded files and outgoing network requests (logo lookup) are replaced or placed in temporary folders.

| Test class | What it protects |
|---|---|
| `AttachmentApiTests` | Upload of documents including the type "complete application", a name sent with the upload is kept and cleaned, validation of file type and size, renaming a document (the file extension stays, bad names are rejected), attachments are part of the application response. |
| `ApplicationApiTests` | Search also finds the contact person, ordering by a relation is ignored (no leaking of other tables), files are removed with an application that is purged from the trash, the admin session works without a CSRF token. |
| `ImportTests` | Duplicates are skipped without warnings, a dry run saves nothing, an update changes existing rows and resets stale coordinates. |
| `LogoApiTests` | Invalid domains are rejected without a request, an icon is fetched once and then served from disk, a missing icon is remembered, an unreachable service is not remembered (so it is tried again later). |
| `TrashAndBulkTests` | Delete moves to the trash and restore brings it back, entries older than seven days are removed for good, bulk status change and bulk delete, bad bulk input is rejected, an import does not touch companies in the trash. |
| `HistoryTests` | Creation and status changes are logged automatically, notes can be added and removed but system entries cannot, an import writes creation entries. |
| `TagAndDueTests` | Tags are cleaned, filtered and counted, due follow-ups show up in the statistics, the company list. |
| `BackupTests` | The backup zip contains the database and the uploads. |
| `KindTests` | The type is empty by default, filters combine with the status, entries without a type can be listed, the built-in names (Stelle, Initiativ, Vermittler and their English or alternative spellings such as Recruiter) become their keys, custom types filter independent of case, a too long type is rejected, the bulk type change, the import reads the type column and the old status word, the statistics count the types. |
| `FrontendServingTests` | The built frontend is served at the root with its files, the page is not cached while the hashed files are, without a build the root redirects to the API, and the API routes stay untouched. |
| `test_launcher.py` | The start program for people who just want to use the tracker: the data folder (Documents on Windows even when OneDrive moved it, the home folder elsewhere, `TRACKER_DATA_DIR` wins), finding a tracker that already runs and ignoring a leftover file, skipping a taken port, and a real start in a subprocess that serves the page, writes the data into the chosen folder and does not start a second server when started again. |
| `UpdatedAtTests` | The change date follows every save and cannot be set by hand, also for bulk changes. |

## Frontend logic tests

These tests call plain functions from `frontend/src/` and compare the result with the expected value. jsdom provides `localStorage` and `document`, so no real browser is needed. The Vue components themselves are covered by the browser tests.

| File | What it protects |
|---|---|
| `kind.test.js` | Type names and their translation, the fixed colours of the built-in types and the stable colour of every other type (independent of case), the list of known types with counts. |
| `fields.test.js` | Field settings: defaults, broken or old stored settings, locked fields stay visible, fields added in a later version are switched on once, a damaged layout is repaired, moving fields and sections, own sections can be added, renamed and removed (built-in sections cannot), reset. The module is loaded fresh for each test because it reads the browser storage at import time. |
| `calendar.test.js` | The `.ics` export: follow-ups only while an answer is awaited, interviews always, escaping of special characters, month and year change, lines of at most 75 bytes even with umlauts. |
| `exporter.test.js` | The CSV export: header, translation of status and type, quoting of semicolons, quotes and line breaks, favourites. |
| `logo.test.js` | Which domain is used for the logo (link or e-mail, but not job boards or free mail providers), the company name guessed from a link including applicant portals, initials, adding `https://`. |
| `geo.test.js` | Straight-line distance, the "ca." label for an approximate location, the home address stays in the browser, an unknown or broken stored view falls back to the list. |
| `constants.test.js` | Today's local date, days between two dates also across the change to summer time, date format per language, when a follow-up is due. Time is faked, so the tests give the same result every day. |
| `today.test.js` | What the Today panel lists: due follow-ups with the days since, upcoming interviews in date order, applications that wait for an answer for more than 21 days (not those with an answer, an interview date or an already due follow-up). |
| `validate.test.js` | The checks of the form fields: company required, links with or without `https://`, mail and phone links, e-mail addresses. |
| `draft.test.js` | The draft of the quick dialog in the browser storage: save, load, clear, broken data. |
| `inbox.test.js` | The inbox logic: the kind of document from words in the file name, the company found in the file name (ignoring case, umlauts and legal forms such as GmbH, the longer name and the newer application win), typed text matched to an existing company, the proposed name `Date_Company_Kind.ext` without characters that file systems reject, numbering of equal names, files that are not allowed or too large. |
| `relative.test.js` | Dates in words: heute, morgen, gestern, in n Tagen, vor n Tagen (also across the change to summer time and for full timestamps, in both languages) and how late an overdue follow-up is. |
| `views.test.js` | Saved views: comparing filters, the three built-in views, only well-formed stored views are loaded, the same name replaces a view, long names are shortened, unknown filters are dropped. |
| `trend.test.js` | The sent applications of the last 30 days compared with the 30 days before, including the exact border and applications without a date. |
| `sankey.test.js` | The geometry of the Sankey diagram (only nodes and ribbons with applications, everything inside the picture, ribbon width equals node height), the table of flows with count and share, the CSV of the table in both languages, and the SVG export: self contained with the light colours, names, counts, title and a white background, special characters escaped. |
| `calendarview.test.js` | The days of the calendar page: adding days and months across the end of a month and a year, weeks that start on Monday, the month grid with its four to six weeks, and which dates become events (interviews, awaited follow-ups, open tasks with a date), their order and what is overdue. |
| `directory.test.js` | The page Documents: the files of all applications, newest first, and the search over several words. |
| `sentlist.test.js` | The list of applications behind the diagram: type names (Stelle, Initiativ, Vermittler, own types), newest first with the undated ones last, where each one stands (no answer, answered but open, or the outcome including ghosting), and its CSV with the columns company, position, applied on, type and status in both languages. |
| `i18n.test.js` | Placeholders, fallback to the key, switching the language. One test compares German and English in the source and fails when a text exists in only one language. |

## Browser tests

The tests in `frontend/e2e/` open the real app in a browser (Edge by default, Chromium, Firefox and WebKit on request) and click through it like a person. Test data is created directly through the API (`api.create(...)` in `e2e/helpers.js`), the result of an action is then checked both on the page and, where it matters, by asking the API what was saved.

Every test starts with an empty database, German, the light theme and the list view. A test also **fails when the browser console shows an error**, even if the page looks fine.

| File | What it covers |
|---|---|
| `list.spec.js` | Search and "reset filters", the empty state, sorting in three steps, the quick add dialog with duplicate warning and the type "Vermittler", changing status and type in the detail dialog, the history with notes and the empty note error, deleting with confirmation and undo, bulk status change. |
| `documents.spec.js` | Attaching a file with the chosen type, rejecting a file type that is not allowed, the viewer (PDF, text, Word without preview), switching with the arrow keys, Escape closing first the viewer and then the detail view, renaming with the extension kept and cancelling with Escape, pasting a screenshot with Ctrl+V from any tab, dropping a file on the detail view, copying an image as an image and a PDF as its address, deleting a document. |
| `usability.spec.js` | The Today panel (due follow-ups, interviews, long waiting, narrowing the list from a card, hiding it for good), the result count with search and status, error messages at the field in the quick dialog and in the full form (also in a folded section), `https://` added to a typed link, the question before unsaved entries are thrown away (Cancel, Escape, backdrop, edit form), the draft of the quick dialog, confirmation of saving and of a status change with undo, the skip link, the announced result count. |
| `inbox.spec.js` | Files dropped or pasted on the page open the inbox with the application, the kind and the name proposed, the page announces the drop, files are stored under the proposed names, a missing company is asked for at the field and can create a new application (status planned), "all files belong to", opening from the Daten menu and choosing files, not allowed files are shown and skipped, switching the automatic naming off (remembered) and editing a name keeps the extension, closing with waiting files asks first. |
| `overview.spec.js` | Saved views (counts, narrowing, saving under a name, after a reload, deleting), statistics that open the list, the trend next to the sent number, the table (company first, relative dates, a rejection in red and an overdue date in amber), bulk actions (result message, skipped ones, undo, select all matches, export of the selection), the list of errors on top of the form with links, the other applications at the same company, and no horizontal scrolling at the width of 200 % zoom. |
| `checklist.spec.js` | The checklist (usual tasks, ticking, progress, a date that has passed, removing, English), the priority (set, taken back, filter) the status Zurückgezogen (chosen in the list, left out of Offen, a column on the board) and the status Ghosting (chosen in the list, shown in its own color, left out of Offen, a rejection shown in red and ghosting not). |
| `calendar.spec.js` | The calendar page: interviews, follow-ups and tasks on their day, a click opening the application, overdue and this week, moving by month, the week and list views, "+n weitere", and English with the .ics file. |
| `states.spec.js` | The states of the screens: the loading placeholder with a row for every application, a lost connection that keeps the list and offers to try again, the save button that shows it is busy and cannot be pressed twice, and an error at a field that has a symbol and a text. |
| `pages.spec.js` | The navigation (sidebar on a wide screen, bar at the bottom on a phone with "Mehr"), the rows as cards on a phone, the overview, the page Documents, and the detail panel that docks on a very wide screen. |
| `closed.spec.js` | The mark "Stelle nicht mehr vorhanden": set and taken back in the detail view without touching the status, ticked in the form, the badge in the list, the filter that hides these positions, and the English texts. |
| `flow.spec.js` | The Sankey diagram as a table with count and share, the export as an SVG file without any dependence on the page, as a PNG image (signature and width at double size) and as a CSV file with the byte order mark, the list of the applications behind the diagram (company, position, day sent, Stelle or Initiativ and where it stands, only sent applications, newest first) with its CSV file, and the English texts and file name. |
| `stats.spec.js` | The top tile counts only applications that were really sent, the response rate and the days until the answer (from the response date and, as a fallback, from the logged status change), the Sankey diagram uses only sent applications, the type counts including "Vermittler". |
| `data.spec.js` | CSV export (with the byte order mark Excel needs), the calendar file, the backup zip, a CSV import that skips duplicates, hiding a table column in the field settings. |
| `views.spec.js` | The board (drag and drop and the status select as the keyboard alternative), the remembered view, dark mode that survives a reload, switching to English, phone width without horizontal scrolling and with the floating add button, opening the detail view from the card view. |

### Which browser

`E2E_BROWSER` picks the browser: `edge` (default), `chromium`, `firefox` or `webkit`. On GitHub the browser job runs the whole suite in Chromium, Firefox and WebKit, one job per browser. A few tests are skipped where a browser cannot do what the test needs, and each skip says why in the code:

| Test | Skipped in | Why |
|---|---|---|
| A screenshot or a file pasted on the page (`documents.spec.js`, `inbox.spec.js`) | Firefox | Firefox ignores the data of a paste event that a script creates. The paste itself is not broken, the test cannot simulate it there. |
| Copying an image or a PDF address (`documents.spec.js`) | Firefox, WebKit | Only Chromium has the clipboard permissions the test grants. |
| The skip link as the first stop of the Tab key (`usability.spec.js`) | WebKit | WebKit does not stop at links with the Tab key by default. |

On a Windows machine with all three installed, the whole suite took about 3 to 9 minutes per browser. Firefox is the slowest.

### How the browser tests are built

- `playwright.config.js` starts both servers, sets the browser, the viewport and the German locale, and runs the tests one after another (`workers: 1`) because they share one database.
- `e2e/helpers.js` has the `api` helper (create, change, list, upload, clear), the shared `test` that resets the app state and watches the console, and a few small helpers such as `rowOf(page, 'Company')`.
- `e2e/fixtures/sample.pdf` is a minimal valid PDF. Other files (a PNG, a Word stand-in, CSV text) are created inside the tests, so no further binary files are needed.
- The texts the tests look for are the German interface texts. When you rename a label in `frontend/src/i18n.js`, the matching test has to be updated.

## The Windows package

The build of the package checks itself: `python packaging/build_windows.py --smoke` unpacks nothing and installs nothing on your computer, it assembles the folder in a temporary directory, starts the program of that folder with its own Python and a temporary data folder, and fails when the page or the API do not answer. The `Release` workflow on GitHub runs it before every release. It does not test the interface of the package, which is the same one the browser tests cover.

## Allure dashboard

After every push to `main` GitHub Actions builds a dashboard from the results of all three layers and publishes it on GitHub Pages: **https://trancemeli.github.io/ApplicationTracker/**. The start page shows the numbers at a glance (tests per layer, pass rate, time, the browser matrix, the trend of the last 20 runs, the failing and the slowest tests). The link "Full report" opens the complete Allure report with every suite, test case, error message, screenshot and trace.

How it is put together:

1. **Results.** Each layer writes Allure results next to its normal output, into its own folder below `allure-results/` in the project root: `backend/` (pytest with `allure-pytest`, the same `TestCase` classes), `frontend/` (the `allure-vitest` reporter in `vite.config.js`) and `browser-<browser>/` (the `allure-playwright` reporter in `playwright.config.js`). The normal commands (`python manage.py test`, `npm test`, `npm run test:e2e`) work as before.
2. **Labels.** `scripts/report.mjs collect` gives every result the label `parentSuite` (Backend, Frontend-Logik or Browser), the browser tests also `browser`, and writes `environment.properties` (system, versions, commit, branch).
3. **Report.** `allurerc.mjs` configures Allure 3 (Awesome report, history of the last 20 runs in `allure-history/`). `scripts/dashboard-data.mjs` reads the built report and writes the numbers for `dashboard/index.html`, a single file without libraries. Nothing on the page is typed in by hand.
4. **Publishing.** `.github/workflows/tests.yml` uploads the results of every job as an artifact. `.github/workflows/report.yml` runs after it for pushes to `main`, builds the report and deploys the folder `site/` (start page and `report/`). Pull requests are not published, their results stay as artifacts of the run.

Build it on your computer (the folders `allure-results/`, `allure-report/`, `allure-history/` and `site/` are not committed):

```bash
cd backend && pip install -r requirements-dev.txt && python -m pytest --alluredir=../allure-results/backend
cd ../frontend && npm test
cd frontend && npm run test:e2e   # writes allure-results/browser-edge (E2E_BROWSER changes the name)
cd frontend && npm run report     # collects, builds allure-report/ and site/
cd frontend && npm run report:open
```

Run `npm run report:clean` first when you want a report of one run only: the reporters add to `allure-results/` and do not remove the results of earlier runs. The page `site/index.html` reads `data.js` next to it, so open `site/` through a web server (`npx serve site`) or push it to Pages, some browsers refuse to load `report/` from `file://`.

**Setting up GitHub Pages once:** in the repository settings, under "Pages", choose "GitHub Actions" as the source. Without it the `Test dashboard` workflow builds the report but cannot publish it.

## Writing new tests

- **A new backend rule or endpoint:** add a method to a fitting class in `tests.py` (or a new `TestCase`). Name it after the behaviour, for example `test_bulk_kind_change_sets_and_clears`.
- **A new helper function in `frontend/src`:** add `frontend/tests/<name>.test.js` and import the function directly. If the module reads the browser storage when it loads, import it fresh as `fields.test.js` does (`vi.resetModules()` and a dynamic `import`).
- **A new screen or interaction:** add a test to the matching `e2e/*.spec.js`, create the data with `api.create`, and prefer roles and visible texts (`getByRole`, `getByText`) over CSS classes. Use `expect.poll(...)` against the API when something is saved in the background.
- **Labels for the dashboard:** a test appears in the dashboard without any change. To add more detail, use the Allure functions of the adapters, for example `import * as allure from 'allure-js-commons'` in Vitest or Playwright (`await allure.feature('History')`), or `allure.dynamic.feature("History")` with `import allure` in a backend test (see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)).
- **A bug fix:** write the test first, see it fail, then fix. The `.ics` line folding is an example: the test with 200 umlauts failed, and the fix in `calendar.js` made it pass.

## What is not covered

- Safari on macOS and iOS (WebKit on Windows is tested, but it is not the same), mobile browsers and other operating systems.
- Dragging a document out of the app into an e-mail or onto the desktop. The browser starts that drag outside of the page, which tests cannot follow.
- Whether the proposed company and kind are right for your own file names. The rules are covered with examples, but real names vary.
- The map view (it needs the online map tiles and the address lookup) and the real logo service.
- Visual details such as exact colours and spacing. The colour contrast was checked once by hand and with a script during the redesign, but it is not part of the test suite.
