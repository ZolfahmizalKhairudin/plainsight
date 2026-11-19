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
