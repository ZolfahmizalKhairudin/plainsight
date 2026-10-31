"""Exact quote locations in extracted text, allowing typography/spacing changes only."""
import re
import unicodedata

TRANSLATE = str.maketrans({'“':'"', '”':'"', '‘':"'", '’':"'", '–':'-', '—':'-', '\u00ad':''})


def indexed_normalize(text):
    output, starts, ends = [], [], []
    # Normalize grapheme-like base/combining sequences together; retain original offsets.
    for match in re.finditer(r'.[\u0300-\u036f]*', text or '', re.S):
        piece = unicodedata.normalize('NFKC', match.group()).translate(TRANSLATE).casefold()
        for char in piece:
            if char.isspace():
                if not output or output[-1] == ' ':
                    if output and output[-1] == ' ': ends[-1] = match.end()
                    continue
                char = ' '
            output.append(char); starts.append(match.start()); ends.append(match.end())
    if output and output[-1] == ' ':
        output.pop(); starts.pop(); ends.pop()
    return ''.join(output), starts, ends


def normalize(text):
    return indexed_normalize(text)[0]


class EvidenceIndex:
    def __init__(self, text):
        self.text = text
        self.normalized, self.starts, self.ends = indexed_normalize(text)

    def locate(self, quote, limit=30):
        query = normalize(quote).strip(' …')
        if len(query) < 15:
            return []
        matches, cursor = [], 0
        while len(matches) < limit:
            position = self.normalized.find(query, cursor)
            if position < 0:
                break
            start, end = self.starts[position], self.ends[position + len(query) - 1]
            matches.append({'start': start, 'end': end})
            cursor = position + len(query)
        return matches

    def ground(self, flags):
        accepted, rejected = [], 0
        for flag in flags:
            locations = self.locate(flag.get('text', ''))
            if not locations:
                rejected += 1
                continue
            first = locations[0]
            accepted.append({**flag, 'text': self.text[first['start']:first['end']],
                             'source': flag.get('source', 'AI review'),
                             'evidence': {**first, 'matches': locations, 'match_type': 'text',
                                          'offset_unit': 'unicode_codepoints'}})
        return accepted, rejected
