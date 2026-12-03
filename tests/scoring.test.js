/* Run from repo root: jjs tests/scoring.test.js (or node tests/scoring.test.js). */
if (typeof load === 'function') load('site/scoring.js');
else var QuizScore = require('../site/scoring.js');
function equal(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(message + ': ' + JSON.stringify(actual));
}
var quiz = {questions: [
  {id: 'q1', type: 'multiple-choice', options: ['Light', 'Heat'], answer: 0},
  {id: 'q2', type: 'fill-blank', answers: ['carbon dioxide', 'CO2']}
]};
equal(QuizScore.score(quiz, {q1: '0', q2: '  CARBON   DIOXIDE  '}).correct, 2, 'Choice and normalized text score');
equal(QuizScore.score(quiz, {q2: 'co2'}).correct, 1, 'Alias accepted; missing choice not option zero');
equal(QuizScore.score(quiz, {q1: '1', q2: 'carbon'}).correct, 0, 'Wrong answers and substrings rejected');
equal(QuizScore.score(quiz, {}).results.map(function(r) { return r.correct; }), [false, false], 'Blanks incorrect');
equal(QuizScore.score(quiz, {q1: '0', q2: 'co2'}).total, 2, 'Total questions');
equal(QuizScore.score(quiz, {q2: 'carbon-dioxide'}).correct, 0, 'Punctuation not silently removed');
printResult = 'Scoring checks passed (6 contracts).';
if (typeof print === 'function') print(printResult); else console.log(printResult);
