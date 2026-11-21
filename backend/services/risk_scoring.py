"""Deterministic, evidence-grounded indicators. Scores are not probabilities."""
import re
import unicodedata
from services.category_checks import CATEGORIES, WEIGHTS, visible_flags

VERSION = 'evidence-v4'

# Scoring v4: every supported finding takes a share of the room left below 100.
# One finding alone lands exactly on its own band (high 60, medium 35, low 15);
# each further finding raises the score by less, so the score never reaches 100.
# Keep these numbers in step with frontend/src/services/riskExplanation.js.
STRENGTH = {'high': 0.60, 'medium': 0.35, 'low': 0.15}
CAP = 99


from services.evidence import EvidenceIndex, normalize as normalized


def grounded_flags(flags, text):
    return EvidenceIndex(text).ground(flags)


def deduplicate(flags):
    # Identical or contained passages in one category represent one scored exposure.
    # Avoid word-set similarity: distinct clauses often share contractual vocabulary.
    groups = []
    for flag in sorted(flags, key=lambda f: -WEIGHTS.get(f.get('risk'), 0)):
        quote = normalized(flag.get('text')).strip(' …')
        old = next((old for old in groups if old.get('category') == flag.get('category') and
                    (quote == normalized(old.get('text')) or
                     (len(quote) >= 40 and quote in normalized(old.get('text'))) or
                     (len(normalized(old.get('text'))) >= 40 and normalized(old.get('text')) in quote))), None)
        if old is None:
            groups.append(flag)
        else:
            old.setdefault('also_identified', [])
            if flag.get('title') != old.get('title') and flag.get('title') not in old['also_identified']:
                old['also_identified'].append(flag.get('title'))
    return groups


def aggregate(flags):
    # Strongest first: each finding takes its share of the room still left below 100.
    shares = sorted((STRENGTH.get(f.get('risk'), 0) for f in flags), reverse=True)
    shares = [share for share in shares if share]
    if not shares:
        return 0
    room = 100.0
    for share in shares:
        room -= room * share
    return min(CAP, round(100 - room))


def finalize_report(data, text):
    accepted, rejected = grounded_flags(data.get('flags', []), text)
    unique = deduplicate(accepted)
    # All accepted findings remain visible, so every score can be inspected.
    shown = visible_flags(unique, limit=30)
    categories = {category:aggregate([f for f in shown if f.get('category') == category]) for category in CATEGORIES}
    overall = aggregate(shown)
    counts = {risk:sum(f.get('risk') == risk for f in shown) for risk in ('high','medium','low')}
    method = 'AI review with built-in wording checks' if data.get('ai_powered') else 'Built-in wording checks only; contextual AI review was unavailable'
    summary = (f"{method}. {counts['high']} high, {counts['medium']} moderate and {counts['low']} minor finding(s) supported by document excerpts. "
               'Each finding takes a share of the room left below 100 (high 60%, medium 35%, low 15%), so one finding sets its own level and more findings raise it by less each time. '
               'They are review indicators, not probabilities or a guarantee of legal safety.')
    if rejected:
        summary += f' {rejected} finding(s) without a matching document excerpt were excluded.'
    if len(unique) > 30:
        summary += ' The report is limited to 30 findings; scores reflect the displayed findings.'
    return {**data, 'flags':shown, 'categories':categories, 'risk_score':overall,
            'risk_level':'high' if overall >= 60 else 'medium' if overall >= 35 else 'low' if overall >= 15 else 'ok',
            'summary':summary, 'scoring_version':VERSION, 'excluded_evidence_count': rejected}
