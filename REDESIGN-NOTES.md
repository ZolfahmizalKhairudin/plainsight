# Plainsight 5.0: "Studio"

The 4.x green palette and footer painting stay. On top of them, 5.0 adds an
interactive layer inspired by micro-interaction libraries such as bencho.dev
(ideas only; all code is our own). Routes, data and page behaviour are unchanged.

- **Command bar.** Ctrl K (⌘ K on Mac) or `/` opens a search over pages,
  display and text-size settings, sign out, and your four latest reports and
  three latest drafts. Arrow keys, Enter and Esc work; it is a native `<dialog>`
  with a combobox and listbox. The top bar has a Search button for it.
  Logic: `services/commands.js` (tested in `tests/commands.test.js`).
- **Rolling numbers.** Home and admin counts and the risk score roll into place
  (`components/RollingNumber.jsx`); screen readers get the plain number.
- **Panel spotlight.** A soft green light follows the pointer across panels,
  and stat tiles lift slightly (`services/pointerEffects.js`).
- **Reading progress.** A thin line under the top bar, using CSS scroll
  timelines (browsers without them simply don't show it).
- **Headers.** Geist display headings; page eyebrows are chips with a pulse.
  Baskervville is kept for agreement wording.
- **Landing.** A status island that walks through an example review, a rising
  headline with a sheen, a drafting-grid backdrop, a moving strip of clause
  types, tilting illustrations, magnetic buttons and crosshair corners.
- Everything that moves stops for visitors who ask for reduced motion, and
  pointer effects are off on touch screens.

# Plainsight: redesign, clean-up and performance notes

A record of the version 4.2 pass. Each step was a separate pull request, checked
by comparing the computed style of every element on 22 pages (desktop, tablet,
phone, dark mode, hover and focus states, menus and dialogs) before and after.
Unless noted, nothing changed on screen.

## Look and feel
- One button system: three sizes, one radius, solid green primary, outlined
  secondary, red danger. Dark-mode danger buttons have readable text.
- One field style for inputs, selects and textareas, and one surface style for
  every card-like panel (`styles/fields.css`, `styles/surfaces.css`).
- Contract review actions sit in one row, with Delete set apart.
- Accessibility fixes: darker secondary grey in light mode, readable profile
  cover text on any photo, dark-mode sort button contrast, labelled fields.

## Code organisation
- Eleven layered global stylesheets became topic files in `frontend/src/styles/`
  (see the README for the list and load order). Rules that could never apply
  were removed; page-only rules moved to their page's stylesheet.
- The largest components were split into folders of smaller parts
  (`pages/results/`, `pages/create-agreement/`, `pages/document-editor/`,
  `pages/landing/`, `pages/analyse/`).
- Inline styles moved into CSS files.
- JavaScript is formatted with Prettier (`frontend/.prettierrc.json`).

## Performance
- Splash screen minimum cut from 3 s to 0.7 s.
- Self-hosted, preloaded fonts; no Google Fonts request.
- Every page is lazy-loaded, and the current page starts downloading during the
  session check. The main stylesheet is about 22% smaller because page styles
  load with their page.
- Backend lists load related records in batches; new index on each user's
  analyses; less work on Vercel cold starts.

## Quality checks
- Front-end tests (`npm test`) and backend tests (`pytest`) run on every push
  and pull request through GitHub Actions, together with a production build.
- Sign-in is limited to 10 failed attempts per account per 15 minutes.
