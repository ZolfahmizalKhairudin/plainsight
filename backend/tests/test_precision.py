"""Synthetic regression fixtures and mocked-provider contracts, not legal accuracy claims."""
import asyncio
import copy
import io
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import pytest
from fastapi import HTTPException
from PIL import Image, ImageDraw, ImageFont
from database import SessionLocal
from models import Analysis
from services import analysis as review
from services.agreement_builder import AgreementBrief, DraftDocument, GeneratedDocument, generate_agreement
from services.agreement_quality import check_draft, make_quality, DraftAudit, trusted_quality
from services.agreement_history import AgreementRecovery, AgreementVersion
from services.evidence import EvidenceIndex
from services.risk_scoring import finalize_report, deduplicate, aggregate
from services.documents import extract_document_details
from helpers import register_user

CASES = json.loads((Path(__file__).parent / 'fixtures/contract_cases.json').read_text())

@pytest.mark.parametrize('case', CASES, ids=lambda case: case['id'])
def test_synthetic_rule_cases(case):
    result = review.regex_analyse(case['text'], 'synthetic.txt', 0, 0, 0)
    categories = {name for name, score in result['categories'].items() if score > 0}
    assert categories == set(case['categories'])
    assert all(case['text'][f['evidence']['start']:f['evidence']['end']] == f['text'] for f in result['flags'])
    assert all(result['categories'][flag['category']] > 0 for flag in result['flags'] if flag['risk'] != 'ok')


def test_unicode_quotes_offsets_and_repeated_matches():
    text = '📄 The café’s payment\n\tdeadline is 30 days. The café’s payment deadline is 30 days.'
    quote = "The cafe\u0301's payment deadline is 30 days."
    flag = EvidenceIndex(text).ground([{'text': quote}])[0][0]
    assert len(flag['evidence']['matches']) == 2
    for hit in flag['evidence']['matches']:
        assert text[hit['start']:hit['end']].startswith('The café')
    assert flag['text'] == 'The café’s payment\n\tdeadline is 30 days.'
    assert not EvidenceIndex(text).locate('Payment is due within 60 days after receipt.')


def test_grounding_dedupe_and_server_score():
    text = 'All payments may be released at the sole discretion of the client without a payment deadline.'
    flag = {'title':'Payment timing', 'risk':'high', 'category':'payment', 'text':text, 'explanation':'Review timing.'}
    result = finalize_report({'flags':[flag] * 10 + [{**flag, 'text':'This fabricated clause never appeared in the document.'}], 'risk_score':100}, text)
    assert len(result['flags']) == 1 and result['risk_score'] == 60 and result['risk_level'] == 'high'
    assert result['excluded_evidence_count'] == 1
    distinct = [{**flag,'text':'The tenant pays the rent on the first day of each month.'}, {**flag,'text':'The tenant pays the deposit on the final day of each month.'}]
    assert len(deduplicate(distinct)) == 2
    assert aggregate(distinct) == 84
    assert result['scoring_version'] == 'evidence-v5'


@pytest.mark.parametrize('risks,score,level', [
    ([], 0, 'ok'),
    (['low'], 15, 'low'),
    (['medium'], 35, 'medium'),
    (['high'], 60, 'high'),
    (['medium', 'medium'], 58, 'medium'),
    # The level never goes above the most serious finding (these were High or Medium in v4).
    (['medium', 'medium', 'medium'], 59, 'medium'),
    (['medium', 'medium', 'low'], 59, 'medium'),
    (['medium', 'low', 'low', 'low', 'low'], 59, 'medium'),
    (['low', 'low', 'low'], 34, 'low'),
    (['low'] * 7, 34, 'low'),
    (['high', 'medium', 'low'], 78, 'high'),
    (['high', 'medium', 'medium'], 83, 'high'),
    (['high'] * 8, 99, 'high'),
])
def test_scoring_v5_shares_with_a_ceiling_at_the_strongest_finding(risks, score, level):
    flags = [{'risk': risk, 'category': 'general', 'title': f'{risk} {i}'} for i, risk in enumerate(risks)]
    assert aggregate(flags) == score
    assert review.risk_level(score) == level


def ai_candidate(text):
    return review.CandidateReport(flags=[review.AIFlag(title='Notice', text=text, explanation='This could permit abrupt termination.', risk='high', category='termination', severity_reason='High because it allows abrupt termination.', suggestion='Clarify exit and notice rights.')])

@pytest.mark.parametrize('verdict,expected_score', [('supported',60), ('uncertain',0), ('dismissed',0)])
def test_second_pass_controls_scoring(monkeypatch, verdict, expected_score):
    text = 'Either party may terminate on a mutually agreed date after completing its handover.'
    async def fake(system, payload, schema, key, **kwargs):
        if schema == review.CandidateReport: return ai_candidate(text)
        return review.CheckedReport(decisions=[review.FindingDecision(index=0,verdict=verdict,risk='high',reason='The complete wording needs to be interpreted with the agreed handover.',risk_reason='High because the term is one-sided.',context_quotes=[])], limitations=[])
    monkeypatch.setattr(review, 'request_json', fake)
    result = asyncio.run(review.ai_analyse(text,'test.txt',0,14,1,'fake'))
    assert result['risk_score'] == expected_score
    if verdict == 'supported':
        assert result['flags'][0]['risk_reason'] == 'High because the term is one-sided.'
    assert len(result['review']['questions']) == (1 if verdict == 'uncertain' else 0)
    assert result['review']['context_check'] == 'ai_checked'

def test_no_candidates_skip_the_second_review_pass(monkeypatch):
    calls = []
    async def fake(system, payload, schema, key, **kwargs):
        calls.append(schema)
        if schema == review.CandidateReport: return review.CandidateReport(flags=[])
        return review.CheckedReport(decisions=[], limitations=[])
    monkeypatch.setattr(review, 'request_json', fake)
    result = asyncio.run(review.ai_analyse('Plain words with no obligations at all here.', 'test.txt', 0, 8, 1, 'fake'))
    assert calls == [review.CandidateReport]
    assert result['flags'] == [] and result['review']['method'] == 'two_pass'

def test_invented_quotes_are_excluded_and_reported(monkeypatch):
    text = 'The client must pay valid invoices within 30 days after receipt under the agreed process.'
    async def fake(system, payload, schema, key, **kwargs):
        assert schema == review.CandidateReport, 'nothing grounded is left to verify'
        return ai_candidate('The client may terminate immediately for any reason.')
    monkeypatch.setattr(review, 'request_json', fake)
    result = asyncio.run(review.ai_analyse(text, 'test.txt', 0, 15, 1, 'fake'))
    assert result['flags'] == [] and result['review']['excluded_evidence_count'] == 1
    assert 'unmatched excerpts were excluded' in result['summary']

@pytest.mark.parametrize('failure', ['missing_decision','timeout'])
def test_unverifiable_ai_review_cannot_claim_completed(monkeypatch, failure):
    text = 'The client must pay valid invoices within 30 days after receipt under the agreed process.'
    monkeypatch.setenv('GEMINI_API_KEY','test-only')
    async def fake(system, payload, schema, key, **kwargs):
        if failure == 'timeout':
            raise review.GeminiReviewError('timeout', schema.__name__, 'Simulated timeout')
        if schema == review.CandidateReport:
            return ai_candidate('The client may terminate immediately for any reason.' if failure == 'invented_quote' else text)
        if failure == 'missing_decision': return review.CheckedReport(decisions=[], limitations=[])
        return review.CheckedReport(decisions=[review.FindingDecision(index=0,verdict='supported',risk='high',reason='A simulated decision for testing evidence checks.',risk_reason='High because the term is one-sided.',context_quotes=['An invented cross-reference that does not exist in the contract.'])], limitations=[])
    monkeypatch.setattr(review, 'request_json', fake)
    with pytest.raises(review.GeminiReviewError):
        asyncio.run(review.analyse(text,'test.txt',0))

@pytest.mark.parametrize('quote', ['An invented cross-reference that does not exist in the contract.', 'x' * 501])
def test_unmatched_context_moves_finding_to_questions(monkeypatch, quote):
    text = 'The client must pay valid invoices within 30 days after receipt under the agreed process.'
    monkeypatch.setenv('GEMINI_API_KEY','test-only')
    async def fake(system, payload, schema, key, **kwargs):
        if schema == review.CandidateReport:
            return ai_candidate(text)
        return review.CheckedReport(decisions=[review.FindingDecision(index=i,verdict='supported',risk='high',reason='A simulated decision for testing evidence checks.',risk_reason='High because the term is one-sided.',context_quotes=[quote, text] if i == 0 else [text]) for i in range(len(payload['candidates']))], limitations=[])
    monkeypatch.setattr(review, 'request_json', fake)
    result = asyncio.run(review.analyse(text,'test.txt',0))
    assert result['ai_powered'] is True
    questions = result['review']['questions']
    assert questions and questions[0]['risk'] == 'ok'
    assert [q['text'] for q in questions[0]['context_quotes']] == [text]
    assert result['review']['unverified_context_count'] == 1
    assert all(flag['title'] != questions[0]['title'] for flag in result['flags'])

BRIEF = {'agreement_type':'Freelance / services', 'party_one':'Aster Studio', 'party_two':'Birch Client', 'start_date':'2026-11-01', 'purpose':'Provide a website design and handover of approved final deliverables.', 'payment':'MYR 1200 due within 30 days.', 'duration':'Three months.', 'jurisdiction':'Malaysia'}
DOC = {'title':'Services agreement', 'sections':[
    {'heading':'Parties and scope','body':'Aster Studio provides website design to Birch Client from 2026-11-01 for three months.'},
    {'heading':'Payment','body':'Birch Client pays Aster Studio MYR 1200 within 30 days of a valid invoice. [INVOICE ADDRESS]'},
    {'heading':'Approval and ownership','body':'[APPROVAL PROCESS] and [REVISIONS]. [AGREED OWNERSHIP AND USE RIGHTS] must be confirmed before work begins.'},
    {'heading':'Signatures','body':'Aster Studio: [SIGNATURE] [DATE]. Birch Client: [SIGNATURE] [DATE].'}
], 'suggestions':[], 'missing_details':['Confirm approval, revision and ownership arrangements.']}


def test_draft_facts_placeholders_and_signed_review():
    brief, document = AgreementBrief(**BRIEF), DraftDocument(**DOC)
    report = make_quality(brief, document, DraftAudit(issues=[]))
    assert not any(issue.level == 'error' for issue in report.issues)
    document.quality = report
    assert trusted_quality(brief, document).ai_review == 'completed'
    document.sections[1].body = document.sections[1].body.replace('1200','9000')
    assert trusted_quality(brief, document) is None
    issues = check_draft(brief, document)
    assert {'unconfirmed_amount','missing_amount'}.issubset({issue.code for issue in issues})

@pytest.mark.parametrize('change,code', [('party','party_mismatch'),('date','date_mismatch'),('duplicate','duplicate_body'),('signature','signature_order'),('assurance','legal_assurance')])
def test_draft_consistency_failures(change, code):
    doc = copy.deepcopy(DOC)
    if change == 'party': doc['sections'][0]['body'] = doc['sections'][0]['body'].replace('Aster Studio','Aster Studios'); doc['sections'][1]['body'] = doc['sections'][1]['body'].replace('Aster Studio','Other'); doc['sections'][-1]['body'] = 'Other: [SIGNATURE]. Birch Client: [SIGNATURE].'
    if change == 'date': doc['sections'][0]['body'] = doc['sections'][0]['body'].replace('2026-11-01','2026-12-01')
    if change == 'duplicate': doc['sections'].insert(1,copy.deepcopy(doc['sections'][0]))
    if change == 'signature': doc['sections'].append({'heading':'Further duties','body':'Additional wording for review.'})
    if change == 'assurance': doc['sections'][0]['body'] += ' This contract is fully compliant with all laws.'
    assert code in {issue.code for issue in check_draft(AgreementBrief(**BRIEF), DraftDocument(**doc))}


def test_generation_checks_and_unmatched_audit(monkeypatch):
    from services import gemini_json
    monkeypatch.setenv('GEMINI_API_KEY','test-only')
    async def fake(system, payload, schema, key, reasoning=True):
        assert reasoning is False  # drafting leaves the effort setting out
        return GeneratedDocument(**DOC) if schema == GeneratedDocument else DraftAudit(issues=[])
    monkeypatch.setattr(gemini_json,'request_json',fake)
    doc = asyncio.run(generate_agreement(AgreementBrief(**BRIEF)))
    assert doc.quality.ai_review == 'completed'
    async def bad_audit(system, payload, schema, key, reasoning=True):
        if schema == GeneratedDocument: return GeneratedDocument(**DOC)
        return DraftAudit(issues=[{'code':'example','level':'review','title':'Unknown','detail':'Simulated unmatched excerpt','section':1,'quote':'A passage invented by the reviewer, absent from the draft.'}])
    monkeypatch.setattr(gemini_json,'request_json',bad_audit)
    with pytest.raises(HTTPException) as error: asyncio.run(generate_agreement(AgreementBrief(**BRIEF)))
    assert error.value.status_code == 502


def test_generated_unconfirmed_commitments_are_blocked(monkeypatch):
    from services import gemini_json
    monkeypatch.setenv('GEMINI_API_KEY','test-only')
    bad = copy.deepcopy(DOC); bad['sections'][1]['body'] = 'Birch Client pays an additional MYR 9000 penalty.'
    calls = []
    async def fake(system, payload, schema, key, reasoning=True):
        assert reasoning is False  # drafting leaves the effort setting out
        calls.append(payload)
        return GeneratedDocument(**bad)
    monkeypatch.setattr(gemini_json,'request_json',fake)
    with pytest.raises(HTTPException) as error: asyncio.run(generate_agreement(AgreementBrief(**BRIEF)))
    assert error.value.status_code == 502 and len(calls) == 2
    assert 'problems' in calls[-1]


def test_sources_progress_idempotency_and_permissions(client, registered, monkeypatch):
    _, headers = registered
    text = 'The company may terminate this agreement without cause or prior notice at any time.'
    body = {'text':text,'file_name':'sample.txt','request_id':'test-request-001'}
    async def unavailable(*args, **kwargs):
        raise review.GeminiReviewError('provider_unavailable', 'CandidateReport', 'Simulated 503')

    with monkeypatch.context() as outage:
        outage.setattr(review, 'request_json', unavailable)
        failed = client.post('/api/analyse', headers=headers, json=body)
        assert failed.status_code == 503
        streamed = client.post('/api/analyse/stream', headers=headers, json=body)
        event = json.loads(streamed.text.splitlines()[-1])
        assert event['type'] == 'error' and event['status'] == 503
        assert client.get('/api/analyses', headers=headers).json() == []

    response = client.post('/api/analyse/stream',headers=headers,json=body)
    events = [json.loads(line) for line in response.text.splitlines()]
    assert [event.get('stage') for event in events if event['type']=='stage'] == ['validation','ai_review','verification','scoring','saving']
    done = events[-1]; assert done['type'] == 'complete'
    source = client.get(f"/api/analyses/{done['id']}/source",headers=headers)
    assert source.status_code == 200 and source.json()['text'] == text
    assert source.headers['cache-control'] == 'no-store'
    again = client.post('/api/analyse/stream',headers=headers,json=body)
    assert json.loads(again.text.splitlines()[-1])['id'] == done['id']
    assert len(client.get('/api/analyses',headers=headers).json()) == 1
    changed = client.post('/api/analyse',headers=headers,json={**body,'text':text+' Extra terms.'})
    assert changed.status_code == 409
    other = register_user(client).json(); other_headers = {'Authorization':'Bearer '+other['token']}
    assert client.get(f"/api/analyses/{done['id']}/source",headers=other_headers).status_code == 404
    assert client.get(f"/api/admin/analyses/{done['id']}/source",headers=headers).status_code == 403
    assert client.post('/api/comparisons',headers=other_headers,json={'before':{'kind':'analysis','id':done['id']},'after':{'kind':'analysis','id':done['id']}}).status_code == 404
    # The Compare page shows each side's risk level rather than a number.
    own = client.post('/api/comparisons',headers=headers,json={'before':{'kind':'analysis','id':done['id']},'after':{'kind':'analysis','id':done['id']}})
    assert own.status_code == 200, own.text
    saved = client.get(f"/api/analyses/{done['id']}",headers=headers).json()
    assert own.json()['before']['risk_level'] == saved['risk_level']
    assert client.delete(f"/api/analyses/{done['id']}",headers=headers).status_code == 200


def test_recovery_before_generation_and_concurrent_tabs(client, registered):
    headers = registered[1]
    state = {'brief': {'purpose':'incomplete'}, 'draft':None, 'draftId':None, 'at':123456789}
    assert client.put('/api/agreement-recovery/new',headers=headers,json={'revision':0,'state':state}).json()['revision'] == 1
    assert client.put('/api/agreement-recovery/new',headers=headers,json={'revision':0,'state':state}).status_code == 409
    assert client.get('/api/agreement-recovery/new',headers=headers).json()['state'] == state
    assert client.get('/api/agreement-recoveries/latest',headers=headers).json()['state'] == state
    assert client.delete('/api/agreement-recovery/new?revision=0',headers=headers).status_code == 409
    other = register_user(client).json(); other_headers = {'Authorization':'Bearer '+other['token']}
    assert client.get('/api/agreement-recovery/new',headers=other_headers).json()['state'] is None
    assert client.get('/api/agreement-recovery/draft-999',headers=headers).status_code == 404
    with SessionLocal() as db:
        row = db.get(AgreementRecovery,(registered[0]['user']['id'],'new')); row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1); db.commit()
    assert client.get('/api/agreement-recovery/new',headers=headers).json()['state'] is None


def test_saved_version_history_comparison_and_stale_save(client, registered):
    headers = registered[1]
    body = {'brief':BRIEF,'document':copy.deepcopy(DOC)}
    created = client.post('/api/agreements',headers=headers,json=body)
    assert created.status_code == 201, created.text
    saved = created.json(); draft_id = saved['id']
    assert client.put(f'/api/agreements/{draft_id}',headers=headers,json=body).status_code == 428
    body['expected_version'] = saved['version']; body['document']['sections'][1]['body'] = body['document']['sections'][1]['body'].replace('30 days','7 days')
    updated = client.put(f'/api/agreements/{draft_id}',headers=headers,json=body)
    assert updated.status_code == 200,updated.text
    assert client.put(f'/api/agreements/{draft_id}',headers=headers,json=body).status_code == 409
    versions = client.get(f'/api/agreements/{draft_id}/versions',headers=headers).json()
    assert len(versions) == 2
    comparison = client.post('/api/comparisons',headers=headers,json={'before':{'kind':'draft','id':draft_id,'version_id':versions[-1]['id']},'after':{'kind':'draft','id':draft_id}})
    assert comparison.status_code == 200,comparison.text
    assert comparison.json()['counts']['changed'] == 1
    change = comparison.json()['changes'][0]
    assert '30 days' in change['before'] and '7 days' in change['after']
    assert any('Time periods' in note for note in change['notes'])
    assert change['inline']['after']
    assert client.delete(f'/api/agreements/{draft_id}',headers=headers).status_code == 200
    with SessionLocal() as db: assert db.query(AgreementVersion).count() == 0


def test_ocr_image_pdf_locally():
    import shutil
    if not shutil.which('tesseract'): pytest.skip('Install Tesseract to run the real OCR fixture')
    image = Image.new('RGB',(1600,1300),'white'); draw = ImageDraw.Draw(image)
    try: font = ImageFont.truetype('DejaVuSans.ttf',36)
    except OSError: font = ImageFont.load_default(size=36)
    lines = ['SYNTHETIC SERVICES AGREEMENT','The client must pay valid invoices within 30 days.',
             'The supplier delivers the agreed work to the client.', 'Either party may terminate with 30 days notice.']
    for i, line in enumerate(lines): draw.text((60,80+i*110),line,fill='black',font=font)
    output = io.BytesIO(); image.save(output,format='PDF',resolution=150)
    result = extract_document_details('scan.pdf',output.getvalue())
    assert '30 days' in result.text and result.metadata['ocr_pages'] == 1
    assert result.metadata['pages'][0]['ocr_confidence'] > 55
    assert any('OCR was used' in warning for warning in result.metadata['warnings'])


def test_ocr_failure_does_not_save_partial_analysis(client, registered, monkeypatch):
    from services import documents
    monkeypatch.setattr(documents,'_ocr_page',lambda *args: (_ for _ in ()).throw(HTTPException(422,'Scan is unclear')))
    image = Image.new('RGB',(500,500),'white'); output = io.BytesIO(); image.save(output,format='PDF')
    response = client.post('/api/analyse/upload/stream',headers=registered[1],files={'file':('scan.pdf',output.getvalue())},data={'request_id':'ocr-test-001'})
    event = json.loads(response.text.splitlines()[-1])
    assert event['type']=='error' and event['status']==422
    assert client.get('/api/analyses',headers=registered[1]).json() == []


def test_currency_aliases_do_not_create_false_amount_alarms():
    brief = AgreementBrief(**BRIEF)
    doc = copy.deepcopy(DOC); doc['sections'][1]['body'] = doc['sections'][1]['body'].replace('MYR 1200','RM 1,200.00')
    assert not any(issue.code in {'unconfirmed_amount','missing_amount'} for issue in check_draft(brief,DraftDocument(**doc)))


def test_whitespace_wrapping_does_not_change_comparison():
    from services.comparison import compare_documents
    result = compare_documents({'title':'A','text':'Payment is due within 30 days.','flags':[]}, {'title':'B','text':'Payment is due\nwithin  30 days.','flags':[]})
    assert result['changes'] == []

def test_placeholder_only_review_errors_do_not_fail_the_draft():
    brief, document = AgreementBrief(**{**BRIEF, 'party_one': ''}), DraftDocument(**DOC)
    audit = DraftAudit(issues=[
        {'code': 'party', 'level': 'error', 'title': 'Party One name placeholder', 'detail': 'The first party is still a named placeholder.'},
        {'code': 'party_changed', 'level': 'error', 'title': 'Placeholder replaced with an invented name', 'detail': 'The draft invented a party name.'},
    ])
    levels = {issue.title: issue.level for issue in make_quality(brief, document, audit).issues}
    assert levels['Party One name placeholder'] == 'review'
    assert levels['Placeholder replaced with an invented name'] == 'error'
