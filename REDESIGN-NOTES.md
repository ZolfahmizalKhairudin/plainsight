# Plainsight — redesign and performance pass

## Look and feel
- `frontend/src/Refined.css` (loaded last) is now the single source for buttons, fields and surfaces:
  - Buttons: three sizes (36 / 42 / 48 px; 40 / 44 on touch screens), one radius, no gloss.
    Primary = solid green, secondary (`btn--ghost`) = white with a fine border, Delete (`btn--danger-ghost`) = red text and outline.
  - Fields: plain white inputs with a visible border and a focus ring (instead of tinted green fills).
  - Cards: flat surface, thin border, soft shadow (the glass sheen and rim highlights are retired).
- Contract review: actions are one tidy row — **Ask Us** first, tools next, **Delete** set apart at the end.
- Flagged clauses: neutral cards with a coloured left edge; the risk badge and quote tint carry the level.
- Create agreement: fixed the broken "Your saved drafts" bar on phones.

## Performance
- Splash screen minimum cut from 3 s to 0.7 s (still waits for the session check).
- Removed the Google Fonts request (DM Sans / Instrument Serif were overridden by the self-hosted Geist and Baskervville anyway); the self-hosted fonts are now preloaded from `index.html` instead of a chained CSS `@import`.
- The guest landing page is lazy-loaded, so signed-in members no longer download it.
- React and the router are split into a separate long-cached `vendor-react` chunk.
- The build writes `.gz` copies of text assets; the FastAPI server sends them to browsers that accept gzip and adds cache headers (`/assets/*` immutable for a year, everything else revalidated). The NDJSON progress stream is untouched (no global compression middleware).
- No live blur behind the sticky navbar and no fixed page background, both of which repaint on every scroll.
- Auth context value is memoised so pages do not re-render on unrelated provider updates.
- Deleted three unused PNGs from `frontend/public` (7.9 MB) that no page referenced.

## Code tidy-up
- **Global CSS merged.** The eleven global stylesheets (`index.css`, `liquid-glass.css`, `AppRefresh.css`,
  `LiquidGlass.css`, `Readability.css`, `ReviewTools.css`, `BenchoRefresh.css`, `InterfacePolish.css`,
  `VersionFour.css`, `PlainsightGlass.css`, `Refined.css`) are now two files in `frontend/src/styles/`:
  - `base.css`, loaded before the liquid-glass library's stylesheet;
  - `finish.css`, loaded after it (it adjusts the library's controls, so it must come second).
  Each section is labelled with the layer it came from, in the original cascade order.
- **Dead CSS removed** (only what can provably never apply): 113 selectors for classes no component uses,
  347 declarations that a later or stronger rule always overrides, one unused animation.
  Minified global CSS went from 151 KB to 130 KB (about 14% smaller).
- **`!important` left in place.** Each one was checked; every remaining one is still needed
  (reduced-motion, print and mobile-menu rules, and overrides of more specific older rules).
- **JavaScript formatted with Prettier** (`frontend/.prettierrc.json`). Very long one-line JSX is now
  split over readable lines. The compiled output is identical, so behaviour is unchanged.
  Run `npx prettier --write "src/**/*.{js,jsx}"` in `frontend` to keep it consistent.
- **Checked:** computed styles of every element were compared before and after across 21 pages,
  4 screen setups (desktop, tablet, phone, dark mode), hover and focus states, the mobile menu and
  opened dialogs (313 page states in total). Nothing changed apart from loading-timing noise.
