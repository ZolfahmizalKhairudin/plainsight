"""Evidence-based IP/confidentiality review checks; keyword presence alone is not risk."""
import re

CATEGORIES = ('liability', 'payment', 'ip', 'confidentiality', 'termination')
WEIGHTS = {'high':70, 'medium':40, 'low':20, 'ok':0}
IP = re.compile(r'\b(?:intellectual\s+property|i\.?p\.?\s+rights|ip(?!\s+addresses?\b)|copyrights?|work\s+product|deliverables?|inventions?|harta\s+intelek|hak\s+cipta|hasil\s+kerja|ciptaan)\b', re.I)
TRANSFER = re.compile(r'\b(?:assign(?:s|ed|ment)?|transfer(?:s|red)?|vest(?:s|ed)?\s+in|belong(?:s)?\s+to|(?:exclusive\s+)?property\s+of|(?:shall|will)\s+own|owns?\s+all|diserah\w*|dipindah\w*|menjadi\s+hak\s+milik)\b', re.I)
CONF = re.compile(r'\b(?:confidential(?:ity)?|non[ -]?disclosure|nda|trade\s+secrets?|kerahsiaan|sulit|maklumat\s+rahsia)\b', re.I)
INDEFINITE = re.compile(r'\b(?:perpetual(?:ly)?|indefinite(?:ly)?|in\s+perpetuity|unlimited\s+duration|forever|no\s+time\s+limit|without\s+(?:any\s+)?(?:time\s+limit|expiry)|selama[ -]lamanya|tanpa\s+(?:had|batas)\s+masa|tanpa\s+tempoh\s+tamat)\b', re.I)


def units(text):
    # Bound context to a clause/sentence, not an unrelated phrase elsewhere in the file.
    for paragraph in re.split(r'\n\s*\n|(?m:^\s*(?:(?:section|clause|seksyen|klausa)\s+)?\d+(?:\.\d+)*[.)]?\s+)', text):
        paragraph = re.sub(r'\s+', ' ', paragraph).strip()
        if not paragraph:
            continue
        for sentence in re.split(r'(?<=[.!?;])\s+(?=[A-Za-z])', paragraph):
            # Overlap prevents a PDF line break or long clause from hiding nearby wording.
            for start in range(0, len(sentence), 650):
                yield sentence[start:start+1000].strip()


def _flag(title, text, risk, category, explanation, suggestion):
    excerpt = text
    if len(excerpt) > 500:
        cue = (re.search(r'\b(?:assign\w*|transfer\w*|vest\w*|belong\w*|property\s+of|owns?|licen[cs]\w*|diserah\w*|dipindah\w*)\b', text, re.I)
               if category == 'ip' else INDEFINITE.search(text) or re.search(r'\b(?:disclos\w*|share|exceptions?|pengecualian)\b',text,re.I))
        start = max(0, (cue.start() if cue else 0)-180)
        excerpt = text[start:start+500]
    return {'title':title, 'text':excerpt, 'risk':risk, 'category':category,
            'explanation':explanation, 'suggestion':suggestion, 'source':'Built-in check'}


def detect_category_flags(text):
    found = []
    seen = set()
    def add(flag):
        key = (flag['category'], flag['title'])
        if key not in seen:
            seen.add(key); found.append(flag)
    for clause in units(text):
        if IP.search(clause):
            retained = bool(re.search(r'\b(?:retain\w*|remain\w*|exclud\w*|carv\w*\s+out|kekal|dikecualikan)\b.{0,120}\b(?:pre[ -]?existing|background|sedia\s+ada)\b|\b(?:pre[ -]?existing|background|sedia\s+ada)\b.{0,120}\b(?:retain\w*|remain\w*|exclud\w*|kekal|dikecualikan)\b',clause,re.I))
            negated = bool(re.search(r'\b(?:shall|does|do|will|must)\s+not\s+(?:be\s+)?(?:assign\w*|transfer\w*|own)|\b(?:not|no)\s+(?:assigned|transferred|assignment|transfer|ownership)\b|\b(?:tidak|bukan)\b.{0,25}\b(?:diserah\w*|dipindah\w*)',clause,re.I))
            if TRANSFER.search(clause) and not negated and not retained:
                broad = bool(re.search(r'\b(?:all|any\s+and\s+all|pre[ -]?existing|background|future|semua|sedia\s+ada)\b',clause,re.I))
                add(_flag('Broad intellectual property transfer' if broad else 'Intellectual property ownership transfer',clause,'high' if broad else 'medium','ip',
                    'This wording appears to transfer ownership of work or intellectual property. Review whether the scope includes rights that should remain with the creator.',
                    'Clarify the deliverables covered, when ownership transfers, and which existing materials and tools are retained.'))
            licence = re.search(r'\b(?:licen[cs]e\w*|lesen)\b',clause,re.I)
            licence_terms = re.finditer(r'\b(?:irrevocable|perpetual|sublicen[cs]\w*|transferable|tidak\s+boleh\s+ditarik\s+balik|selama[ -]lamanya)\b',clause,re.I)
            broad_licence = False
            for term in licence_terms:
                prefix = clause[max(0,term.start()-65):term.start()]
                if re.search(r'(?:\b(?:not|no|never)\s+(?:(?:be|permit|allow|grant)\s+)?|non[ -])$',prefix,re.I):
                    continue
                broad_licence = True
            if licence and broad_licence:
                add(_flag('Broad intellectual property licence',clause,'medium','ip',
                    'The licence includes lasting or onward-use rights. Check that its scope matches the intended use and compensation.',
                    'Review duration, permitted users, sublicensing, transferability and the materials covered.'))
        if CONF.search(clause):
            if INDEFINITE.search(clause):
                negated_duration = bool(re.search(r'\b(?:not|never|no\s+longer)\b.{0,25}\b(?:perpetual|indefinite|forever)|\b(?:tidak)\b.{0,25}\bselama[ -]lamanya',clause,re.I))
                secret_only = bool(re.search(r'\btrade\s+secrets?\b.{0,80}\b(?:indefinite\w*|perpetual\w*|forever|in\s+perpetuity)\b|\b(?:indefinite\w*|perpetual\w*|forever|in\s+perpetuity)\b.{0,50}\b(?:only\s+(?:for\s+)?trade\s+secrets?|trade\s+secrets?\s+only)\b',clause,re.I))
                general_all = bool(re.search(r'\b(?:all|any|semua)\s+(?:confidential\s+information|information|maklumat\s+sulit)\b',clause,re.I))
                if not negated_duration and (not secret_only or general_all):
                    add(_flag('Open-ended confidentiality obligation',clause,'medium','confidentiality',
                        'This wording appears to impose confidentiality without a general end date. Review its scope and any exceptions, including special treatment of trade secrets.',
                        'Specify the information covered, appropriate duration and permitted disclosures.'))
            unrestricted = re.search(r'\b(?:may|can|is\s+permitted\s+to|is\s+authori[sz]ed\s+to)\s+(?!(?:not|never)\b).{0,45}\b(?:disclose|share|publish|reveal)\b.{0,160}\b(?:anyone|any\s+third\s+part(?:y|ies)|without\s+(?:prior\s+)?(?:written\s+)?consent|without\s+restriction)\b',clause,re.I)
            if unrestricted and not re.search(r'\b(?:may|can)\s+not\b|\bexcept\s+(?:as\s+required|with\s+consent)\b',clause,re.I):
                add(_flag('Broad permission to disclose confidential information',clause,'high','confidentiality',
                    'The clause appears to permit broad sharing of confidential information. Review the recipient limits and consent requirements.',
                    'Limit disclosure to defined recipients and purposes, with appropriate consent and protection duties.'))
            if re.search(r'\b(?:without\s+(?:any\s+)?exceptions?|no\s+exceptions?|even\s+if\s+(?:already\s+)?public|tanpa\s+pengecualian)\b',clause,re.I):
                add(_flag('Confidentiality exceptions need review',clause,'medium','confidentiality',
                    'The clause appears to exclude usual disclosure exceptions or include public information. Review the exact scope.',
                    'Clarify treatment of public information, independent development, prior knowledge and disclosures required by applicable processes.'))
    return found


def category_scores(flags):
    return {category:min(100, sum(WEIGHTS.get(flag.get('risk'),0) for flag in flags if flag.get('category') == category)) for category in CATEGORIES}


def visible_flags(flags, limit=10):
    ranked = sorted(flags, key=lambda flag: -WEIGHTS.get(flag.get('risk'),0))
    # Keep at least one scored finding for every scored category in the visible report.
    selected = []
    for category in CATEGORIES:
        match = next((flag for flag in ranked if flag.get('category') == category and WEIGHTS.get(flag.get('risk'),0)), None)
        if match is not None:
            selected.append(match)
    for flag in ranked:
        if not any(flag is existing for existing in selected):
            selected.append(flag)
        if len(selected) >= limit:
            break
    selected = sorted(selected[:limit], key=lambda flag: -WEIGHTS.get(flag.get('risk'),0))
    return [{**flag,'id':f'flag_{i}'} for i, flag in enumerate(selected)]


def supplement_ai_categories(data, text):
    existing = list(data['flags'])
    added = []
    for flag in detect_category_flags(text):
        snippet = re.sub(r'\s+', ' ', flag['text']).lower()
        duplicate = any(old.get('category') == flag['category'] and (snippet in re.sub(r'\s+', ' ',old.get('text','')).lower() or re.sub(r'\s+', ' ',old.get('text','')).lower().strip(' .…') in snippet) for old in existing if len(old.get('text','').strip(' .…')) >= 20)
        if not duplicate:
            added.append(flag)
    all_flags = existing + added
    evidence = category_scores(all_flags)
    data['categories'] = {category:max(data['categories'][category], evidence[category]) for category in CATEGORIES}
    data['flags'] = visible_flags(all_flags)
    if added:
        concern = min(95,10 + sum({'high':20,'medium':10,'low':5}.get(flag['risk'],0) for flag in all_flags))
        data['risk_score'] = max(data['risk_score'], concern)
        data['summary'] += ' Built-in wording checks also identified IP or confidentiality terms for review.'
    return data
