"""Security emails: the branded template and what each code email says."""
import pytest
from services import email_security
from services.email_templates import security_email_html


def test_code_email_shows_the_code_and_escapes_every_value():
    html = security_email_html('Verify <your> email', 'Intro & more', code='123456',
                               details=(('Requested new address', '<script>x@y.com</script>'),))
    assert '123<span style="display:inline-block;width:.25em"></span>456' in html
    assert 'Expires in 10 minutes' in html
    assert '<script>' not in html and '&lt;script&gt;' in html
    assert 'Verify &lt;your&gt; email' in html and 'Intro &amp; more' in html


@pytest.mark.parametrize('bad', ['12345', 'abcdef', '1234567', '12 456'])
def test_only_six_digit_codes_are_rendered(bad):
    with pytest.raises(ValueError):
        security_email_html('Title', 'Intro', code=bad)


@pytest.mark.parametrize('url', ['javascript:alert(1)', 'ftp://example.com/x', '//example.com'])
def test_links_must_be_http(url):
    with pytest.raises(ValueError):
        security_email_html('Title', 'Intro', url=url, url_label='Go')


@pytest.mark.parametrize('purpose', ['signup', 'reset', 'change_old', 'change_new'])
def test_each_code_email_uses_the_template_and_keeps_the_code_out_of_the_subject(monkeypatch, purpose):
    sent = {}
    monkeypatch.setattr(email_security, 'send_email', lambda to, subject, text, **kw: sent.update(to=to, subject=subject, text=text, **kw))

    class Row:
        email = 'person@example.com'
        data = {'new_email': 'new@example.com'}
        ready = False

    Row.purpose = purpose

    class Db:
        def commit(self):
            pass

    email_security.deliver_code(Db(), Row, '654321')
    title = email_security.CODE_COPY[purpose][0]
    assert sent['subject'] == 'Plainsight: ' + title and '654321' not in sent['subject']
    assert '654321' in sent['text'] and '654<span style="display:inline-block;width:.25em"></span>321' in sent['html']
    assert ('new@example.com' in sent['html']) == (purpose == 'change_old')


def test_link_emails_talk_about_the_link_not_a_code():
    html = security_email_html('Approve email change', 'Intro', url='https://example.com/verify', url_label='Approve')
    assert 'share this link' in html and 'this code' not in html


# ── Welcome, report and draft emails share the same layout ──
from types import SimpleNamespace
from services.agreement_builder import DraftDocument
from services.email_delivery import subject_line
from services.email_templates import analysis_email_html, draft_email_html, welcome_email_html


def test_subject_lines_drop_line_breaks_and_stay_short():
    assert subject_line('Plainsight report: ', 'Lease\r\nBcc: x@y.com') == 'Plainsight report: Lease Bcc: x@y.com'
    assert subject_line('Plainsight report: ', '') == 'Plainsight report'
    assert len(subject_line('Plainsight draft: ', 'x' * 500)) == 200


def test_welcome_email_links_to_the_app_only_when_its_address_is_known():
    assert 'href=' not in welcome_email_html('Aina')
    assert 'href="https://plainsight.example/home"' in welcome_email_html('Aina', 'https://plainsight.example')
    assert '&lt;b&gt;' in welcome_email_html('<b>')


def test_report_email_escapes_findings_and_orders_them_by_level():
    a = SimpleNamespace(id=7, file_name='<lease>.pdf', risk_level='high', risk_score=78, summary='A & B', word_count=1200,
                        ai_powered=True, review_record=None,
                        flags=[{'title': 'Low one', 'risk': 'low'}, {'title': '<script>x</script>', 'risk': 'high', 'explanation': 'Why'}])
    html = analysis_email_html(a, 'https://plainsight.example')
    assert '<script>' not in html and '&lt;script&gt;' in html and '&lt;lease&gt;.pdf' in html
    assert html.index('&lt;script&gt;') < html.index('Low one')
    assert 'https://plainsight.example/results/7' in html and '78 out of 100' in html


def test_draft_email_shows_every_section():
    doc = DraftDocument(title='Tenancy <draft>', sections=[{'heading': '1. Rent', 'body': 'Pay monthly.\nOn time.'}, {'heading': 'Deposit', 'body': 'Two months.'}])
    html = draft_email_html(doc)
    assert 'Tenancy &lt;draft&gt;' in html and '1. Rent' in html and '2. Deposit' in html and 'Pay monthly.<br>On time.' in html
