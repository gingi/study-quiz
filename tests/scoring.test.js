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
var marked = {q1: true, q2: true};
var answers = {q1: '1', q2: 'my equivalent term'};
var rescored = QuizScore.score(quiz, answers, marked);
equal([rescored.correct, rescored.selfMarked, rescored.results.map(function(r) { return r.correct; })],
  [1, 1, [false, true]], 'Self-mark credits only the missed fill-in, never a choice');
equal(QuizScore.score(quiz, answers, marked), rescored, 'Rescoring does not award duplicate credit');
equal(QuizScore.score(quiz, answers).correct, 0, 'Without self-marks the original answer is still wrong');
equal(QuizScore.score(quiz, {q2: 'co2'}, marked).selfMarked, 0, 'Automatic matches are not self-marked');
equal(QuizScore.score(quiz, {q2: '   '}, marked).correct, 0, 'An unanswered question cannot be self-marked');
var attempt = QuizScore.createAttempt(quiz);
var first = attempt.check(quiz.questions[1], 'my equivalent term');
equal([first.response, first.correct, first.canSelfMark], ['my equivalent term', false, true], 'Checking grades just that response');
equal(attempt.check(quiz.questions[1], 'CO2'), first, 'Rechecking cannot replace a locked answer');
attempt.mark(quiz.questions[1]);
attempt.check(quiz.questions[0], '0'); // previously unchecked; graded at submission
var final = attempt.score();
equal([final.correct, final.selfMarked, final.results[1].response], [2, 1, 'my equivalent term'], 'Final grading combines new answers and earlier self-marks');
var fresh = QuizScore.createAttempt(quiz);
equal(fresh.check(quiz.questions[1], 'CO2').selfMarked, false, 'A new attempt has no locks or marks');
fresh.check(quiz.questions[0], null);
equal(fresh.check(quiz.questions[0], '0').correct, false, 'Checking an empty answer locks it too');
var printResult = 'Scoring checks passed (16 contracts).';
if (typeof print === 'function') print(printResult); else console.log(printResult);
