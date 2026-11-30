# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

ForgeLedger is an offline-first, single-page tracker for miniature wargaming: paints, tools, miniatures, army projects, a painting queue, painting-skill levels, and a wishlist. The app is plain HTML/CSS/JS with no framework, no runtime dependencies, no build step, and no backend. All data lives in the browser's `localStorage`. `package.json` holds development tools only.

Keep it runnable from `file://`. Browsers refuse to load ES module scripts from `file://`, and service workers don't work there, so don't introduce modules, a bundler, or a service worker unless the project moves to hosting.

## Bug and idea list

`ForgeLedger Bugs.txt`, at the repository root, is the owner's list of bugs and ideas found while using the app. It's grouped by section.

- **At the start of each phase,** read it and put any new items into `ROADMAP.md`, in a phase or under Later.
- **When a pull request fixes an item,** add `(done in PR #N)` to the end of that item's line, in the same pull request.
- **Don't reword, reorder or remove** the owner's lines.

## Branches and releases

- **`dev` collects the work; `main` holds releases.** Each phase is a pull request into `dev`. When a version is ready, a release pull request merges `dev` into `main`.
- **A release:** on `dev`, bump `APP_VERSION` and `package.json`'s `version`, and move CHANGELOG.md's Unreleased notes under the new version and date. Merge `dev` into `main`, then tag the merge commit `v<version>` and publish a GitHub release from its CHANGELOG notes.
- **CI** runs on every push to any branch, so `dev` and phase branches are tested before they reach `main`.
- **Downloads hold just the app.** GitHub builds a release's "Source code" downloads, and Code > Download ZIP, with `git archive`, which leaves out what `.gitattributes` marks `export-ignore`: tests, scripts, the catalogue's source JSON, `package.json`, the bug list, `CLAUDE.md`, `ROADMAP.md` and dotfiles. `tests/release.spec.js` builds the same archive, checks it against an allowlist (the app, the example backup, the README, changelog and licences), checks every file the page loads is in it, and runs the app from it. A new file for developers needs a line in `.gitattributes`; a new file for users needs adding to the allowlist.
- **The bug list's `(done in PR #N)`** names the phase's pull request into `dev`.

## Running and verifying

- **Run:** open `index.html` in a browser. It forwards to `forgeledger_v2.html`, which is the app itself. It works over `file://`. You can also serve the folder with `python3 -m http.server` and open `/`.
- **localStorage is scoped to the origin.** Data saved under `file://` does not appear under `http://localhost:8000`, and data saved under one port does not appear under another. If saved data seems to be missing, check the origin first.
- **Setup:** `npm install`, then `npx playwright install chromium` once. Only the tests and formatter need this; the app doesn't.
- **Tests:** `npm test` runs the Playwright suite in `tests/` against the `file://` page.
  - One file: `npx playwright test tests/app.spec.js`. One test by name: `npx playwright test -g "low-stock"`.
  - Each test gets a fresh browser context, so `localStorage` starts empty.
  - **Reload with `reload(page)` from `helpers.js`, never `page.reload()`.** Under load, Chromium can drop a `localStorage` write made just before a reload, because the theme script reads storage the moment the new page starts. `reload()` hands the storage over in `window.name` and writes back any difference before the app reads it. `seed()` uses it, and `tests/code.spec.js` fails if a test calls `page.reload()`.
  - The auto `pageErrors` fixture in `tests/helpers.js` fails any test where the page throws an uncaught error.
  - Most tests open the app from `file://`. `tests/hosted.spec.js` opens it over HTTP from `tests/serve.js`, a minimal static server that Playwright starts on port 4173.
  - Open the served copy with `openSite(page)`, not `page.goto(SITE)`. `/` is `index.html`, which forwards to the app, and `openSite()` waits for that; otherwise the next step can run on the page being replaced.
  - `npm test` runs Chromium only. `npm run test:all` adds Firefox and WebKit; install them first with `npx playwright install firefox webkit`. CI runs all three.
  - Import `test` and `expect` from `./helpers`, not from `@playwright/test`, so the fixtures apply. `helpers.js` also has helpers for seeding data, filling forms, downloads, and imports.
  - After importing a backup, wait for it to finish before the next step: use `importAndWait()`, or wait for the import's toast. Import works in the background and ends by going to the dashboard, which would undo a page change made meanwhile.
  - In WebKit, Enter in a box whose suggestions are showing closes them instead of submitting. Test quick add with Enter where there are no suggestions (e.g. tools).
- **Paint catalogue:** `npm run catalogue` rewrites `data/paint-catalogue.js` from `data/sources/miniature_paints.json` (see Paint catalogue). Run it after changing the source; `tests/catalogue.spec.js` fails while the file is out of date. Both files are in `.prettierignore`.
- **Example data:** `npm run example` rewrites `examples/forgeledger-example.json` from `js/demo.js` (see Example data). Run it after changing `demo.js`; `tests/demo.spec.js` fails while the file is out of date.
- **Formatting:** Prettier, configured in `.prettierrc`: 2-space indent, 80-column lines, and 120 columns for HTML. Run `npm run format` to format or `npm run format:check` to check. Format before committing.

## Architecture (`js/`)

The code lives in plain `<script>` files that share the global scope. They aren't ES modules, which can't load from `file://`. `forgeledger_v2.html` loads them in this order:

| File            | Contents                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `util.js`       | helpers with no app state: `id()`, `esc()`, `safeColour()`, `safeUrl()`, `amount()`, `toast()`, `download()`, `today()`, `refocus()` |
| `schema.js`     | `APP_VERSION`, storage keys and other constants, `defaults`, `defs`, `column()`, link helpers, `projectStats()`                      |
| `skillguide.js` | `LEVELS`, the `TECHNIQUES` library, `nextStep()`, `practiceNext()` and other skill rules                                             |
| `demo.js`       | the example data (`demoData()`, `demoPhotos()`, `DEMO_FILE_DATE`), and the offer to load, clear or keep it                           |
| `storage.js`    | load, validate, repair, migrate, `save()`, `commit()`, `commitWithUndo()`, backup age                                                |
| `paints.js`     | paint stock helpers (`isLow()`, `lowRecipePaints()`, `stockFromPercent()`), "Used in", and restocks                                  |
| `photos.js`     | photos of miniatures and their models in IndexedDB (open, store, shrink, show, tidy, their part of backups), and the photo viewer    |
| `autosave.js`   | auto-save to a file the user picked: the remembered handle, writes after each save, its status                                       |
| `settings.js`   | Settings: currencies and `money()`, the theme, the shortcuts switch, Erase all data                                                  |
| `wishlist.js`   | adding low paints to the wishlist, the Bought button, and rewards                                                                    |
| `queue.js`      | the painting queue: phases, model cards, Add 1/Add all, moving cards, the board and list views, reordering, the completion prompt    |
| `stages.js`     | the phase editor (Edit board), and moving cards when phases change                                                                   |
| `skills.js`     | the skills page: cards, sliders, the skill profile, practice suggestions, the technique picker                                       |
| `project.js`    | a project's own page (`#/projects/<id>`): its progress, miniatures and board status, photos, wishlist items and rewards              |
| `backup.js`     | JSON backup and import, and CSV export                                                                                               |
| `render.js`     | nav and page switching, the dashboard, list tables, sorting, deadline markers, alerts                                                |
| `suggest.js`    | suggestions as you type: common brands and game systems, plus values you've used                                                     |
| `catalogue.js`  | the paint catalogue: loading it, searching it, the paint form's Find box, quick add, planning recipes with paints you don't own      |
| `forms.js`      | `inputAttrs`, `fieldHtml()`, `openForm()`, `submit()`                                                                                |
| `actions.js`    | quick changes in every list: delete with Undo, one-tap levels, +/− counts, quick add                                                 |
| `app.js`        | mutable state, `db = load()`, event wiring, start-up                                                                                 |

- **Files are grouped by feature.** A feature's drawing and its actions live together, e.g. everything about the queue is in `queue.js`. `render.js` and `actions.js` hold only what every list shares.

- **Only `app.js` runs code at load.** The other files only declare functions and constants, so a function can call anything in any file. Top-level code must only use what earlier files define; for example, `defaults` in `schema.js` calls `id()` from `util.js`.
  - The one exception is a small inline script in `forgeledger_v2.html`'s `<head>`. It sets `<html data-theme>` from the saved theme before the page draws, so a light theme doesn't flash dark. It repeats the key `forgeledger_v2_theme` (`THEME_KEY`), since no other file has loaded yet.
- **Every top-level name is global.**
  - Declaring a `let` or `const` name twice is a `SyntaxError` that stops the app loading.
  - A second `function` with a name already used is worse: it silently replaces the first.
  - `tests/code.spec.js` fails if two files declare the same top-level name.
- **Mutable state lives in `app.js`:** `db` (all user data), `section` (the current section), `editId` (the record open in the form), plus `undo`, `sort`, `recovered`, `memoryOnly`, `upgraded`, `completing`, `buying`, `openUnits`, `openProject`, `viewing`, `newRewards`, `photoDbOpen`, `photoCheck`, `photoUrls`, `autoSave`, `formSection`, `catalogue` and `toastTimer`.

To add a file, add its `<script>` tag before `app.js` in `forgeledger_v2.html`.

**Pages and addresses.** Each section has an address: `#/dashboard`, `#/paints`, and so on.

- **The nav** is `<a href="#/key" data-sec="key">` links, with `aria-current="page"` on the current one.
- **`go(k)`** moves to a section. It sets `location.hash`, which adds a history entry, then calls `show(k)`.
- **`show(k)`** draws a section. It closes open dialogs, resets search, filter and sort, and sets the page title.
- **Back, forward and typed addresses** fire `hashchange`, which calls `show()` for the section in `sectionFromHash()`.
  - Unknown names fall back to the dashboard. `Object.hasOwn` stops names like `toString` from matching.
  - The slash is optional: `#paints` works too.
- **A project's page** is `#/projects/<id>` (see Project pages). `sectionFromHash()` reads the part before any `/`, and `projectFromHash()` the id after `projects/`. `show(k, pid)` shows the page when `pid` names a project that exists, setting `openProject`; otherwise the list, and an address naming a missing project is replaced with `#/projects`. Build its address with `projectHref()`, which encodes the id; escape it like any value.
- **Reloading** keeps the current section, or project page.
- **Clicks on nav links.** The click listener handles plain left-clicks itself. Ctrl, Cmd and Shift clicks are left to the browser, so they open a new tab or window.
- **`index.html` only forwards** to `forgeledger_v2.html`, keeping the hash. The app file keeps its old name, so data saved by earlier versions stays at the same `file://` location.

**Persistence.** `save()` serializes the whole `db` to `localStorage["forgeledger_v2_data"]`.

- **Loading and importing.** Both go through `fromBackup()`: `fillIds()` gives every record a unique string id, `migrate()` upgrades the schema, then the data is shallow-merged onto `defaults`.
- **Adding a collection.** To add a top-level collection, add it to both `defaults` and `COLLECTIONS`.
- **Shape checks.** `problemWith()` checks the data's shape:
  - An import with a problem is rejected whole.
  - Saved data with a problem is repaired with `repair()`. The original string is copied to a `forgeledger_v2_recovered_<ISO time>` key first, and `#alerts` offers a download.
- **Replacing data on import.** When the app already has data, the user must confirm, and the current data is downloaded first.
- **Schema version.** `schemaVersion` is stored with the data. It's currently 7. When stored fields change shape, bump `SCHEMA_VERSION` and add a step to `migrate()`; each step checks the version it starts from. Backups from a newer version are refused.
  - 0 → 1: the version field was added.
  - 1 → 2: each paint's `stock` level is set from its old `remaining` percentage by `stockFromPercent()`. The old `remaining` field stays in the record but is no longer read.
  - 2 → 3: the paint type "Shade" becomes "Shade/Wash".
  - 3 → 4: queue stages became editable (`queueStages`, `queue.stages`). Nothing is converted. The version stops older copies of the app from loading custom stage names they don't know.
  - 4 → 5: miniatures gained `photos`, and backups carry the images in a top-level `photos`. Nothing is converted. The version stops older copies of the app from putting a backup's images into `localStorage`.
  - 5 → 6: the queue became a board of model cards (`cardsFromStages()`). Each item's stage, count done (`stageDone`), split counts (`split`) and own stage list (`stages`) become `cards`, one per model, in the matching board phase: by name, then old default names (`V5_RENAMED`: Basecoating is Painting, Basing is Detailing), then by position. Not started is To do and Complete is Done. An unchanged default stage list becomes the new default phases; an edited one is kept as the board's phases. A model count is capped at `MAX_MODELS` (500). The old fields stay in the item, unread.
  - 6 → 7: projects gained group `photos`. Nothing is converted. The version stops older copies of the app, which don't know these photos are in use, from importing a backup's group photos and then tidying them away.
- **Saving an upgrade.** When `load()` upgrades saved data from an older schema, it sets `upgraded`, and `app.js` saves once at start-up so storage holds the current schema. Repaired data is not saved until the user changes something, so the damaged original is never replaced first.
- **Missing fields.** Existing records are never rewritten field by field, so every reader must tolerate missing or blank fields.
- **Untrusted values.** Field values in imported data are not checked. Treat them as untrusted.
  - **Read data with `parseData()`,** not `JSON.parse`. It drops keys named `toString` or `valueOf` anywhere in the data: JSON can't hold functions, so an object with such a key makes `String()` and `Number()` throw, which would stop a page drawing. No field has either name. `load()` (and so the two-tab reload) and import use it; the recovery copy of damaged data is saved before parsing, so it keeps the original text.
- **Blocked storage.** If storage is blocked, `memoryOnly` is set: the app works in memory and says nothing is saved.
- **Two tabs.** A `storage` event listener reloads `db` when another tab saves, so two open tabs don't overwrite each other.
- **Photos live in IndexedDB,** not in `db` (see Photos). `localStorage` holds only each miniature's photo ids.
- **Settings outside the data.** The keyboard shortcuts setting (`forgeledger_v2_shortcuts`), the theme (`forgeledger_v2_theme`) and whether the queue page opens on the board or the list (`forgeledger_v2_queueview`, `QUEUE_VIEW_KEY`) are separate `localStorage` keys, not in `db` or backups. The currency is in the data (see Settings).
- **The keys keep `v2` in their names,** as does `forgeledger_v2.html`. It was never a version number, and renaming any of them would strand saved data. A `file://` page's storage may be kept per file in some browsers, so renaming the HTML file could too. The version is `APP_VERSION` (see Versions).
- **Backup reminder.** The last export time is kept in `localStorage["forgeledger_v2_last_backup"]`, outside the data. The dashboard warns when there's no backup or the last one is `BACKUP_REMINDER_DAYS` (14) or more days old.

**Backward compatibility.** Users keep and move their data with Export backup and Import, which write and read JSON files. ForgeLedger is open source and runs from a local file, so old backups and existing `localStorage` data must keep loading after any change. Don't rename or repurpose stored fields. Add new fields as optional. A field that is no longer used can stay in old records, as long as nothing reads it.

**Config-driven sections.** `defs` has one entry per collection, in nav order. It drives the nav, page titles, the add/edit form, table columns, the filter dropdown and search. Each entry has:

- `title` and `sub` for the page heading, `nav` if the nav label differs from the title, and `noun` for the form title ("Add paint").
- `swatch` (optional): the key of a colour field to show as a dot beside each record's name in the table, e.g. paints' `colour`. No colour or an invalid one shows a hollow dot.
- `fields`: `{ key, label, type, required, options, atMost, doneWhen, stepper, tones, highFirst, suggest, suggestBy, suggestFrom }` objects.

  - `atMost` names another field this one can't exceed; for example, painted count can't exceed model count. `submit()` checks it with `setCustomValidity`.
  - `doneWhen(record)` on a `date` field turns on deadline markers for that date (see below). Markers stop once `doneWhen` returns true.
  - `stepper: true` on a `count` field shows it in the table with − and + buttons (see Quick edits).
  - `suggest` on a text field gives it suggestions as you type (see Suggestions): the name of a common list in `SUGGESTION_LISTS`, or `true` for your own values only. `suggestBy` narrows them to records whose named field matches the form's (range, by brand). `suggestFrom` lists the collections to take your values from, if not just this one (faction: miniatures and projects). `suggestMore(formValues)` adds values from elsewhere, after yours, such as the catalogue's ranges for the brand.
  - `plan: true` on the recipe's `links` field adds the box for paints you don't own yet (see Paint catalogue).
  - `tones` on a `scale` field colours each option's button when chosen: `good`, `mid`, `bad` or `none`, one per option. `highFirst: true` means the options run from most to least, like paint stock, so sorting reverses them.
  - Each type maps to an input (`inputAttrs` for plain `<input>`s) and a display format (`cellText()` / `cellHtml()`). Blank values display as blank.

  | Type             | Input                       | Notes                                                 |
  | ---------------- | --------------------------- | ----------------------------------------------------- |
  | `text` (default) | text box                    |                                                       |
  | `textarea`       | multi-line box              |                                                       |
  | `select`         | dropdown                    | needs `options`                                       |
  | `link`           | dropdown of `db[f.to]`      | stores a record `id`; shown by name, blank if deleted |
  | `links`          | multi-select of `db[f.to]`  | stores an array of ids; read it with `asList()`       |
  | `date`, `url`    | matching browser input      |                                                       |
  | `color`          | colour picker + "No colour" | a picker can't be empty, so "No colour" saves `""`    |
  | `count`          | whole number ≥ 0            |                                                       |
  | `money`          | number ≥ 0, 2 decimals      | shown with `money()`                                  |
  | `percent`        | whole number 0–100          |                                                       |
  | `level`          | whole number 0–9            | stored as a number                                    |
  | `scale`          | dropdown of `options`       | in tables, one-tap buttons (`setScale()`)             |

- `columns`: the field keys the table shows.
- `computed`: read-only columns calculated from other data, such as `projectStats()` for projects. A computed column is `{ label, type, value(record), html(record) }`, and `column(d, key)` resolves keys from both `fields` and `computed`. `html` is optional: the table shows it instead of `value`, which search, sorting and CSV still use.
- `defaultSort` (optional): `{ key, dir }`, the sort a list opens with (see Sorting).
- `under` (optional): `(record) => html` shown under the record's name in the table, e.g. a project's rewards.
- `page: true` (optional, projects only): each record's name in the table links to its own page.
- `formIntro` (optional): `() => html` shown above the form's fields, e.g. the paint form's Find box.
- `formOutro` (optional): `(record) => html` shown below the form's fields, e.g. a paint's restocks.
- `formSave` (optional): `(o, prev, formData)`, called by `submit()` before saving, for inputs outside `fields` or data kept with the record: it takes their values out of `o` and applies them, e.g. `saveRestocks()`, or a queue item's cards (`saveQueueEntry()`).
- `formStart` (optional): `(record) => values`, what the form shows when it opens, e.g. a queue item's model count from its cards.
- `quickNew` (optional): `() => fields`, added to a record made by quick add, e.g. a queue item's first model card.
- `filter`: the key of the field the filter dropdown filters on.
  - The dropdown lists the field's `options`. A field without options gets the values currently in use, e.g. project game systems.
  - The choice survives saves and resets when you change section.
- `view`: the section element to show. Collections without one use the shared `#listView` with `renderList()` and `renderTable()`. `queue` and `skills` have their own views and renderers.

To add a field, add it to `fields`, and to `columns` if it should appear in the table.

Search (`searchText()`) matches each field and computed value as displayed, so field names and ids never match, and linked records match by name.

**Suggestions.** Text fields with `suggest` get a `<datalist>` (`suggestHtml()`, in `suggest.js`), so the browser offers values as you type and anything can still be entered.

- **The order:** your own values first, most used first, with case differences counted as one; then the common values from `SUGGESTION_LISTS` you haven't used.
- **Which fields:** paint, tool and miniature brand (each with its own common list), paint range (by brand), faction (shared by miniatures and projects) and game system (with common game systems).
- **Paint brands** are spelt as in the paint catalogue, and once it has loaded, its brands and each brand's ranges are offered too (`suggestMore` on the field: `catalogueBrands()`, `catalogueRanges()`).
- **Range follows brand:** when the brand box changes, `updateSuggestions()` (from the form's `input` handler in `app.js`) redraws the range list. If you've used that brand, only its ranges are offered.
- Suggestions are stored values, so they're escaped like everything else.

**Paint catalogue.** About 5,300 paints from 16 brands, with range, code, type and colour. The code is in `catalogue.js`.

- **The data.** `data/sources/miniature_paints.json` is the source as supplied, and `data/sources/additions.json` adds ranges it doesn't have yet, such as Two Thin Coats Dark Arts and Dirty Down (names only; `hex` null means no colour). `data/sources/README.md` says where they came from and holds the licence credits. `scripts/make-catalogue.js` builds `data/paint-catalogue.js` from it, a script defining `PAINT_CATALOGUE` (brands, ranges and types once each, then one short array per paint). It tidies as it goes: varnishes, mediums and thinners get no colour, a paint listed twice in one range becomes one entry with both codes, names lose double spaces and bottle sizes, and types become the app's paint types.
- **Loading.** `data/` is outside `js/`, so the page doesn't load it at start-up. `loadCatalogue()` adds it as a `<script>` the first time it's needed, which works from `file://`, and keeps it in `catalogue` (state in `app.js`). If it can't load, the Find box says so and nothing else changes.
- **Searching.** `findInCatalogue(text)` finds up to 30 paints whose name, brand, range or code contains every word typed, names starting with the text first. Each paint has a unique `label`, like "Mephiston Red · Citadel Base", which suggestion lists offer and `catalogueEntry()` looks up.
- **The paint form** opens with a Find box (`defs.paints.formIntro`, `catalogueFindHtml()`). Picking a paint fills in name, brand, range, type and colour (`fillPaintForm()`), leaving stock, quantity, price and notes alone.
- **Quick add on the paints page** suggests catalogue paints (`#quickCatalogue`). Picking one adds it straight away, with its details, as Full with quantity 1 (`quickCatalogueRecord()`). Straight away, because while suggestions show, WebKit (Safari) takes Enter to close them instead of submitting. Anything else is added by name, as before.
- **Enter in the Find and plan boxes** picks a suggestion and never saves the form (a `keydown` handler in `app.js`).
- **Planning a recipe with paints you don't own.** The miniature form's Recipe paints field has `plan: true`, which adds a box offering your wishlist's paints (category Paint, not yet linked to a paint) and the catalogue. A pick adds a pending option to the recipe, valued `wish:<id>` or `cat:<label>`. `submit()` calls `planPaints()` inside its `commit()`, which turns each into a paint with stock Empty and quantity 0, linked from the wishlist item (a new one for catalogue paints), so Bought restocks it. A catalogue paint you already have, by brand and name, is used instead. Cancelling adds nothing.

**Sorting.** Column headers are buttons (`data-sort`). Clicking one sorts the visible rows by that column, and clicking it again reverses the order. The sort resets when you change section.

- **Each list opens sorted** by its `defaultSort`, so what needs attention comes first: paints by stock (lowest first), tools by condition (worst first), miniatures by status (least finished first), projects by target date (soonest first) and the wishlist by priority (highest first). The header shows ▲ or ▼, and clicking it reverses the order.

- `sortValue()` compares numeric types (`count`, `money`, `percent`, `level`, and computed numbers) as numbers. `scale` fields sort in option order, reversed for `highFirst` fields, so paint stock's last option (Empty) is lowest. Everything else sorts by its displayed text, ignoring case.
- Blanks always sort last.
- Sorting only changes the display; `db` keeps its order.

**Deadline markers.** `dueBadge(date, done)` shows "Overdue", "Due today" or "Due in N days" (up to `DUE_SOON_DAYS`, 14) for a date that isn't done yet. It's used for:

- project target dates (done when `projectDone()`), in the projects table and on the dashboard;
- queue due dates (done when every model is Done, `entryDone()`).

`daysUntil()` reads `YYYY-MM-DD` as a local date, and ignores anything else.

`COLLECTIONS` (used by loading and validation) repeats the collection keys that are in `defs`, so storage code doesn't depend on UI config. Keep the two in step.

**Rendering.** Every renderer rebuilds its container with template-literal `innerHTML`. Imported backups can contain arbitrary strings, so:

- Escape every stored value with `esc()`, including ids in `data-*` attributes and `<option value>`.
- Put a colour into `style` only through `safeColour()`, which accepts hex codes only.
- Render a link only from `safeUrl()`, which accepts http(s) only.
- Turn numbers into numbers before printing them, e.g. skill levels go through `skillLevel()`.
- CSV export puts `'` in front of any cell that starts with `=`, `+`, `-` or `@` (plain numbers excepted), so spreadsheets don't run it as a formula.

`tests/security.spec.js` tries each known injection route. Add a case there when you render a new field.

**Accessibility and layout.**

- **Automated accessibility checks.** `tests/accessibility.spec.js` runs axe-core against WCAG 2.1 and 2.2, levels A and AA. It covers every section, a project's page with a group photo, the empty dashboard's example data offer and notice, the add/edit form, the completion prompt, the board with a unit open and a model being renamed, the queue list and a unit's form with its Models list, the Bought prompt, the reward notice, the board editor, the photo viewer, the keyboard shortcuts list and Settings. It runs at desktop and phone sizes in the dark theme, and at desktop size in the light theme and each colour theme. The colour themes run in Chromium only, since contrast doesn't depend on the browser. New UI must pass it; seed its data so the new elements appear. It opens the app over HTTP (`SITE` in `tests/helpers.js`), because axe reads the stylesheet, and WebKit blocks a page opened from `file://` from reading other local files.
- **Colours are tokens.** Every colour in `styles.css` is a custom property on `:root` (the dark theme), except white text on strong backgrounds. The light theme sets every token again in `:root[data-theme="light"]`, and the same values again for `:root[data-theme="system"]` inside `@media (prefers-color-scheme: light)`. CSS can't share one block between the two, so `tests/settings.spec.js` checks that the light blocks match each other and set every token the dark one does.
  - **Colour themes** are blocks like `:root[data-theme="forest"]`, after the light ones. The dark ones (Forest, Ocean, Amethyst) set only the backgrounds, lines, `--muted` and the accent, and take the rest from `:root`; Parchment is light, so it sets every token. `tests/settings.spec.js` checks that they set only known tokens, that Parchment sets them all, and that every theme in `THEMES` is offered.
  - A new colour needs a token, with a light value that keeps text at 4.5:1 on the backgrounds it's used on, and a Parchment value too. Text colours have their own tokens where a fill colour would be too light, such as `--gold-text` and `--danger-text`.
- **Red backgrounds.** Text on a red background uses `--accent-strong`, not `--accent`. White on `--accent` is under the 4.5:1 contrast minimum.
- **Icon-only buttons** need an `aria-label`, like the board's ◀ ▶ ("Move all 4 of Squad on to Painting") and the list's ↑ ↓.
- **Button sizes.** Row buttons are at least 32px, and 44px on touch screens (`pointer: coarse`). A `pointer: coarse` rule must come after the rule it overrides in `styles.css`: the two selectors are usually equally specific, so the later one wins.
- **Focus.** `:focus-visible` gives every control one blue focus ring. Don't remove outlines.
- **Laptops (≤1440px):** the sidebar is 200px instead of 245px, and the page and table cells have less side padding. Row buttons in tables (`td.rowacts`) may wrap, so the browser only stacks them when a table needs the room. `tests/layout.spec.js` checks, with the example data, that no table scrolls sideways at 1280px. CI's fallback font (DejaVu Sans) is wider than most, so check there, not only locally.
- **Narrow screens (≤850px):** the sidebar footer's text and the "Keyboard shortcuts" button are hidden. The Settings button stays, top right beside the brand. Settings has the shortcuts' off switch and a link to the list, so both can be reached with a tablet keyboard.
- **Phones (≤520px):**
  - The nav is a single scrolling row, and `show()` scrolls the current link into view.
  - The page grid uses `minmax(0, 1fr)`, so wide content can't widen the page.
  - `tests/layout.spec.js` checks that every section fits a 375px screen.

**Events.** A single delegated `click` listener on `document` handles nav links (`a[data-sec]`). For a `<button>`, it runs the entry in `BUTTON_ACTIONS` (in `app.js`) for each `data-*` attribute the button has: `edit`, `del`, `sort`, `scale`, `step`, `recovery`, `wish`, `wishall`, `bought`, `unreward`, `demo`, `photos`, `usedin`, `addreward`, `toolwish`, `toolbought`, `addone`, `addall`, `qview`, `unit`, `move`, `mphoto`, `mname`, `cardup`, `carddown`, `projectwish`, `top`, `up` and `down`.

- `edit` and `del` work in every section because they act on the current section.
- To add a new row action, render a button with a new `data-*` attribute and add an entry to `BUTTON_ACTIONS` that calls a named function in the feature's file.
- Other controls are wired directly in `app.js`.

**Quick edits.** These change a record without opening the form.

- **One-tap buttons (`scale`).** A tap saves the value with `commit()`, then `setScale()` redraws the row and moves focus back to the chosen button.
- **+/− buttons (`stepper`).** `stepCount()` adds or takes 1 with `commit()` and stores the result as a string, like the form does.
  - `stepRange()` sets the limits: never below 0, nor below any field whose `atMost` names this one, nor above this field's own `atMost`. So painted count stays between 0 and model count, and model count can't drop below painted.
  - A button at its limit is disabled. When a press reaches the limit, focus moves to the other button.
  - A blank count shows "–", and + starts it at 1.
- **Redrawing one row.** Both use `redrawRow(record, ...selectors)`. Table rows carry `data-row="<id>"`; `redrawRow` replaces that row and focuses the first selector that matches an enabled control in it. The row doesn't move in a sorted table, and keyboard users keep their place.
- **Quick add.** Each list and the queue have a `.quickadd` form above them, with a "Quick add" button, as against "Add item", which opens the full form: type a name and press Enter. Skills use a picker instead (see Skills). `quickAdd()` clears search and filter so the new record is visible, adds `{ id, name }` with `commitWithUndo`, and keeps focus in the box. `show()` sets the box's placeholder and `aria-label` from the section's `noun`.

**Keyboard shortcuts.** A `keydown` listener in `app.js` handles single keys: N opens the add form, Q focuses quick add (the picker on the skills page), / focuses search, 1 to 8 go to the sections in nav order (`SECTION_KEYS`), and ? opens `#keysDialog`, which lists them.

- They're ignored while a box has focus, with Ctrl, Alt or Cmd, or while any dialog is open.
- WCAG 2.1.4 requires a way to turn single-key shortcuts off. The checkboxes in `#keysDialog` and Settings do that. The sidebar's "Keyboard shortcuts" button, or "Show the shortcuts" in Settings, opens the list even while they're off.
- The setting is kept in `localStorage["forgeledger_v2_shortcuts"]` (`SHORTCUTS_KEY`), outside the data, so it isn't in backups. Missing means on.

**Skills.** The skills view has its own renderer, `renderSkills()`, in `skills.js`. Its data and rules are in `skillguide.js`.

- **Levels.** Each level from 0 to 9 has a name and a meaning in `LEVELS`, e.g. 4 is "Competent". Cards show "4/9 · Competent", and the slider's `aria-valuetext` says the same. "What the levels mean" lists them all.
- **Reading levels.** Read a level with `skillLevel()`, which clamps it to 0–9 and treats junk as 0.
- **The technique library.** `TECHNIQUES` has 20 entries. Each has a `name`, an `about` line, a `difficulty` (one of `DIFFICULTIES`: Easy, Medium, Hard or Expert), the `tools` it needs, if any, and four `next` steps, one per level band: 0–2, 3–4, 5–6 and 7–9.
  - A skill's difficulty is its technique's (`skillDifficulty()`), shown as a pill on its card; a skill of your own has none. The picker lists techniques easiest first, with their difficulty.
  - **Tools.** `TECHNIQUE_TOOLS` names each tool a technique can need, with the tools category a new one goes in and the words (`match`) that, in one of your tools' names, mean you have it; e.g. "Iwata airbrush" counts as an Airbrush. A card's Needs line (`toolNeedsHtml()`) shows each: "you have …", "on your wishlist", or "not in your tools".
  - Add to wishlist (`data-toolwish`, `toolWish()`) adds a Tool item. Bought (`data-toolbought`, `toolBought()`) adds the tool, New with quantity 1, in one `commitWithUndo`; a matching wishlist item comes off the wishlist and gives its name, price and notes (`boughtRecord()`).
  - The first ten match the skills a new install starts with.
  - A skill gets its technique by name, ignoring case and outer spaces (`technique()`). Nothing is stored, so renaming a skill unlinks it.
  - `nextStep(skill)` returns the step for the skill's level, or `""` for a skill of your own.
- **Adding skills.** The skills view's quick add is a picker (`#skillAdd`, `addSkill()`). It lists the library techniques you haven't added, plus "Other", which shows a name box.
  - A name you already have, compared like `technique()`, is refused with a toast.
- **The changed date.** `changed` holds the date the level last changed, as `YYYY-MM-DD`.
  - It's set when the slider moves, when the form saves a different level, and when a skill is added.
  - Older skills have no date. Imported dates may be junk. `daysSinceChanged()` returns `NaN` for both, and cards show no date.
- **Moving a slider** commits on every `input` event, then `updateSkillCard()` updates that card's label, next step and date in place. Replacing the card would interrupt the drag.
- **Skill profile.** A meter list: each skill's name, a bar, and its level as text, highest first.
  - The bar is decorative (`aria-hidden`); the text carries the value.
  - The fill is `--blue` on a darker blue track, at 4.9:1.
  - On phones, the bar moves under the name.
- **Practice next.** `practiceNext()` picks up to three skills:
  - skills unchanged for `STALE_DAYS` (30) come first, oldest first;
  - then easier and lower ones: each step of difficulty counts as two levels, so an Easy skill at 3 comes before a Hard one at 0, and a skill of your own counts as Medium; ties keep list order;
  - skills at 9 are left out.
  - Each pick shows its reason (e.g. "Easy, at 3/9"), plus its next step or, for a skill of your own, your goal.

**Bought.** Each wishlist row has a Bought button (`data-bought`, `bought()`). Whatever happens, the item comes off the wishlist, in one `commitWithUndo` with the rest (`buy()`).

- **Restocks.** An item whose `paint` link points at a paint that still exists sets that paint's `stock` to Full.
  - A quantity of "0" (a paint planned but not owned) becomes "1", and a paint with no price takes the item's: it's the first pot, not a restock.
  - Otherwise quantity and price aren't changed, and `addRestock()` records the purchase in the paint's `restocks` (see Restocks below). The toast names the price.
- **Paint, Tool and Miniature items** are added to that list (`BOUGHT_TO`), built by `boughtRecord()`:
  - they keep the item's `name`, `price` and `notes`, and an http(s) `url` is added to the notes as "Bought from …";
  - new paints start with quantity 1 and stock Full, tools with quantity 1 and condition New, and miniatures with status Unbuilt.
- **A miniature bought for a project** (the item's `project`) joins that project.
- **Other categories,** or none, open `#boughtDialog` to ask where the item goes: Paints, Tools, Miniatures, or nowhere.
  - Terrain suggests Miniatures; anything else suggests nowhere.
  - Apply runs on the form's `submit`, like the completion prompt. `buying` holds the item's id and row while the dialog is open.
- **Focus** moves to the Bought button now in the item's place, or the last one, else the quick-add box (`focusBought()`). After the dialog, this happens in its `close` handler, since closing would otherwise return focus to the removed button.

**Photos.** Miniatures and projects (group photos) can have photos (`photos: true` in their `defs`, listed in `PHOTO_SECTIONS`), and so can the models on the board (see Model photos below). The code is in `photos.js`.

- **Storage.** The images live in IndexedDB: database `forgeledger_photos`, store `photos`, keyed by `id`.
  - Each record is `{ id, type, full, thumb, width, height, added }`. `full` and `thumb` are ArrayBuffers, not Blobs.
  - A miniature's or project's `photos` field holds the ids, in order; the first is the cover. Read it with `photoIds()`, which drops anything that isn't a non-empty string.
- **Where it works.** `photosWork()` checks once, by writing and reading back a tiny record.
  - It works from `file://` and over HTTP in Chromium, Firefox and WebKit. `tests/photos.spec.js` requires it to, and `tests/hosted.spec.js` checks the served copy.
  - Images are ArrayBuffers because WebKit can't store Blobs in IndexedDB from `file://`. A CI probe showed that.
  - Where it fails anyway, for example in a private window or with site data blocked, the viewer shows `#photosUnavailable` and disables Add.
- **Adding.** `photoFromFile()` decodes the file through an `<img>`, which applies EXIF rotation.
  - It shrinks the image to `PHOTO_SIZE` (1600) and `THUMB_SIZE` (320) pixels on the long edge, as JPEG on white.
  - `addPhotoFiles()` stores the images first, then adds the ids with `commitWithUndo`.
  - Files that can't be read (e.g. HEIC on some computers) are named in `#photoStatus`.
- **Showing.** Pages render `<img data-photo="id">` with no `src`; `fillPhotos()` fills them in from IndexedDB.
  - Thumbnail object URLs are cached in `photoUrls`.
  - The viewer's full-size URL is revoked when it changes or the viewer closes.
  - A missing image gets the class `missing`.
- **In the table.** The cover shows beside the name (`coverHtml()`, in `.withthumb`, from `nameCellHtml()`). The row's Photos button shows the count (`photosButtonHtml(x, sec)`).
- **Which collection.** Ids are only unique within a collection, so a project's Photos button carries `data-psec="projects"`, and `openPhotos(id, index, sec)` opens that collection's record; `viewing.sec` remembers it. Removing a photo in a project's viewer leaves model cards alone.
- **The viewer** is `#photosDialog`, state `viewing`. It has a large view, a thumbnail strip (`data-pick`), Add photos (`#photoFile`, `accept="image/*"`, which offers the camera on phones), Make cover photo and Remove photo.
- **Model photos.** A model card can have one photo, its `photo` id (read it with `cardPhoto()`). The board shows a photo button on each model (`cardPhotoHtml()`, `data-mphoto` with `data-q`): its thumbnail, or a camera icon. It opens the viewer for that model (`openCardPhoto()`), where `viewing` has `q` and `card` instead of `id`.
  - For a model, the viewer offers Add photo or Replace photo (one file), and Remove photo; there's no strip or cover. `viewed()` looks up what the viewer shows, for either kind.
  - **A model's photo is also one of its miniature's photos,** when its unit links to one. `setCardPhoto()` changes both in one `commitWithUndo`: a new photo goes at the end of the miniature's photos, a replacement takes the old one's place, and removing takes it off both. Removing a photo in the miniature's viewer takes it off any of its models too.
  - A unit with no miniature keeps the photo on its card only.
  - The miniature's viewer names the model a photo is of (`photoModel()`), e.g. "Photo 2 of 3 · Squad #4". `modelName()` gives a model's name: the unit's, numbered when it has more than one model.
- **Removing never deletes the image straight away,** so Undo can restore it. At start-up, `tidyPhotos()` deletes images that nothing uses (`usedPhotoIds()`: no miniature, project or model card) and that were added more than `PHOTO_KEEP_MS` (a day) ago.
- **Backups.** Export backup (`backupJson()`) adds a top-level `photos` object: `{ id: { type, full, thumb } }`, with base64 bytes, for the photos the data uses (`usedPhotoIds()`).
  - Import takes `photos` out before `fromBackup()`, so it never reaches `localStorage`, and stores the images first.
  - `photosFromBackup()` skips entries with a type outside `PHOTO_TYPES` or bad base64.
  - If IndexedDB can't be used, the data still imports, and the toast says how many photos couldn't be stored.
- **Toasts in dialogs.** A modal dialog makes the rest of the page inert. So `toast()` moves `#toast` into the open dialog, and a capturing `close` listener in `app.js` moves it back. That's how the viewer's Undo stays clickable. Undo redraws the viewer if it's open.

**Example data.** `demo.js` holds made-up data that shows off every feature. The names are invented, so no real brands appear.

- **The offer.** While the app is empty (`!hasUserData()`), the dashboard's `#startNotice` offers "Load example data" (`data-demo="load"`, `loadDemo()`). It's only offered into an empty app, so it never replaces anything.
- **`demoData(base)`** builds the data. Dates count from `base`, so markers like "Due in 5 days" show whenever it's loaded. It sets a top-level `demo: true`.
- **`demoPhotos()`** draws the two example photos on a canvas, as the same records `photoFromFile()` makes, so the repository needs no image files. They're stored before the data is committed; one is also the photo of a painted squad model, which has a name, and a third is the Iron Guard project's group photo. If they can't be stored, the miniatures and models get no photos.
- **While `db.demo` is set,** `#startNotice` offers:
  - "Clear it and start fresh" (`clearDemo()`): back to `defaults`, with Undo;
  - "Keep it" (`keepDemo()`): removes the flag.
- **The example file.** `examples/forgeledger-example.json` is the same data as a backup, photos included. Its dates are fixed at `DEMO_FILE_DATE`. `scripts/make-example.js` (`npm run example`) writes it from the app's own code in Chromium, formatted with Prettier.
- **Encoding.** Images are encoded with `canvas.toDataURL`, not `toBlob`. `toBlob`'s callback can stall in headless browsers, and it once hung the example photos in tests.

**Settings.** `#settingsDialog` opens from the sidebar's Settings button (`openSettings()`, `renderSettings()` in `settings.js`). Each control is wired directly in `app.js`.

- **Theme.** `setTheme()` sets `<html data-theme>` to one of `THEMES` and saves it under `THEME_KEY`: `dark`, `light`, `system`, or a colour theme, `forest`, `ocean`, `amethyst` or `parchment`. Missing or junk means dark, and so does a theme an older copy of the app doesn't know, since no CSS block matches it. `system` follows `prefers-color-scheme`.
- **Currency.** `db.currency` is an optional top-level field holding a code from `CURRENCIES` (12 of them, each with a name and a fixed locale for formatting). Read it with `currencyCode()`, which treats a missing or unknown code as GBP.
  - `money()` formats with `Intl.NumberFormat` in that currency's locale, e.g. "€4.50" or "4,50 kr". Amounts are never converted.
  - Money fields' labels are getters (`get label()`) that call `priced()`, e.g. "Cost (€)", so they follow the setting.
  - `setCurrency()` saves it with `commit()` and redraws. Since it's part of the data, it goes into backups.
  - `withCurrency(next)` keeps the current choice when data is replaced by something without one: an older backup, the example data, or clearing the example data. Erase all data doesn't keep it.
- **Auto-save to a file** (`autosave.js`). It uses the File System Access API (`showSaveFilePicker`), which only Chromium-based browsers have; elsewhere `#autoSaveStatus` says so and Choose is hidden.
  - The picked file's handle is kept in IndexedDB: database `forgeledger_files`, store `handles`, key `autosave`.
  - `autoSave.state` is `off`, `on`, `paused` (the browser wants permission again, as it does after a restart; Resume asks) or `error`.
  - `save()` calls `scheduleAutoSave()`. Once changes stop for `AUTOSAVE_DELAY` (1.5s), `writeAutoSave()` writes `backupJson(db)`, photos included. Only one write runs at a time; a change during a write writes again afterwards.
  - A successful write sets the last backup time, like Export backup.
  - The status shows in Settings and in the sidebar (`#autoSaveState`).
  - `tests/settings.spec.js` tests it in Chromium by replacing the picker with a file in the origin private file system, over HTTP. Start-up with a remembered file is tested by giving `loadAutoSave()` a stand-in handle, not by reloading: CI's headless Chromium crashes when it reads a private-file-system handle back from IndexedDB after a reload.
- **Erase all data** (`eraseAll()`) asks first, stops auto-save (so its file keeps the data), downloads a backup, then resets `db` to `defaults` and deletes every stored photo. There's no Undo.

**Versions.** `APP_VERSION` in `schema.js` is the app's version, e.g. "1.0.0". It must match `version` in `package.json`; `tests/settings.spec.js` checks. It's shown in the sidebar and Settings (`.appversion`).

- **Releasing a version:** bump both, move the Unreleased notes in `CHANGELOG.md` under the new version, and tag the merge commit `v<version>`.
- **Backups record it.** `backupJson()` puts `appVersion` first. Import takes it out before `fromBackup()`, so it never reaches `localStorage`, and the toast names it when it isn't this version. A backup refused for a newer schema names its version too. Both cut it to 20 characters, and toasts are text, not HTML.
- **It's separate from `SCHEMA_VERSION`,** which only changes when stored fields change shape. A currency, for example, is a new optional field, so it didn't need a schema change.
- `examples/forgeledger-example.json` has no `appVersion`, so it doesn't change with every release.

**Mutation pattern.** Never change `db` and call `save()` directly. Use `commit(() => { /* change db */ })`: it snapshots `db`, applies the change, and saves. If saving fails, it restores the snapshot, shows an error, and returns `false`. Afterwards, call `renderNav()` (nav badges show item counts) and the renderer for the affected view.

**Undo.** `commitWithUndo(change, message)` commits a change and shows `message()` with an Undo button, which restores a copy of `db` from just before the change.

- **Deletes** go through `remove(section, id)`, which uses `commitWithUndo`. There is no confirmation dialog.
- **Unlinking on delete.** Deleting a record clears every `link` field and removes the id from every `links` array that points at it. For example: miniatures in a deleted project, queue items for a deleted miniature, or recipes that used a deleted paint.
- **Undo never reverts later work.** Every `commit()` clears the copy, and so does a change from another tab.

**The painting board.** The queue page shows the queue as a board (the default) or a list; Board and List (`data-qview`, `setQueueMode()`) switch, and the choice is kept outside the data (`QUEUE_VIEW_KEY`). The code is in `queue.js`.

- **Model cards.** A queue item is a unit; its `cards` are its models, `{ id, phase }`, one per model. Read them with `cardsOf()`, which drops anything that isn't an object with a string id; `fillIds()` gives cards ids, unique across the board. `q.models` is kept equal to the number of cards, for the form and older readers.
- **Phases.** `boardPhases()`: To do (`FIRST_PHASE`), the phases in `db.queueStages` (cleaned by `cleanPhases()`), else `DEFAULT_PHASES` (Building, Priming, Painting, Detailing), then Done (`LAST_PHASE`). To do and Done are fixed. `cardIndex()` gives a card's place; a phase the board doesn't have counts as To do. At most `MAX_PHASES` (20) phases, names up to `MAX_PHASE_NAME` (40) characters.
- **The board** (`boardHtml()`): a column per phase, `.phase` with `data-phase`. In each, the units with models there, in queue order (`unitHtml()`): a heading with the unit's name and count, and ◀ ▶ that move all of its models in that phase.
  - A unit with more than one model there opens to list them (`data-unit`, `toggleUnit()`; open units are `openUnits`, keyed by id and phase). Each model card (`.mcard`, `data-mcard`) is numbered by its place in the unit and has its own photo button (see Photos) and ◀ ▶. A unit with one model in a phase has the photo button on its heading.
  - In a narrow column (laptops), a model card wraps its ◀ ▶ onto a second line.
  - **Model names.** A model shows its name (`cardName()`, at most `MAX_MODEL_NAME`, 40, characters), else its number in the unit, `#3` (`cardLabel()`). The label is a button (`.mname`, `data-mname` with `data-q`, `modelLabelHtml()`); `startRename()` swaps it for a box (`.mrename`). Enter or leaving the box saves with Undo (`renameModel()`); Esc puts it back; a blank name brings the number back. `modelName()` gives the full name, "Kael (Squad)" or "Squad #3", for labels, toasts and the photo viewer. A unit's heading with one of its several models in that column shows that model's label too. The board's name style is scoped to `button.mname`: the skill profile has its own `.mname`.
  - ◀ ▶ (`data-move`, `data-from`, `data-dir`, and `data-mcard` for one model, `stepCards()`) move cards with Undo. Moving one model opens its unit in the new phase, so it stays in view and keeps focus.
  - **Reordering a unit's models.** The order of a unit's `cards` numbers its models and orders them in each column. Dragging a model onto another of its unit's models in the same column puts it before or after that one (`placeCard()`, with Undo), whichever half it's dropped on; that model shows `.dropbefore` or `.dropafter` meanwhile, and the column isn't marked. The non-drag way is the queue item form's Models list (below).
  - **Dragging** (pointer events, in `app.js`): a unit's heading moves all its models in that phase; a card moves one. A mouse drags from anywhere but the arrows, photo buttons and the rename box; a finger or pen uses the ⠿ grip (`touch-action: none`), so the board still scrolls. Nothing starts until the pointer moves 6px, so a click is still a click, and the click that ends a drag is swallowed. A copy (`.ghost`) follows the pointer and the column under it gets `.drop`. WCAG 2.2's dragging rule is met by ◀ ▶.
  - The board scrolls sideways inside itself when its columns don't fit (`grid-auto-columns: minmax(150px, 1fr)`).
  - A column's units and model cards are only as wide as the column (`grid-template-columns: minmax(0, 1fr)` on `.phasebody` and `.mcards`), so a long name is cut short rather than pushing into the next column.
- **Moving cards** (`moveCards()`) goes through `commitQueue()`, so the miniature follows. When a move leaves every model of a linked unit Done, the completion prompt opens.
- **The list** (`queueItemHtml()`): units in priority order, each with its model count, due date, a progress bar (each step filled with the share of models past it; `aria-valuetext` is `countsText()`, e.g. "Priming 2 · Painting 1"), low recipe paints, and Top, ↑, ↓, Edit and Delete. Reordering (`reorderQueue()`, `moveQueueItem()`, or dragging the ⠿ handle) sets the order the board shows units in.
- **Add 1 and Add all** on a miniature's row (`data-addone`, `data-addall`, `addModels()`, buttons from `addButtonsHtml()` in `render.js`) put its models on the board, in its queue item (made at the end of the queue if it has none), with Undo.
  - Painted models go to Done; the rest start where its status says (`startPhase()`): Built after the building phase, Primed and In progress after priming (else building), otherwise To do. A card in a phase has finished the phases before it. Phases are found by name (`BUILD_PHASE` "build" or "assembl", `PRIME_PHASE` "prim").
  - Add 1 adds an unpainted model while there is one. Both are disabled once every model is on the board (`modelsLeft()`). Adding doesn't change the miniature: the cards agree with it.
  - The status is untrusted, so it's looked up with `Object.hasOwn`.
- **Keeping the miniature in step.** `commitQueue(q, change, message)` is a `commitWithUndo` that calls `syncMiniature(q)` in the same commit, so Undo reverts both, and the toast adds what changed. The form's save and the phase editor call it too.
  - `syncMiniature()` counts the miniature's cards in all its queue items (`miniCards()`). Built once every card is past the building phase, Primed once every card is past priming, In progress once any card has finished a phase after priming.
  - While every one of its models is on the board, the board is in charge both ways: the status is exactly that (Unbuilt before any of it, when the board has a building or priming phase), and the painted count is its cards in Done. A Complete miniature stays Complete while every card is Done.
  - While some of its models aren't on the board, it only moves forward: a status is never lowered, the painted count never drops, and Complete is left to the completion prompt.
- **The queue item form** shows its card count as its model count (`formStart`), and a Models list (`formOutro`, `modelsFormHtml()`): each model's number, name box and phase, with ↑ ↓ (`data-cardup`, `data-carddown`, `moveModelRow()`, which renumbers the rows with `numberModelRows()`). Saving (`saveQueueEntry()`, `formSave`) applies the list's order and names first (`mcard` and `mcardname`, read with `getAll()`; models added meanwhile keep their place after), then the count: it adds cards at To do, or takes cards off, the least advanced first; blank keeps them. Quick add makes a unit with one card at To do (`quickNew`).
- **Edit board** (`#editBoard`, `#phasesDialog`, `stages.js`) renames, reorders, adds and deletes phases between To do and Done.
  - Each row keeps the name it started with in `data-orig`, so Save can tell a rename from a delete. Moves shift the neighbouring row, so the pressed button keeps focus. The last phase can't be deleted.
  - `savePhases()` checks names with `setCustomValidity`: not blank, not repeated, not To do or Done.
  - `applyPhases()` saves them to `queueStages` and moves every card in one `commitWithUndo`: `phaseMap()` maps each old phase to its new name, and a deleted phase to the next kept (else the one before). Miniatures whose models moved follow.
- **`queueWork(q)`** is a unit's work in models for project progress: each card counts its phase's share of the board (To do 0, Done 1), added as whole steps and divided once, so ten models at 3/5 make exactly 6.

**Project pages** (`project.js`). Each project has a page, like the dashboard for one project, at `#/projects/<id>` (see Pages and addresses). `render()` calls `renderProject()` while `openProject` is set; it sets the page title itself, so an edit shows at once, and goes back to the list if the project is gone.

- **What it shows:** four metrics (progress, painted of owned, spent of budget, target date); the progress bar, with where the project's models are on the board (`cardsText()`); each of its miniatures (`projectMinis()`) with status, painted count, where its models are, low recipe paints, and Add 1, Add all and Photos; units on the board for the project with no miniature; its group photos first, with Add group photos, then every photo of its miniatures and of those units' models (`data-photos` with `data-psec` and `data-at`, or `data-mphoto`); its wishlist items and rewards (`projectWishes()`), with Bought (rewards once unlocked), expected cost, Add wishlist item (`data-projectwish`, a wishlist form with the project chosen) and Add reward; and its notes.
- **Units on a project** (`projectUnits()`) are those linked to it, or to one of its miniatures.
- The header's Add item is hidden; Edit project edits it in place. "← All projects" is a nav link.

**Completing a unit.** When a move leaves every model of a unit Done (`entryDone()`) and the unit links to a miniature, `askComplete()` opens `#completeDialog`. It offers to mark the miniature complete, with painted count equal to its model count, and to take the unit off the board. Apply runs on the dialog form's `submit`, not its `close`, so the change happens during the click. The painted count has already followed the board by then, so the prompt's own change is the Complete status.

**The add/edit form.** `openForm(sec, obj)` opens the form for collection `sec` on any page, and `submit()` saves to `db[formSection]`; the page's own `section` isn't changed. So "Add reward" on the projects page opens a wishlist form, and saving redraws the projects page. `obj` is the record to edit, or, without an `id`, starting values for a new one. If saving fails, the form stays open so nothing typed is lost.
**Data semantics:**

- `FormData` returns strings, so numbers are stored as strings. Consumers wrap them in `Number(...)`. Only `level` fields are converted (and clamped to 0–9) on save.
- Editing a record merges the form's fields into it (`{ ...record, ...form }`). Fields the form doesn't show are kept, such as a paint's restocks or fields from older versions.
- Link fields hold a record `id`:

  - `miniatures.project` and `queue.project` point at projects.
  - `queue.miniature` points at a miniature. It's set when a miniature is queued from its row; items queued before this field existed have none.
  - `queue.cards` is not a link: it's the unit's model cards, `{ id, phase }`, plus an optional `photo` id and `name` (see The painting board and Photos). The top-level `queueStages` holds the board's phases between To do and Done.
  - `queue.stage`, `queue.stageDone`, `queue.split` and `queue.stages` are from schema 5 and earlier. The 5 → 6 migration turned them into cards; they stay in old records, unread.
  - `miniatures.photos` is not a link: it's an array of photo ids in IndexedDB, cover first (see Photos). It's optional.
  - `tools.brand` and `miniatures.brand` are optional text fields, added after 1.0.0; older records have none. They're in the form and search, not the tables.
  - `miniatures.paints` is a `links` array of the paints in its recipe. The older free-text `recipe` field is still there, labelled "Recipe steps".
  - `skills.changed` is not a link: it's the date the skill's level last changed (see Skills). It's optional.
  - `wishlist.rewardFor` points at the project a reward belongs to, and `wishlist.rewardAt` is the percent it unlocks at (see Rewards).
  - `wishlist.project` points at a project the item is for; it shows on the project's page. It's optional, added in 2.0.
  - `projects.photos` is not a link: it's an array of the project's group photo ids, cover first (see Photos). It's optional, added in schema 7.
  - The top-level `demo` is `true` while example data is loaded (see Example data). It's optional.
  - `paints.restocks` is not a link: it's an optional list of `{ date, price }`, one per pot bought again (see Restocks). Read it with `restocks()`, which drops anything that isn't an object.
  - `wishlist.paint` points at the paint a wishlist item restocks. `addToWishlist()` sets it when a low paint is added from the dashboard, and the dashboard uses it to show "On wishlist".

  Older data can still hold links to deleted records; these display blank, and saving the record clears them. Imported `links` values may not be arrays; `asList()` treats anything else as empty.

- Paint stock is `stock`, one of `STOCK_LEVELS`: Full, Good, Half, Low or Empty, or `""` if unknown. A paint is low (`isLow()`) when its stock is Low or Empty. Low recipe paints are flagged in three places:

  - the miniatures table;
  - queue items in the list that aren't done;
  - the dashboard's stock warnings, which say how many queued miniatures need each low paint.

- `projectStats(p)` calculates a project's `models`, `painted`, `spent`, `goal`, `progress` and `percent` from the miniatures and queue items linked to it. Only `target` and `budget` are entered by hand. Older records may still contain hand-entered `complete` and `spent` fields; these are ignored.
  - `goal` is `target`, or the models owned when `target` is blank.
  - `progress` is counted in models, and includes work in progress:
    - `queueWork(q)` gives each of a unit's model cards its phase's share of the board. To do is 0 and Done is 1.
    - A miniature counts the larger of its painted count and its queue items' work, up to its model count, so nothing is counted twice.
    - Queue items linked to the project but to no existing miniature add their work.
  - `percent` is `progress` out of `goal`, rounded down (after adding 1e-9, so a share added as fractions, 5.999… for 6, still rounds right) and capped at 100, so 100% means done. The projects table's Progress column and the dashboard bar show it.
  - `projectDone()` is `progress` reaching `goal`.
- **Rewards.** A wishlist item with `rewardFor` (a project link) is a reward. It unlocks when that project's progress reaches `rewardAt` percent; a blank `rewardAt` means 100.
  - `reward(w)` gives `{ project, at, percent, unlocked }`, or null for an item that isn't a reward or whose project is gone. Unlocking compares the exact progress, not the rounded `percent`.
  - The wishlist's Reward column is computed: `rewardText()` for search and sorting, and `rewardHtml()` for the Locked or Unlocked pill.
  - `commit()` notes which rewards are unlocked before a change and after it (`noteRewards()`). Newly unlocked ones join `newRewards`; ones locked again (for example by Undo) leave it.
  - `#rewardNotice` shows `newRewards` on every page, each with Bought (the wishlist's `data-bought`) and Dismiss (`data-unreward`). The list lasts for the session only. Import clears it, since a backup's rewards weren't unlocked just now.
  - The dashboard's Rewards card lists every reward, unlocked first, with Bought on unlocked ones.
  - The projects table shows each project's rewards under its name (`projectRewardsHtml()`, through `defs.projects.under`), with an "Add reward" button (`data-addreward`, `addReward()`) that opens a wishlist form for that project at 100%.
- **Used in.** The paints table's computed "Used in" column counts the miniatures whose recipe (`paints`) includes each paint (`usedIn()`, in `paints.js`). Its button (`data-usedin`) opens `#usedInDialog`, which lists them with their project and status. Sorting by it puts unused paints first.
- **Links to projects.** A `link` field to projects (a miniature's project, say) shows as a link to the project's page (`cellHtml()`), as do project names on the dashboard and in the projects table.
- The dashboard's "Recorded spend" adds up `price` across paints, tools, and miniatures, plus every paint's restocks (`recordedSpend()`). Each `price` is added as entered; it is not multiplied by `quantity`. The spend card says how much of it went on restocks.
- **Add prices up with `amount()`** (`util.js`), never `Number(x.price || 0)`: it counts a blank, junk or negative price as 0. A single `NaN` would make the whole total `NaN`, which `money()` shows as 0. Recorded spend, wishlist exposure and a project's spend use it.
- **Restocks** (`paints.js`). A paint's `restocks` list records pots bought again, `{ date, price }`, with the date as `YYYY-MM-DD` and the price as typed.
  - Bought on a restock adds one (`addRestock()`), dated today with the wishlist item's price.
  - The paint form lists them below its fields when editing (`formOutro`, `restocksHtml()`), each with a Remove box, plus a box to record one bought today. `saveRestocks()` (`formSave`) applies them on save and takes the boxes out of the record. Saving without using them leaves the stored list as it is.
  - Prices are added with `amount()`, so junk adds nothing; dates show only when they're text or a number.
- Prices are shown in the currency chosen in Settings (see Settings), GBP by default.
