import json

from services.contract_chat import validated_reply

# As extracted from a PDF: curly quotes, an en dash, a soft hyphen and a line break.
DOCUMENT = ('6.3 We are not liable to you for any form of compen­sation in the event of delay.\n'
            'The “Seller” may change the schedule – with notice.')


def reply(*quotes):
    return json.dumps({'supported': True, 'claims': [{'text': 'Claim.', 'quote': q} for q in quotes]})


def test_quotes_differing_only_in_typography_or_case_are_verified():
    result = validated_reply(reply(
        'we are not liable to you for any form of compensation in the event of delay',
        'The "Seller" may change the schedule - with notice.',
    ), DOCUMENT)
    assert result['supported'] is True
    assert len(result['evidence']) == 2


def test_a_quote_that_is_not_in_the_document_is_still_refused():
    result = validated_reply(reply('We are liable for compensation in the event of delay.'), DOCUMENT)
    assert result['supported'] is False
