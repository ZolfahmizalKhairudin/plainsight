"""Deterministic, evidence-grounded indicators. Scores are not probabilities."""
import re
import unicodedata
from services.category_checks import CATEGORIES, WEIGHTS, visible_flags

VERSION = 'evidence-v3'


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
    # Strongest finding sets severity. Additional distinct findings add diminishing
    # increments; repeating clauses cannot simply sum the score to 100.
    weights = sorted((WEIGHTS.get(f.get('risk'), 0) for f in flags), reverse=True)
    weights = [w for w in weights if w]
    if not weights:
        return 0
    return min(95, round(weights[0] + sum(w * factor for w, factor in zip(weights[1:], (.20, .10, .05)))))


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
               'Scores reflect the strongest finding plus a limited contribution from distinct additional findings. '
               'They are review indicators, not probabilities or a guarantee of legal safety.')
    if rejected:
        summary += f' {rejected} finding(s) without a matching document excerpt were excluded.'
    if len(unique) > 30:
        summary += ' The report is limited to 30 findings; scores reflect the displayed findings.'
    return {**data, 'flags':shown, 'categories':categories, 'risk_score':overall,
            'risk_level':'high' if overall >= 60 else 'medium' if overall >= 35 else 'low' if overall >= 15 else 'ok',
            'summary':summary, 'scoring_version':VERSION, 'excluded_evidence_count': rejected}
