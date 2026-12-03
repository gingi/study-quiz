/* Shared by the browser and the focused JavaScript tests. */
var QuizScore = (function () {
  function normalize(value) {
    return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function grade(q, response, mark) {
    var correct = q.type === 'multiple-choice'
      ? response != null && String(response) === String(q.answer)
      : q.answers.some(function (answer) { return normalize(response) === normalize(answer); });
    var eligible = q.type === 'fill-blank' && !correct && normalize(response) !== '';
    var selfMarked = eligible && mark === true;
    return {id: q.id, response: response, correct: correct || selfMarked, selfMarked: selfMarked, canSelfMark: eligible && !selfMarked};
  }
  function score(quiz, answers, marks) {
    var results = quiz.questions.map(function (q) { return grade(q, answers[q.id], marks && marks[q.id]); });
    return {
      correct: results.filter(function (r) { return r.correct; }).length,
      selfMarked: results.filter(function (r) { return r.selfMarked; }).length,
      total: results.length, results: results
    };
  }
  function createAttempt(quiz) {
    var answers = Object.create(null), marks = Object.create(null);
    return {
      check: function (q, response) {
        if (!(q.id in answers)) answers[q.id] = response;
        return grade(q, answers[q.id], marks[q.id]);
      },
      mark: function (q) {
        if (grade(q, answers[q.id], marks[q.id]).canSelfMark) marks[q.id] = true;
        return grade(q, answers[q.id], marks[q.id]);
      },
      score: function () { return score(quiz, answers, marks); }
    };
  }
  return {score: score, createAttempt: createAttempt};
}());
if (typeof module !== 'undefined') module.exports = QuizScore;
