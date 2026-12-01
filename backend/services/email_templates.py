"""Branded HTML for security emails (verification codes and links).

Table layout with inline styles, so it renders the same in Gmail, Outlook and Apple Mail.
Every value is HTML-escaped; links must be http(s). The plain-text body is sent alongside.
"""
import re
from html import escape
from urllib.parse import urlsplit

INK = '#1f2a1b'
MUTED = '#5b6856'
ACCENT = '#557e20'
GROUND = '#f2f5ec'
CODE_BG = '#eef4e4'
BORDER = '#d9e1cf'
FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace"


def _code_block(code):
    if not re.fullmatch(r'[0-9]{6}', code or ''):
        raise ValueError('Verification codes are six digits')
    # A small gap in the middle (123 456) makes the code easier to read. It is an empty box,
    # not a space character, so copying the code gives exactly the six digits.
    shown = f'{code[:3]}<span style="display:inline-block;width:.25em"></span>{code[3:]}'
    return (
        f'<tr><td style="padding:8px 32px 4px">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate">'
        f'<tr><td align="center" style="background:{CODE_BG};border:1px dashed {ACCENT};border-radius:14px;padding:22px 12px">'
        f'<div style="font:700 13px/1.4 {FONT};letter-spacing:.14em;text-transform:uppercase;color:{MUTED};margin-bottom:8px">Your code</div>'
        f'<div style="font:700 36px/1.1 {MONO};letter-spacing:.32em;color:{INK};padding-left:.32em">{shown}</div>'
        f'</td></tr></table>'
        f'<p style="margin:12px 0 0;font:500 13px/1.5 {FONT};color:{MUTED};text-align:center">Expires in 10 minutes &middot; works once</p>'
        f'</td></tr>'
    )


def _button(url, label):
    parsed = urlsplit(url)
    if parsed.scheme not in ('https', 'http') or not parsed.netloc:
        raise ValueError('Invalid email verification URL')
    return (
        f'<tr><td align="center" style="padding:12px 32px 4px">'
        f'<a href="{escape(url, quote=True)}" style="display:inline-block;background:{ACCENT};color:#ffffff;'
        f'font:700 15px/1 {FONT};text-decoration:none;padding:15px 26px;border-radius:999px">{escape(label)}</a>'
        f'<p style="margin:12px 0 0;font:500 13px/1.5 {FONT};color:{MUTED}">Expires in 10 minutes &middot; works once</p>'
        f'</td></tr>'
    )


def security_email_html(title, intro, *, code=None, url=None, url_label='Continue', details=(), note=None):
    """title and intro: short text. details: (label, value) pairs shown in a highlighted panel."""
    secret = 'code' if code else 'link'
    rows = [
        f'<tr><td style="padding:28px 32px 0">'
        f'<span style="font:800 18px/1 {FONT};letter-spacing:-.02em;color:{ACCENT}">Plainsight</span>'
        f'</td></tr>',
        f'<tr><td style="padding:22px 32px 6px">'
        f'<h1 style="margin:0;font:700 24px/1.25 {FONT};letter-spacing:-.02em;color:{INK}">{escape(title)}</h1>'
        f'<p style="margin:10px 0 0;font:400 15px/1.6 {FONT};color:{MUTED}">{escape(intro)}</p>'
        f'</td></tr>',
    ]
    if code:
        rows.append(_code_block(code))
    if url:
        rows.append(_button(url, url_label))
    if details:
        cells = ''.join(
            f'<p style="margin:0 0 4px;font:600 12px/1.4 {FONT};letter-spacing:.08em;text-transform:uppercase;color:{MUTED}">{escape(label)}</p>'
            f'<p style="margin:0 0 10px;font:600 15px/1.5 {FONT};color:{INK};word-break:break-all">{escape(value)}</p>'
            for label, value in details
        )
        rows.append(
            f'<tr><td style="padding:18px 32px 0">'
            f'<div style="border-left:3px solid {ACCENT};background:{GROUND};border-radius:0 10px 10px 0;padding:14px 16px 4px">{cells}</div>'
            f'</td></tr>'
        )
    rows.append(
        f'<tr><td style="padding:24px 32px 28px">'
        f'<p style="margin:0;padding-top:18px;border-top:1px solid {BORDER};font:400 13px/1.6 {FONT};color:{MUTED}">'
        f'{escape(note or "Didn’t ask for this? You can ignore this email; nothing changes without the " + secret + ".")} '
        f'Plainsight will never ask you to share this {secret} with anyone.</p>'
        f'</td></tr>'
    )
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">'
        f'<title>{escape(title)}</title></head>'
        f'<body style="margin:0;padding:0;background:{GROUND}">'
        # Preview line shown in the inbox list, then hidden.
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(intro)}</div>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{GROUND};padding:28px 12px">'
        f'<tr><td align="center">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="max-width:520px;background:#ffffff;border:1px solid {BORDER};border-radius:18px">'
        + ''.join(rows)
        + '</table>'
        f'<p style="margin:16px 0 0;font:400 12px/1.5 {FONT};color:{MUTED}">Plainsight &middot; AI-assisted contract review</p>'
        '</td></tr></table></body></html>'
    )
