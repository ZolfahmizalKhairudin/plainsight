# Plainsight 5.0: visual redesign ("Ledger")

A new look for every page. Only the style layer and three markup details
changed; routes, components, data and behaviour are the same as 4.2.

- **Palette.** Cool paper (`#f5f5f2`), ink-navy text (`#161a22`) and one
  ink-blue accent (`#2b45a6`; `#a9bcff` in dark mode) replace the sage green.
  Risk colours are unchanged. Every text pair checked at 4.5:1 or better.
- **Type.** Headings use Geist at weight 620 with tight tracking
  (`--font-display`). Baskervville is kept only for agreement wording, such as
  flagged excerpts and the sample contracts (`--font-document`), so contract
  text always reads as a document.
- **Surfaces.** Panels are flat white sheets with a hairline edge; glass blur,
  glow and the drifting background are gone. Corners: 10px panels, 8px controls.
- **Top bar.** A full-width strip with a hairline, not a floating pill. The
  active page is marked by a sliding underline.
- **Landing hero.** The headline sits left with the intro and buttons beside it;
  the clause demo spans the full width below. Section headings sit on a rule.
- **Footer.** A compact ink band. The painted courtroom image is no longer
  shown (the file stays in `public/`).
- **Brand.** Logo, favicon SVG, splash and manifest colours moved to ink and
  blue. The PNG and ICO icons still carry the 4.x colours.

Checked with the front-end tests, the backend tests, a production build, a
browser run through sign-in, navigation, theme and text size, history, sorting,
the source viewer, document chat, profile, settings and sign-out at desktop
and phone sizes, and screenshots of 20 pages in light and dark mode.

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
