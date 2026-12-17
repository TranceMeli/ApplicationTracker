// Configuration of the Allure report (Allure 3, started through frontend/package.json, see TESTING.md "Allure dashboard").
// A plain object on purpose: this file lives in the project root, where the `allure` package is not installed.
export default {
  name: 'Bewerbungs Tracker, Testreport',
  output: './allure-report',
  // Every layer writes into its own folder below allure-results/ (backend, frontend, browser-chromium, ...).
  resultsDir: ['./allure-results/*'],
  // The last 20 runs, kept in a file that the workflow stores between the runs.
  historyPath: './allure-history/history.jsonl',
  historyLimit: 20,
  plugins: {
    awesome: {
      options: {
        reportName: 'Bewerbungs Tracker, Testreport',
        singleFile: false,
        logo: 'logo.svg', // copied next to the report by scripts/report.mjs
        theme: 'auto', // follows the system, light and dark are both available in the report
        reportLanguage: 'en',
        groupBy: ['parentSuite', 'suite', 'subSuite'],
      },
    },
  },
}
