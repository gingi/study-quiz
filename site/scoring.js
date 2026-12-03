/* Shared by the browser and the focused JavaScript tests. */
var QuizScore = (function () {
  function normalize(value) {
    return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function score(quiz, answers) {
    var results = quiz.questions.map(function (q) {
      var response = answers[q.id];
      var correct = q.type === 'multiple-choice'
        ? response != null && String(response) === String(q.answer)
        : q.answers.some(function (answer) { return normalize(response) === normalize(answer); });
      return {id: q.id, correct: correct};
    });
    return {correct: results.filter(function (r) { return r.correct; }).length, total: results.length, results: results};
  }
  return {score: score};
}());
if (typeof module !== 'undefined') module.exports = QuizScore;
