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
    assert sent['subject'] == 'Plainsight — ' + title and '654321' not in sent['subject']
    assert '654321' in sent['text'] and '654<span style="display:inline-block;width:.25em"></span>321' in sent['html']
    assert ('new@example.com' in sent['html']) == (purpose == 'change_old')


def test_link_emails_talk_about_the_link_not_a_code():
    html = security_email_html('Approve email change', 'Intro', url='https://example.com/verify', url_label='Approve')
    assert 'share this link' in html and 'this code' not in html
