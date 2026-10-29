"""Deterministic, evidence-grounded indicators. Scores are not probabilities."""
import re
import unicodedata
from services.category_checks import CATEGORIES, WEIGHTS, visible_flags

VERSION = 'evidence-v2'


def normalized(value):
    value = unicodedata.normalize('NFKC', value or '')
    value = value.translate(str.maketrans({'“':'"', '”':'"', '‘':"'", '’':"'", '–':'-', '—':'-', '\u00ad':''}))
    return re.sub(r'\s+', ' ', value).strip().casefold()


def grounded_flags(flags, text):
    """Require contiguous real excerpts, with only typography/spacing normalized."""
    document = normalized(text)
    accepted = []
    rejected = 0
    for flag in flags:
        quote = normalized(flag.get('text')).strip(' …')
        if len(quote) < 15 or quote not in document:
            rejected += 1
            continue
        accepted.append({**flag, 'source':flag.get('source', 'AI review')})
    return accepted, rejected


def deduplicate(flags):
    # Multiple labels for the same passage/category count only once; highest risk wins.
    groups = []
    for flag in sorted(flags, key=lambda f: -WEIGHTS.get(f.get('risk'), 0)):
        quote = normalized(flag.get('text')).strip(' …')
        duplicate = False
        for old in groups:
            other = normalized(old.get('text')).strip(' …')
            if old.get('category') != flag.get('category'):
                continue
            words, other_words = set(quote.split()), set(other.split())
            similarity = len(words & other_words) / max(1, min(len(words), len(other_words)))
            if quote == other or quote in other or other in quote or similarity >= .85:
                duplicate = True
                break
        if not duplicate:
            groups.append(flag)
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
            'summary':summary, 'scoring_version':VERSION}
