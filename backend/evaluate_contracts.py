"""Repeatable category regression check. Default: local rules, synthetic fixtures.
Use --cases with reviewer-labelled contracts; --ai explicitly sends them to Gemini.
No result from this script is a legal-accuracy certification.
"""
import argparse
import asyncio
import json
from pathlib import Path
from services.analysis import analyse, regex_analyse

async def evaluate(cases, ai=False):
    rows = []
    for case in cases:
        text = case['text']
        report = await analyse(text, case['id'], 0) if ai else regex_analyse(text, case['id'], 0, len(text.split()), 0)
        actual = sorted(name for name, score in report['categories'].items() if score)
        expected = sorted(case['categories'])
        rows.append({'id': case['id'], 'expected_categories': expected, 'actual_categories': actual,
                     'matched': actual == expected, 'indicator': report['risk_score'],
                     'ai_completed': report['ai_powered'], 'finding_count': len(report['flags'])})
    return {'mode': 'two_pass_ai_when_available' if ai else 'local_rules', 'cases': len(rows),
            'matched': sum(row['matched'] for row in rows), 'results': rows,
            'limitation': 'Category regression results depend on the supplied labels. Bundled fixtures are synthetic and not independently lawyer-reviewed. This is not an estimate of real-world legal accuracy.'}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cases', type=Path, default=Path(__file__).parent/'tests/fixtures/contract_cases.json')
    parser.add_argument('--ai', action='store_true', help='Send each case to the configured Gemini model for two-pass review')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    result = asyncio.run(evaluate(json.loads(args.cases.read_text()), args.ai))
    output = json.dumps(result, indent=2, ensure_ascii=False)
    if args.output: args.output.write_text(output + '\n')
    else: print(output)
    raise SystemExit(0 if result['matched'] == result['cases'] else 1)
