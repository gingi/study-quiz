"""Validate drafts given as arguments, or all published quizzes and their catalog."""
import json
from pathlib import Path
import sys

from jsonschema import Draft7Validator

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = json.loads((ROOT / 'schema/quiz.schema.json').read_text())
Draft7Validator.check_schema(SCHEMA)
VALIDATOR = Draft7Validator(SCHEMA)


def validate_quiz(quiz):
    errors = [f"{'/'.join(map(str, e.absolute_path))}: {e.message}"
              for e in VALIDATOR.iter_errors(quiz)]
    if errors:
        return errors
    ids = [q['id'] for q in quiz['questions']]
    if len(ids) != len(set(ids)):
        errors.append('Question ids must be unique')
    for q in quiz['questions']:
        if q['type'] == 'multiple-choice' and q['answer'] >= len(q['options']):
            errors.append(f"{q['id']}: answer index outside options")
        for source in q['sources']:
            if not source.strip() or 'http' in source.lower() or '@' in source:
                errors.append(f"{q['id']}: sources must be short titles, not links/identities")
    if quiz['version'] == 2:
        errors.extend(validate_pack(quiz))
    return errors


def validate_pack(pack):
    errors = []
    nodes = {c['id']: c for c in pack['concepts']}
    if len(nodes) != len(pack['concepts']):
        errors.append('Concept ids must be unique')
    tiers = {c['tier'] for c in nodes.values()}
    if tiers not in ({1, 2, 3}, {1, 2, 3, 4}):
        errors.append('Use three or four consecutive tiers starting at 1')
    # Remove nodes whose prerequisites are resolved. Anything left has a missing
    # prerequisite or depends on a cycle; neither makes a playable roadmap.
    resolved = set()
    while True:
        ready = {key for key, c in nodes.items() if set(c['requires']) <= resolved}
        if ready <= resolved:
            break
        resolved |= ready
    if resolved != set(nodes):
        errors.append('Unknown or cyclic prerequisite: ' + ', '.join(sorted(set(nodes) - resolved)))
    playable = set()
    for q in pack['questions']:
        if q['concept'] not in nodes:
            errors.append(f"{q['id']}: unknown concept")
        elif not q.get('boss'):
            playable.add(q['concept'])
        if q['level'] == 'recall' and q['type'] != 'fill-blank':
            errors.append(f"{q['id']}: recall must not show options")
        if q['type'] == 'multiple-choice':
            options = q['options']
            if len(q['feedback']) != len(options) or any(not f.strip() for i, f in enumerate(q['feedback']) if i != q['answer']):
                errors.append(f"{q['id']}: provide feedback for every distractor aligned with options")
            if 'misconception' in q:
                tags = q['misconception']
                if len(tags) != len(options) or any((tag is None) != (i == q['answer']) for i, tag in enumerate(tags)):
                    errors.append(f"{q['id']}: align misconception tags with options; use null for the key")
    if playable != set(nodes):
        errors.append('Every concept needs a non-boss question')
    return errors


def main(args):
    published = not args
    paths = [Path(p) for p in args] if args else sorted((ROOT / 'site/quizzes').glob('*/*/*.json'))
    failures = []
    quizzes = []
    if not paths:
        failures.append('No quiz files found')
    for path in paths:
        try:
            quiz = json.loads(path.read_text())
            errors = validate_quiz(quiz)
            failures.extend(f'{path}: {error}' for error in errors)
            if not errors:
                quizzes.append((path, quiz))
        except (OSError, ValueError) as error:
            failures.append(f'{path}: {error}')
    if published:
        try:
            catalog = json.loads((ROOT / 'site/quizzes/catalog.json').read_text())
            expected = []
            titles = {}
            for path, quiz in quizzes:
                relative = path.relative_to(ROOT / 'site').as_posix()
                layout = f"quizzes/{quiz['subject']['id']}/{quiz['exam']['id']}/{quiz['id']}.json"
                if relative != layout:
                    failures.append(f'{path}: expected path {layout}')
                for key in ('subject', 'exam'):
                    identity = (key, quiz['subject']['id'], quiz[key]['id'])
                    if identity in titles and titles[identity] != quiz[key]['title']:
                        failures.append(f'{path}: conflicting {key} title')
                    titles[identity] = quiz[key]['title']
                expected.append({'path': relative, 'title': quiz['title'], 'subject': quiz['subject'], 'exam': quiz['exam']})
            if not isinstance(catalog, list) or sorted(catalog, key=lambda x: x['path']) != sorted(expected, key=lambda x: x['path']):
                failures.append('Catalog must list every published quiz exactly once with matching metadata')
        except (OSError, ValueError, KeyError, TypeError) as error:
            failures.append(f'Catalog: {error}')
    if failures:
        print('\n'.join(failures), file=sys.stderr)
        return 1
    print(f'Validated {len(paths)} quiz file(s)' + (' and catalog.' if published else '.'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
