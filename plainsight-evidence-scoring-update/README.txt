PLAINSIGHT — EVIDENCE-BASED CATEGORY SCORING AND PROFILE BUTTON SPACING

INSTALL
1. Extract this ZIP.
2. Open plainsight-evidence-scoring-update/files.
3. Upload the backend and frontend folders from files into the root of your existing GitHub repository, replacing the matching files. Do not upload the outer folder as the project root.
4. Commit on the branch connected to Render, for example: Improve evidence-based risk scoring and profile button spacing
5. Wait for the deployment to finish, refresh the website and run a NEW analysis.

This update includes all modules needed for the new scoring. You can install it whether or not you reverted the earlier category-score-fix commit. No new dependency, database migration or environment variable is needed. Keep your existing GEMINI_API_KEY and GEMINI_MODEL configuration.

Previously saved reports retain their original findings and scores. Upload/analyse their documents again for the new method. This ZIP is a source patch; it has not changed your live GitHub repository or deployment.

WHAT CHANGED
- All five categories use one scoring rubric: liability, payment, intellectual property, confidentiality and termination.
- AI findings must have an actual contiguous document excerpt of at least 15 characters. Whitespace and typographic quote/dash differences are normalized. Invented, paraphrased and nonmatching quotes are excluded from scoring. A matching quote establishes text provenance, not that the model's interpretation is correct.
- Duplicate or substantially overlapping passages in the same category contribute once, retaining the strongest severity. Repeated copies of the same clause do not add to the score.
- High, medium and low findings contribute 70, 40 and 20 respectively. Each category starts with its strongest finding. The next three distinct findings add 20%, 10% and 5% of their severity weights. Results are rounded and capped at 95. Overall risk uses the same rule across all findings, so a serious individual category is not hidden by averaging in zero categories.
- Unsupported model-supplied numerical scores are replaced by scores computed from the accepted findings. A category receives zero when it has no scored finding.
- Up to 30 findings are retained, with each scored category represented. Scores use only the displayed findings, so readers can inspect their evidence. If the limit is reached, the summary says so.
- The AI review prompt checks the entire supplied document, schedules, context, mutuality, exceptions, notice/cure periods, payment conditions, agreement type and English/Malay wording. It asks for exact excerpts and cautions against treating routine commercial provisions as automatically unfair. The existing provider/model setting is retained.
- Built-in checks for all five categories supplement the AI review and provide a fallback during provider failure. They check explicit uncapped liability, broad exclusions, discretionary payment, price changes, non-refundable payments, termination without notice/cause, selected long-notice renewals, IP transfers/licences and confidentiality wording.
- Negative cases include retained existing IP, transfers of deliverables after full payment, restricted project licences, trade-secret-only indefinite protection, payment deadlines, mutual indirect damage exclusions, termination for material breach and several negated formulations. These examples are not an exhaustive language model.
- Findings show whether they came from AI review or a built-in check. The summary clearly identifies fallback-only reports and rejected quotes. Balanced documents can produce an empty findings list with a clear explanatory message.
- The Profile picture Change picture and Remove buttons have a consistent 10px gap horizontally and vertically when wrapped, without the old left-margin indentation.

TRY AFTER DEPLOYMENT
Upload sample-risky-clauses.txt: its intentionally adverse clauses should produce non-zero results across all five categories. Then upload sample-balanced-clauses.txt: the built-in checks should give zero; a live AI review may identify contextual concerns and therefore differ. These samples are for software testing only, not for use as agreements. Also try a real document and inspect each quoted passage and explanation.

VALIDATION
17 local backend tests passed, covering all categories, positive English/Malay examples, balanced/negated clauses, quote grounding, typographic normalization, duplicates, diminishing contributions, long documents, visibility limits, mock AI responses, provider fallback and real API/database storage.
Production frontend build passed. Browser checks exercised actual TXT upload, report retrieval/reload, all five category values, a balanced empty-state report, source labels and profile button gaps at desktop/390px/320px in both themes, with no browser runtime errors.
Live Gemini calls were mocked in provider tests. No accuracy percentage or legal expert benchmark has been established. These scores are heuristic review indicators, not probabilities of loss or legal conclusions. The rule checks are deliberately bounded and may miss contextual risks or flag acceptable wording. Results also depend on document extraction quality and the configured AI model. A zero does not mean an agreement is safe or complete.
