"""Focused structural/failure checks against the real validator and CLI."""
import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('validate', ROOT / 'scripts/validate.py')
validation = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validation)
SAMPLE = ROOT / 'site/quizzes/biology/cell-energy/photosynthesis.json'


class ValidationTests(unittest.TestCase):
    def setUp(self):
        self.quiz = json.loads(SAMPLE.read_text())

    def test_published_sample_and_catalog(self):
        result = subprocess.run([sys.executable, 'scripts/validate.py'], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('and catalog', result.stdout)

    def test_rejects_bad_choice_index(self):
        self.quiz['questions'][0]['answer'] = 99
        self.assertTrue(validation.validate_quiz(self.quiz))

    def test_rejects_duplicate_ids(self):
        self.quiz['questions'].append(copy.deepcopy(self.quiz['questions'][0]))
        self.assertIn('Question ids must be unique', validation.validate_quiz(self.quiz))

    def test_rejects_wrong_question_shape(self):
        self.quiz['questions'][0]['answers'] = ['wrong field']
        self.assertTrue(validation.validate_quiz(self.quiz))

    def test_rejects_path_citation(self):
        self.quiz['questions'][0]['sources'] = ['/private/materials/note.md']
        self.assertTrue(validation.validate_quiz(self.quiz))

    def test_rejects_empty_blank_answers(self):
        self.quiz['questions'][1]['answers'] = []
        self.assertTrue(validation.validate_quiz(self.quiz))

    def test_v2_map_and_feedback_contract(self):
        quiz = self.quiz
        quiz['version'] = 2
        quiz['concepts'] = []
        for i, q in enumerate(quiz['questions']):
            id_ = 'node-' + str(i)
            quiz['concepts'].append({'id': id_, 'name': id_, 'tier': min(i + 1, 3),
                                     'requires': ['node-' + str(i-1)] if i else []})
            q['concept'] = id_
            q['level'] = 'recall' if q['type'] == 'fill-blank' else 'recognize'
            if q['type'] == 'multiple-choice':
                q['feedback'] = ['' if j == q['answer'] else 'Check the distinction.' for j in range(len(q['options']))]
        self.assertEqual(validation.validate_quiz(quiz), [])
        quiz['concepts'][0]['requires'] = ['node-1']
        quiz['questions'][0]['feedback'].pop()
        errors = ' '.join(validation.validate_quiz(quiz))
        self.assertIn('cyclic prerequisite', errors)
        self.assertIn('feedback', errors)
        quiz['version'] = 1
        self.assertTrue(validation.validate_quiz(quiz), 'v2 fields must not leak into v1')

    def test_invalid_cli_is_nonzero_and_preserves_input(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'invalid.json'
            for contents in ('{bad json', '{}'):
                path.write_text(contents)
                result = subprocess.run([sys.executable, 'scripts/validate.py', str(path)], cwd=ROOT, capture_output=True, text=True)
                self.assertEqual(result.returncode, 1)
                self.assertTrue(result.stderr)
                self.assertEqual(path.read_text(), contents)

    def test_missing_file_is_nonzero(self):
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run([sys.executable, 'scripts/validate.py', str(Path(folder) / 'missing.json')], cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(result.returncode, 1)
            self.assertIn('No such file', result.stderr)


if __name__ == '__main__':
    unittest.main()
