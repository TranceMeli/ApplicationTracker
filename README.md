# Application Tracker

![Status](https://img.shields.io/badge/WORK%20IN%20PROGRESS-F4CE14?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-092E20?style=for-the-badge&logo=django&logoColor=white)
![Vue.js](https://img.shields.io/badge/Vue.js-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
[![Tests](https://img.shields.io/github/actions/workflow/status/TranceMeli/ApplicationTracker/tests.yml?branch=main&style=for-the-badge&label=Tests&logo=githubactions&logoColor=white)](https://github.com/TranceMeli/ApplicationTracker/actions/workflows/tests.yml)
[![Test dashboard](https://img.shields.io/badge/Test%20Dashboard-Allure-C6E03B?style=for-the-badge&labelColor=1F2328&logoColor=C6E03B)](https://trancemeli.github.io/ApplicationTracker/)

A web app for people who apply for jobs: it keeps every application from the first contact to the final answer in one place, with the status, the dates to remember and the documents you sent. It runs on your own computer and stores everything locally. The backend is a Django REST API with a SQLite database, the frontend is a Vue 3 single-page app built with Vite.

The project is under active development, so features and the data model may still change. The app has no login and is meant for local use (see [Security](docs/API.md#notes)).

<p align="center">
  <a href="https://trancemeli.github.io/ApplicationTracker/"><img src="frontend/src/assets/screenshot/dashboard.jpg" alt="The test dashboard: the tests in three levels (backend, frontend logic, browser), the browser matrix for Chromium, Firefox and WebKit" width="96%"></a>
  <br><sub>The <a href="https://trancemeli.github.io/ApplicationTracker/">test dashboard</a> is rebuilt after every push to main (<a href="TESTING.md#allure-dashboard">how</a>).</sub>
</p>

<p align="center">
  <img src="frontend/src/assets/screenshot/preview-list.jpg" alt="Applications as a list, every row shaded in the color of its status, with the sidebar, the Today panel and filters" width="48%">
  <img src="frontend/src/assets/screenshot/preview-detail.jpg" alt="Detail panel docked beside the list, with priority, status bar and tabs" width="48%">
</p>
<p align="center">
  <img src="frontend/src/assets/screenshot/preview-board.jpg" alt="Board with one column per status, from planned to withdrawn" width="48%">
  <img src="frontend/src/assets/screenshot/preview-stats.jpg" alt="Statistics with the path of the applications as a diagram and a table of the applications behind it, with position and where each one stands" width="48%">
</p>
<p align="center">
  <img src="frontend/src/assets/screenshot/preview-overview.jpg" alt="Overview with the Today panel, the number of applications per status and the next dates" width="48%">
  <img src="frontend/src/assets/screenshot/preview-calendar.jpg" alt="Calendar with interviews, follow-ups and tasks, and what is overdue" width="48%">
</p>
<p align="center">
  <img src="frontend/src/assets/screenshot/preview-dark.jpg" alt="Dark theme with the filter menu open" width="62%">
  <img src="frontend/src/assets/screenshot/preview-mobile.jpg" alt="The list as cards on a phone, with the bar at the bottom" width="21%">
</p>

The screenshots show fictitious demo data; companies, people and addresses are made up.

## Features

- **Track applications** with company, position, contact person, dates, status, tags, notes and a history of every status change. The status workflow is planned, unsure, applied, interview, offer, rejected, ghosted and withdrawn, shown by color, icon and text.
- **Today panel** with the follow-ups that are due, the next interviews and the applications that have waited more than 21 days for an answer.
- **Documents in one place:** drop files anywhere on the page or paste them with Ctrl+V. The inbox proposes the application, the kind (cover letter, CV, certificate, complete application) and a file name such as `2026-11-17_Müller_GmbH_Anschreiben.pdf`. PDFs, images and text open in a viewer.
- **Five pages:** an overview, the applications, a calendar of interviews, follow-ups and tasks, documents and the statistics, in a sidebar on a wide screen and a bar at the bottom on a phone, where rows become cards.
- **Four views** (list, cards, board with drag and drop, map) with live search, filters and a result count, sortable columns, favorites, a priority, a checklist per application, a mark for positions that are no longer available, and bulk actions. Deleted entries stay in a trash for 7 days and a message offers "Undo".
- **Saved views:** three built-in views above the filters (open, waiting for an answer, follow-up due) with their counts, and your own: save the current search and filters under a name.
- **Statistics that lead somewhere:** the numbers show how things develop (sent compared with the 30 days before, the oldest overdue follow-up) and open the list with exactly those applications when you click them. Under the diagram, a table lists every application with its position and where it stands (no answer, answered, rejection, ghosting), and it can be saved as CSV.
- **Sankey diagram with table and export:** the path of the sent applications is also shown as a table (from, to, count, share) and can be saved as an SVG or PNG picture for a document or slide, or as a CSV file, followed by a list of the applications behind it (company, applied on, Stelle or Initiativ).
- **Quick add:** paste the link of a job posting and the company is read from it. Forms show errors at the field, keep a draft and ask before unsaved entries are thrown away.
- **Statistics** with the response rate, the days until an answer and a Sankey diagram from sending to the outcome.
- **Your data stays yours:** CSV, XLSX, ODS and JSON import with a preview, CSV export, a calendar file (.ics) for follow-ups and interviews, and backups of the database and the uploaded files.
- **Accessible and configurable:** light and dark theme, German and English interface, keyboard access, WCAG AA contrast, a layout for phones, and fields that can be switched on and off or moved between sections.

The complete list is in [docs/FEATURES.md](docs/FEATURES.md).

## Download for Windows

You do not need to know anything about GitHub or programming:

1. Open the [latest release](https://github.com/TranceMeli/ApplicationTracker/releases/latest) and download **Bewerbungstracker-Windows.zip**.
2. Extract it (right click, Extract all), for example into your Documents.
3. Double-click **Tracker starten**. The browser opens by itself.
4. The first time, Windows may say it protected your PC because the program is not signed. Click **More info** and then **Run anyway**.

Your applications are saved in the folder `Bewerbungstracker` inside your Documents, so a new version never touches them. Close the black window to stop the tracker. Nothing to install, no account, and the data never leaves your computer. For macOS and Linux, or to work on the code, use the installation below.

## Prerequisites

- Python 3.12 or newer with `pip` and `venv`
- Node.js 20 or newer with `npm`
- No database server and no account: SQLite ships with Python. Two optional features contact outside services: the address lookup (OpenStreetMap Nominatim) and the company logos (DuckDuckGo, off by default).

## Installation

```bash
git clone https://github.com/TranceMeli/ApplicationTracker.git
cd ApplicationTracker

# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows
# source .venv/bin/activate       # macOS and Linux
pip install -r requirements.txt
python manage.py migrate

# Frontend
cd ../frontend
npm install
```

`manage.py` uses the Python of `backend/.venv` by itself if it exists, so activating the environment is optional.

To use the tracker without a second terminal, build the frontend once with `npm run build` in `frontend/`. The backend then serves it, and `python backend/start_tracker.py` starts everything, keeps the data in a folder of your own (Documents on Windows, your home folder elsewhere) and opens the browser.

## Quick start

Start the backend first and the frontend in a second terminal:

```bash
cd backend
python manage.py runserver
```

```bash
cd frontend
npm run dev
```

Open http://localhost:5173. Without an address `runserver` takes the first free port from 8000 on and writes it to `backend/.port`, where the frontend finds it. If you start Django on a port of your own, tell the frontend with `API_URL` (see [Configuration](#configuration)).

## Usage

1. Press **New application**, paste the link to a job posting and the company is filled in. Add the position, choose Planned or Applied and press **Add**.
2. Click a row to open the details. Change the status in the header; the history logs it. Drop the cover letter and CV on the page, check the proposed company and name, and file them.
3. Come back to the **Today panel**: it tells you which follow-ups are due and which applications have been quiet for too long.

More, such as import and export, the views, fields and keyboard use, is in the [usage guide](docs/USAGE.md).

## Configuration

Everything works without configuration. These variables change the defaults:

| Variable | Used by | Description | Default |
|---|---|---|---|
| `API_URL` | frontend dev server | Address of the Django backend | read from `backend/.port`, otherwise `http://localhost:8000` |
| `TRACKER_DATA_DIR` | backend | Folder for the database, the uploaded files and the backups | the `backend/` folder |
| `TRACKER_FRONTEND_DIR` | backend | Folder of the built frontend that the backend serves at `/` | `frontend/dist` |
| `E2E_BROWSER` | browser tests | `chromium`, `firefox` or `webkit` instead of Microsoft Edge | Microsoft Edge |
| `E2E_WEB_PORT`, `E2E_API_PORT` | browser tests | Ports of the frontend and the backend started for the tests | 5190 and 8021 |

```bash
API_URL=http://localhost:8001 npm run dev          # macOS, Linux, Git Bash
$env:API_URL="http://localhost:8001"; npm run dev  # PowerShell
```

Restart the dev server after changes to `vite.config.js`. The display settings (theme, language, fields, home address) are stored in the browser, not on the server. The Django settings, including `DEBUG` and `SECRET_KEY`, are in `backend/config/settings.py` and are set up for local use.

## Tests

The tests have three layers: Django tests for the API, Vitest for the frontend logic and Playwright for the real app in the browser (Edge, Chromium, Firefox or WebKit). They run on every push through GitHub Actions.

```bash
cd backend && python manage.py test        # API
cd frontend && npm test                    # frontend logic
cd frontend && npm run test:e2e            # browser tests
```

The browser tests start their own backend and frontend with a throw-away database, so your real data is never touched. What each layer covers and how to write new tests is in [TESTING.md](TESTING.md).

## Contributing

Bug reports and ideas are welcome. How to set up the project, run the tests and what to keep in mind is in [CONTRIBUTING.md](CONTRIBUTING.md). Technical background is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), the REST API is described in [docs/API.md](docs/API.md).

## Help and support

Questions and bugs go to the [issue tracker](https://github.com/TranceMeli/ApplicationTracker/issues). Please say which operating system and browser you use and, for a bug, which steps lead to it.

## License

No license has been chosen yet, so all rights are reserved by the author.
