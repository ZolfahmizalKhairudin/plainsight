"""Branded HTML for every Plainsight email: codes, links, welcome, reports and drafts.

One shared layout built from tables with inline styles, so it renders the same in Gmail,
Outlook and Apple Mail. Every value is HTML-escaped and links must be http(s).
A plain-text body is always sent alongside the HTML.
"""
import os
import re
from html import escape
from urllib.parse import urlsplit

INK = '#1f2a1b'
MUTED = '#5b6856'
GROUND = '#f2f5ec'
PANEL = '#f6f8f1'
LINE = 'rgba(31,42,27,0.12)'
LIME = '#c8f169'
TILE = '#17241b'
FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace"
# Level colours match the app: a small solid square before the level word.
RISK = {'high': ('#af203a', 'High'), 'medium': ('#c08a1e', 'Medium'), 'low': ('#4f9a73', 'Low')}
OK_RISK = ('#5b6856', 'No scored issues')


def _url(url):
    parsed = urlsplit(url or '')
    if parsed.scheme not in ('https', 'http') or not parsed.netloc:
        raise ValueError('Invalid email verification URL')
    return escape(url, quote=True)


def public_app_url():
    """The app's address for buttons in emails, or None when it is not set or not valid."""
    base = (os.getenv('PUBLIC_APP_URL') or '').strip().rstrip('/')
    parsed = urlsplit(base)
    if parsed.scheme not in ('https', 'http') or not parsed.hostname or parsed.username or parsed.path not in ('', '/'):
        return None
    return base


def _text(value):
    """Escaped text with line breaks kept."""
    return escape(str(value or '')).replace('\r\n', '\n').replace('\n', '<br>')


# ── Blocks: each returns one table row of the card ─────────────────────────────

def _row(inner, pad='0 32px 20px'):
    return f'<tr><td style="padding:{pad}">{inner}</td></tr>'


def heading(title, intro=None):
    out = f'<h1 style="margin:0;font:700 24px/1.25 {FONT};letter-spacing:-.02em;color:{INK}">{escape(title)}</h1>'
    if intro:
        out += f'<p style="margin:10px 0 0;font:400 15px/1.6 {FONT};color:{MUTED}">{escape(intro)}</p>'
    return _row(out, '8px 32px 22px')


def paragraph(text):
    return _row(f'<p style="margin:0;font:400 15px/1.65 {FONT};color:{INK}">{_text(text)}</p>')


def subheading(text):
    return _row(f'<h2 style="margin:6px 0 0;font:700 13px/1.4 {FONT};letter-spacing:.08em;text-transform:uppercase;color:{MUTED}">{escape(text)}</h2>', '6px 32px 12px')


def code_block(code):
    if not re.fullmatch(r'[0-9]{6}', code or ''):
        raise ValueError('Verification codes are six digits')
    # A small gap in the middle (123 456) makes the code easier to read. It is an empty box,
    # not a space character, so copying the code gives exactly the six digits.
    shown = f'{code[:3]}<span style="display:inline-block;width:.25em"></span>{code[3:]}'
    return _row(
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate">'
        f'<tr><td align="center" style="background:{PANEL};border:1px solid {LINE};border-radius:14px;padding:22px 12px">'
        f'<div style="font:600 12px/1.4 {FONT};letter-spacing:.12em;text-transform:uppercase;color:{MUTED};margin-bottom:10px">Your code</div>'
        f'<div style="font:700 36px/1.1 {MONO};letter-spacing:.3em;color:{INK};padding-left:.3em">{shown}</div>'
        f'</td></tr></table>'
        f'<p style="margin:12px 0 0;font:500 13px/1.5 {FONT};color:{MUTED};text-align:center">Expires in 10 minutes &middot; works once</p>'
    )


def button(url, label, note=None):
    out = (f'<a href="{_url(url)}" style="display:inline-block;background:{LIME};color:{TILE};'
           f'font:700 15px/1 {FONT};text-decoration:none;padding:15px 26px;border-radius:999px">{escape(label)}</a>')
    if note:
        out += f'<p style="margin:12px 0 0;font:500 13px/1.5 {FONT};color:{MUTED}">{escape(note)}</p>'
    return _row(f'<div style="text-align:center">{out}</div>', '4px 32px 24px')


def details_panel(pairs):
    """(label, value) pairs in a neutral panel."""
    cells = ''.join(
        f'<p style="margin:0 0 4px;font:600 12px/1.4 {FONT};letter-spacing:.08em;text-transform:uppercase;color:{MUTED}">{escape(label)}</p>'
        f'<p style="margin:0 0 12px;font:600 15px/1.5 {FONT};color:{INK};word-break:break-word">{escape(str(value))}</p>'
        for label, value in pairs
    )
    return _row(f'<div style="background:{PANEL};border:1px solid {LINE};border-radius:12px;padding:16px 18px 4px">{cells}</div>')


def risk_marker(level):
    colour, word = RISK.get(level, OK_RISK)
    return (f'<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:{colour};'
            f'vertical-align:middle;margin-right:6px"></span>'
            f'<span style="font:700 13px/1 {FONT};color:{INK};vertical-align:middle">{word}</span>')


def items(entries):
    """A list of short cards: each entry is (marker_html or None, title, [paragraphs], label_lines)."""
    out = []
    for marker, title, lines in entries:
        body = ''.join(f'<p style="margin:8px 0 0;font:400 14px/1.6 {FONT};color:{INK}">{line}</p>' for line in lines if line)
        top = f'<div style="margin:0 0 6px">{marker}</div>' if marker else ''
        out.append(
            f'<div style="border:1px solid {LINE};border-radius:12px;padding:14px 16px;margin:0 0 10px">'
            f'{top}<p style="margin:0;font:700 15px/1.4 {FONT};color:{INK}">{escape(title)}</p>{body}</div>'
        )
    return _row(''.join(out), '0 32px 14px')


def bullets(lines):
    rows = ''.join(f'<li style="margin:0 0 6px">{escape(line)}</li>' for line in lines)
    return _row(f'<ul style="margin:0;padding-left:20px;font:400 14px/1.6 {FONT};color:{INK}">{rows}</ul>')


def footnote(text):
    return _row(f'<p style="margin:0;padding-top:18px;border-top:1px solid {LINE};font:400 13px/1.6 {FONT};color:{MUTED}">{escape(text)}</p>',
                '6px 32px 28px')


def labelled(label, value):
    return f'<span style="color:{MUTED};font-weight:600">{escape(label)}:</span> {_text(value)}'


# ── Layout ─────────────────────────────────────────────────────────────────────

def layout(title, preheader, blocks, reason):
    """The shared shell. reason: one line saying why this person got the email."""
    brand = (
        f'<tr><td style="padding:28px 32px 8px">'
        f'<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
        f'<td width="30" height="30" align="center" style="width:30px;height:30px;background:{TILE};border-radius:9px;'
        f'font:800 16px/30px {FONT};color:{LIME}">P</td>'
        f'<td style="padding-left:10px;font:800 17px/1 {FONT};letter-spacing:-.02em;color:{INK}">Plainsight</td>'
        f'</tr></table></td></tr>'
    )
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">'
        f'<title>{escape(title)}</title></head>'
        f'<body style="margin:0;padding:0;background:{GROUND}">'
        # Preview line shown in the inbox list, then hidden.
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preheader)}</div>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{GROUND};padding:28px 12px">'
        f'<tr><td align="center">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="max-width:560px;background:#ffffff;border:1px solid {LINE};border-radius:20px">'
        + brand + ''.join(blocks)
        + '</table>'
        f'<p style="margin:16px auto 0;max-width:520px;font:400 12px/1.6 {FONT};color:{MUTED}">{escape(reason)}<br>Plainsight &middot; contract review that explains itself</p>'
        '</td></tr></table></body></html>'
    )


# ── The emails ─────────────────────────────────────────────────────────────────

def security_email_html(title, intro, *, code=None, url=None, url_label='Continue', details=(), note=None):
    """Codes and links. details: (label, value) pairs shown in a panel."""
    secret = 'code' if code else 'link'
    blocks = [heading(title, intro)]
    if code:
        blocks.append(code_block(code))
    if url:
        blocks.append(button(url, url_label, 'Expires in 10 minutes · works once'))
    if details:
        blocks.append(details_panel(details))
    blocks.append(footnote(
        (note or f'Didn’t ask for this? You can ignore this email; nothing changes without the {secret}.')
        + f' Plainsight will never ask you to share this {secret} with anyone.'))
    return layout(title, intro, blocks, 'You got this email because someone entered this address in Plainsight.')


def welcome_email_html(name, app_url=None):
    blocks = [
        heading(f'Welcome, {name}', 'Your Plainsight account is ready and your email is verified.'),
        subheading('What you can do'),
        items([
            (None, 'Analyse an agreement', ['Upload or paste a contract. Plainsight flags risky terms and explains why each one was flagged.']),
            (None, 'Ask about its terms', ['Ask questions about the agreement you uploaded and get answers that point to its clauses.']),
            (None, 'Create a draft', ['Describe what you need and get a draft agreement to review and edit.']),
        ]),
    ]
    if app_url:
        blocks.append(button(app_url + '/home', 'Open Plainsight'))
    blocks.append(footnote('Reports and drafts can be sent to this address with the Send to email button.'))
    return layout('Welcome to Plainsight', 'Your account is ready.', blocks, 'You got this email because you created a Plainsight account.')


def analysis_email_html(a, app_url=None):
    flags = a.flags or []
    level = a.risk_level if a.risk_level in RISK else 'ok'
    blocks = [
        heading(a.file_name or 'Your document', 'Your Plainsight analysis report. The full text version is attached.'),
        _row(
            f'<div style="background:{PANEL};border:1px solid {LINE};border-radius:12px;padding:16px 18px">'
            f'<div>{risk_marker(level)}<span style="font:400 13px/1 {FONT};color:{MUTED};vertical-align:middle"> risk &middot; {int(a.risk_score or 0)} out of 100</span></div>'
            f'<p style="margin:10px 0 0;font:400 13px/1.5 {FONT};color:{MUTED}">{len(flags)} finding{"" if len(flags) == 1 else "s"} &middot; '
            f'{int(a.word_count or 0):,} words &middot; {"AI review" if a.ai_powered else "Built-in rules"}</p></div>'),
    ]
    if a.summary:
        blocks += [subheading('Summary'), paragraph(a.summary)]
    if flags:
        order = {'high': 0, 'medium': 1, 'low': 2}
        ranked = sorted(flags, key=lambda f: order.get(f.get('risk'), 3))
        blocks += [subheading('Findings'), items([
            (risk_marker(f.get('risk')), f.get('title') or 'Finding', [
                labelled('Why it was flagged', f.get('explanation')) if f.get('explanation') else '',
                labelled('Suggestion', f.get('suggestion')) if f.get('suggestion') else '',
            ]) for f in ranked
        ])]
    else:
        blocks.append(paragraph('No findings were recorded. That does not mean the agreement is safe to sign, so read it yourself before you do.'))
    metadata = a.review_record.details if getattr(a, 'review_record', None) else {}
    questions = metadata.get('questions') or []
    if questions:
        blocks += [subheading('Questions to clarify (not scored)'),
                   items([(None, q.get('title') or 'Question', [_text(q.get('text'))]) for q in questions])]
    limits = metadata.get('extraction', {}).get('warnings', []) + metadata.get('limitations', [])
    if limits:
        blocks += [subheading('Review limits'), bullets(limits)]
    if app_url and getattr(a, 'id', None):
        blocks.append(button(f'{app_url}/results/{int(a.id)}', 'Open the full report'))
    blocks.append(footnote('This report helps you review the agreement. It does not confirm the agreement is legally valid and is not legal advice.'))
    return layout('Your Plainsight analysis report', f'{RISK.get(level, OK_RISK)[1]} risk · {len(flags)} findings',
                  blocks, 'You got this email because you sent this report to yourself from Plainsight.')


def draft_email_html(document):
    blocks = [heading(document.title, 'Your agreement draft from Plainsight. The text version is attached.')]
    for i, section in enumerate(document.sections, 1):
        title = re.sub(r'^\s*\d+(?:\.\d+)*[.)]?\s+', '', section.heading)
        blocks.append(_row(
            f'<h2 style="margin:0 0 6px;font:700 16px/1.4 {FONT};color:{INK}">{i}. {escape(title)}</h2>'
            f'<p style="margin:0;font:400 15px/1.65 {FONT};color:{INK}">{_text(section.body)}</p>'))
    if document.missing_details:
        blocks += [subheading('Details to complete'), bullets(document.missing_details)]
    if document.suggestions:
        blocks += [subheading('Optional suggestions (not part of the agreed terms)'), items([
            (None, s.title, [_text(s.reason), labelled('Proposed wording', s.proposed_clause) if s.proposed_clause else ''])
            for s in document.suggestions
        ])]
    quality = getattr(document, 'quality', None)
    if quality and (quality.issues or quality.ai_review == 'stale'):
        lines = [(None, 'The wording changed after its last review', ['Check the current draft again before you use it.'])] if quality.ai_review == 'stale' else []
        lines += [(None, issue.title, [_text(issue.detail)]) for issue in quality.issues]
        blocks += [subheading('Review checks (not part of the agreed terms)'), items(lines)]
    blocks.append(footnote('This is a draft for review. It is not a signed or legally approved agreement.'))
    return layout('Your Plainsight agreement draft', document.title, blocks,
                  'You got this email because you sent this draft to yourself from Plainsight.')


def plain_email_html(title, body):
    """Fallback for a message without its own template: the text in the shared layout."""
    return layout(title, title, [heading(title), paragraph(body)], 'You got this email from Plainsight.')
