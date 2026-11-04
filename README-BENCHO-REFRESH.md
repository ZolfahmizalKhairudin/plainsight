# Plainsight interface refresh

## Install on the existing Render setup

1. Extract `plainsight-bencho-refresh.zip` on your computer.
2. Open the existing GitHub **3.1** branch. Copy the included `frontend/src/`
   files into that same path, replacing matching files and adding the new ones.
   Do not upload the ZIP itself or create a second nested frontend folder.
3. Copy the three included Markdown files to the repository root. Keep the
   third-party notice with the source.
4. Commit the changes to **3.1**. Render should deploy that commit when
   auto-deploy is enabled. Check that the live deployment shows the new commit.
5. Reload the app. If an installed shortcut still shows an old build, fully
   close it and open it again after the deployment completes.

Keep all other files. No backend files, package changes, environment variables,
database changes, Docker settings or Render settings are required.

## What changed

- Shared material styling refreshes the landing page, member workspace,
  analysis and report/history pages, agreement creator, editor, account pages,
  comparison and administration.
- Navigation, upload/paste options, recent-work filters and the landing-page
  wording demo use a sliding highlight measured from the actual control size.
  It adjusts when the font size or available width changes.
- Text entry and document editing have an animated character meter adapted from
  Bencho's free Context meter. It shows actual character counts, not AI token
  estimates or invented loading percentages.
- Request progress uses a three-dot activity animation and an ordered stage
  list driven by the existing server events. Cancellation preserves the input.
- Glass surfaces, edges, focus states, input fields and restrained press/hover
  motion are consistent across the app. Green colours and Instrument Serif
  headings remain.
- At very narrow widths the navbar shows the Plainsight mark without the word
  label, keeping font/theme/menu controls inside the viewport. Its accessible
  name remains Plainsight.

The document editor stays accessible from Analyse. Admin document titles remain
censored, document contents remain owner-only, and existing delete controls
remain available.

## Validation

- Production Vite build passed with the original dependency set.
- 49 responsive layout checks passed in Chromium using same-origin frames at
  320px, 390px, 768px and 1440px widths. Checks cover default, large and
  extra-large text settings across the main signed-in pages. No page-wide
  horizontal overflow was found in those cases. Wide admin tables scroll
  inside their own container.
- Manually checked light/dark themes, selection highlight sizing, mobile menu
  closure, Analyse-to-editor access, editor paste/edit/suggestion tabs, live
  character counts, and streamed progress/cancellation with preserved input.
- UI checks used isolated local fixture responses. They did not use real user
  documents, a production database or a live AI provider. They do not establish
  real-device Safari/Firefox parity or retest AI accuracy.
- All backend files and deployment/dependency configuration were compared
  against the previous archive and are byte-for-byte unchanged.
- Motion/transparency fallbacks remain in the CSS. System theme and text-size
  preferences remain available.

No Bencho subscription or runtime connection is needed. See
`THIRD-PARTY-NOTICES.md` for the free component's MIT notice.
