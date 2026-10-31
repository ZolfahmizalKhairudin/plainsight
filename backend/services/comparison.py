"""Deterministic wording comparison; never equates a score delta to legal impact."""
import difflib
import re
from services.evidence import EvidenceIndex
from services.agreement_quality import MONEY


def _lines(text):
    lines = [{'text': m.group(), 'start': m.start(), 'end': m.end()} for m in re.finditer(r'[^\n]+', text) if m.group().strip()]
    if len(lines) > 6000:
        from fastapi import HTTPException
        raise HTTPException(422, 'There are too many short lines for comparison. Reformat the text or compare smaller sections.')
    return lines


def _inline(before, after):
    old, new = re.findall(r'\w+|[^\w\s]|\s+', before), re.findall(r'\w+|[^\w\s]|\s+', after)
    if len(old) + len(new) > 10000:
        return None
    left, right = [], []
    for tag, i, j, k, l in difflib.SequenceMatcher(None, old, new, autojunk=True).get_opcodes():
        if i < j: left.append({'changed': tag != 'equal', 'text': ''.join(old[i:j])})
        if k < l: right.append({'changed': tag != 'equal', 'text': ''.join(new[k:l])})
    return {'before': left, 'after': right}


def impact_notes(before, after):
    notes = []
    times = r'\b\d+(?:[.,]\d+)?\s+(?:days?|months?|years?|hari|bulan|tahun)\b'
    for label, pattern in [('Time periods', times), ('Currency amounts', MONEY)]:
        old = list(dict.fromkeys(m.group() for m in (pattern.finditer(before) if hasattr(pattern, 'finditer') else re.finditer(pattern, before, re.I))))
        new = list(dict.fromkeys(m.group() for m in (pattern.finditer(after) if hasattr(pattern, 'finditer') else re.finditer(pattern, after, re.I))))
        if old != new:
            notes.append(f'{label} in the earlier wording: {", ".join(old) or "none stated here"}. In the newer wording: {", ".join(new) or "none stated here"}. Check the full clause, definitions and exceptions before accepting the change.')
    topics = [
        (r'liab|indemn|ganti rugi|tanggungjawab', 'Liability / remedies', 'Check who bears losses, any cap and the exclusions.'),
        (r'pay|invoice|rent|deposit|bayaran|sewa|cagaran', 'Payment', 'Check when payment is due, conditions, deposits and refund rights.'),
        (r'terminat|renew|notice|penamatan|notis', 'Duration / exit', 'Check notice, cancellation rights, renewal and what survives termination.'),
        (r'confidential|disclos|sulit|rahsia', 'Confidentiality', 'Check permitted use, recipients, exceptions and duration.'),
        (r'intellectual|ownership|licen[cs]|copyright|harta intelek|hak cipta', 'Ownership / use', 'Check which rights transfer, when, and which materials stay with the creator.'),
    ]
    for pattern, label, question in topics:
        if re.search(pattern, before + '\n' + after, re.I):
            notes.append(f'{label} wording changed. {question}')
    return notes[:5] or ['The wording changed. Check the resulting duties, scope and defined terms in both complete versions.']


def compare_documents(before, after):
    old, new = _lines(before['text']), _lines(after['text'])
    old_keys = [re.sub(r'\s+', ' ', item['text']).strip() for item in old]
    new_keys = [re.sub(r'\s+', ' ', item['text']).strip() for item in new]
    before_flags = EvidenceIndex(before['text']).ground(before.get('flags', []))[0]
    after_flags = EvidenceIndex(after['text']).ground(after.get('flags', []))[0]
    changes, counts = [], {'added': 0, 'removed': 0, 'changed': 0}
    same_text = re.sub(r'\s+', ' ', before['text']).strip() == re.sub(r'\s+', ' ', after['text']).strip()
    operations = [] if same_text else difflib.SequenceMatcher(None, old_keys, new_keys, autojunk=True).get_opcodes()
    for tag, i, j, k, l in operations:
        if tag == 'equal': continue
        left, right = '\n'.join(row['text'] for row in old[i:j]), '\n'.join(row['text'] for row in new[k:l])
        if re.sub(r'\s+', ' ', left).strip() == re.sub(r'\s+', ' ', right).strip(): continue
        kind = 'added' if tag == 'insert' else 'removed' if tag == 'delete' else 'changed'
        counts[kind] += 1
        start_old, end_old = (old[i]['start'], old[j - 1]['end']) if i < j else (0, 0)
        start_new, end_new = (new[k]['start'], new[l - 1]['end']) if k < l else (0, 0)
        def findings(grounded, start, end):
            return [{'title': flag['title'], 'risk': flag['risk']} for flag in grounded
                    if flag['evidence']['start'] < end and flag['evidence']['end'] > start]
        changes.append({'id': len(changes) + 1, 'kind': kind, 'before': left, 'after': right,
                        'inline': _inline(left, right), 'notes': impact_notes(left, right),
                        'findings_before': findings(before_flags, start_old, end_old),
                        'findings_after': findings(after_flags, start_new, end_new)})
    return {'before': {k: v for k, v in before.items() if k not in ('text', 'flags')},
            'after': {k: v for k, v in after.items() if k not in ('text', 'flags')},
            'counts': counts, 'changes': changes,
            'limitations': 'Compares extracted wording, ignoring whitespace-only changes. Notes are review prompts based on changed wording, not a legal opinion. Analysis scores may also differ because review methods or available AI changed; a lower score does not prove improved legal protection.'}
