"""Conservative explicit wording checks for liability, payment and termination.

Balanced or absent clauses are not treated as risks merely because keywords occur.
Contextual judgement and missing protections belong to the AI review.
"""
import re
from services.category_checks import units

RULES = [
    ('liability','Uncapped liability or indemnity','high',
     r'\b(?:liabilit\w*|indemn\w*|tanggungjawab|ganti\s+rugi)\b',
     r'\b(?:unlimited|uncapped|without\s+(?:any\s+)?(?:cap|limit)|no\s+(?:cap|limit)|tanpa\s+had)\b',
     r'\b(?:not|never)\s+(?:be\s+)?(?:unlimited|uncapped)\b|\bno\s+(?:unlimited|uncapped)\s+(?:liability|indemnity)\b',
     'The wording expressly appears to leave liability or indemnity uncapped.',
     'Review the scope, mutuality, exclusions and a proportionate cap.'),
    ('liability','Broad exclusion of liability','high',
     r'\b(?:liabilit\w*|liable|tanggungjawab)\b',
     r'\b(?:no\s+liability\s+(?:whatsoever|under\s+any)|not\s+(?:be\s+)?liable\s+(?:under\s+any\s+circumstances|for\s+any\s+(?:loss|damage))|excludes?\s+all\s+liability)\b',
     r'\b(?:except|excluding|subject\s+to)\b.{0,100}\b(?:fraud|gross\s+negligence|wilful|willful)\b',
     'A broad liability exclusion may leave limited remedies; its enforceability depends on context.',
     'Review exceptions, available remedies and whether the allocation is appropriate.'),
    ('payment','Payment timing at sole discretion','high',
     r'\b(?:pay\w*|invoice\w*|bayaran|pembayaran)\b',
     r'\b(?:sole\s+discretion|whenever\s+(?:it|they|the\s+client)\s+(?:wishes?|chooses?)|no\s+(?:payment\s+)?deadline|budi\s+bicara\s+mutlak)\b', r'\b(?:may|can|shall|must)\s+not\b|\b(?:cannot|prohibited)\b',
     'Payment timing or release appears to depend on one party without a clear deadline.',
     'Define a payment deadline and objective invoice or acceptance conditions.'),
    ('payment','Unilateral price changes','medium',
     r'\b(?:fees?|prices?|charges?|harga|yuran)\b',
     r'\b(?:may|can|reserves?\s+the\s+right\s+to)\b.{0,65}\b(?:increase|change|vary)\b.{0,100}\b(?:without\s+(?:prior\s+)?notice|sole\s+discretion|at\s+any\s+time)\b',
     r'\b(?:may|can)\s+not\b',
     'One party appears able to change prices without an agreed control.',
     'Agree notice, an adjustment method and a right to exit before an increase applies.'),
    ('payment','Expressly non-refundable payment','medium',
     r'\b(?:pay\w*|deposit\w*|fees?|bayaran|wang\s+cagaran)\b',
     r'\b(?:non[ -]?refundable|not\s+refundable|no\s+refunds?|tidak\s+(?:akan\s+)?dikembalikan)\b',
     r'\b(?:except|unless|subject\s+to)\b.{0,90}\b(?:breach|cancel\w*|refund\w*|law)\b',
     'The wording restricts refunds. Consider whether the amount and exceptions fit the transaction.',
     'Clarify refunds for non-performance, cancellation and applicable requirements.'),
    ('termination','Termination without notice or cause','high',
     r'\b(?:terminat\w*|cancel\w*|penamatan|menamat\w*)\b',
     r'\b(?:without\s+(?:any\s+)?(?:prior\s+)?(?:notice|cause|reason)|at\s+will|tanpa\s+(?:notis|sebab))\b',
     r'\b(?:may|can|shall|must)\s+not\b|\b(?:cannot|prohibited)\b|\b(?:material\s+breach|fraud|insolven\w*)\b',
     'Termination appears permitted without notice or cause. This may create continuity and cost risks.',
     'Review mutual rights, notice, payment for completed work and transition arrangements.'),
    ('termination','Automatic renewal requires notice','medium',
     r'\b(?:automatic\w*|auto[ -]?renew\w*)\b',
     r'\b(?:renew\w*|extend\w*)\b.{0,180}\b(?:60|90|120|180)\s*days?\b', '',
     'Automatic renewal appears to require cancellation well before renewal. Review whether the notice window is practical.',
     'Check the renewal term, reminder process and a practical cancellation window.'),
]


def detect_core_flags(text):
    found = []
    for clause in units(text):
        for category,title,risk,topic,trigger,excluded,explanation,suggestion in RULES:
            if not re.search(topic,clause,re.I) or not re.search(trigger,clause,re.I):
                continue
            if excluded and re.search(excluded,clause,re.I):
                continue
            cue = re.search(trigger,clause,re.I)
            prefix = clause[max(0,cue.start()-50):cue.start()]
            if re.search(r'\b(?:not|never)\s+(?:be\s+)?$', prefix, re.I):
                continue
            if category == 'termination' and title.startswith('Automatic') and re.search(r'\b(?:not|never)\s+automatic',clause,re.I):
                continue
            start = max(0,cue.start()-180)
            found.append(dict(category=category,title=title,risk=risk,text=clause[start:start+500],
                              explanation=explanation,suggestion=suggestion,source='Built-in check'))
    return found
