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
