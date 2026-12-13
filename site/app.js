/* No storage, network services, or HTML rendering of quiz text. */
(function () {
  'use strict';
  var main = document.getElementById('content');
  var catalog;
  var generation = 0;
  function el(tag, text, parent) {
    var node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }
  function link(text, hash, parent) {
    var a = el('a', text, parent); a.href = hash; return a;
  }
  function heading(title) {
    main.replaceChildren();
    document.title = title + ' | Study quiz';
    var h = el('h1', title, main); h.tabIndex = -1; h.focus();
  }
  function breadcrumbs(subject, exam) {
    var nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Quiz navigation');
    link('Subjects', '#', nav);
    if (subject) { el('span', ' / ', nav); link(subject.title, '#' + subject.id, nav); }
    if (exam) { el('span', ' / ', nav); link(exam.title, '#' + subject.id + '/' + exam.id, nav); }
    main.insertBefore(nav, main.firstChild);
  }
  function menu(items) {
    var list = el('ul', null, main); list.className = 'menu';
    items.forEach(function (item) { link(item.title, item.hash, el('li', null, list)); });
  }
  function unique(items, key) {
    return items.filter(function (item, index) { return items.findIndex(function (other) { return other[key].id === item[key].id; }) === index; });
  }
  function fetchJSON(path) {
    return fetch(path).then(function (response) {
      if (!response.ok) throw new Error('Could not load file');
      return response.json();
    });
  }
  function showQuiz(quiz, entry) {
    heading(quiz.title); breadcrumbs(entry.subject, entry.exam);
    el('p', quiz.questions.length + ' questions. One point each. Leave a question blank if you are unsure; blanks count as incorrect.', main);
    el('p', 'Text answers ignore case and extra spaces, but spelling and punctuation must match an accepted answer.', main);
    var attempt = QuizScore.createAttempt(quiz);
    var mode = el('fieldset', null, main);
    el('legend', 'When should answers be graded?', mode);
    el('p', 'You can switch modes at any time. Checking an answer locks it, even if it is blank.', mode);
    var checkButtons = [];
    ['Grade at the end', 'Check each answer'].forEach(function (name, i) {
      var label = el('label', null, mode); label.className = 'choice';
      var radio = el('input', null, label); radio.type = 'radio'; radio.name = 'grading-mode'; radio.checked = i === 0;
      el('span', name, label);
      radio.addEventListener('change', function () {
        checkButtons.forEach(function (button) { button.hidden = i === 0; });
      });
    });
    var form = el('form', null, main);
    quiz.questions.forEach(function (q, index) {
      var field = el('fieldset', null, form);
      el('legend', (index + 1) + '. ' + q.prompt, field);
      if (q.type === 'multiple-choice') {
        q.options.forEach(function (option, i) {
          var label = el('label', null, field); label.className = 'choice';
          var input = el('input', null, label); input.type = 'radio'; input.name = q.id; input.value = String(i);
          el('span', option, label);
        });
      } else {
        var id = 'answer-' + q.id;
        var label = el('label', 'Your answer', field); label.htmlFor = id;
        var input = el('input', null, field); input.type = 'text'; input.id = id; input.name = q.id; input.autocomplete = 'off';
      }
      var check = el('button', 'Check now', field); check.type = 'button'; check.hidden = true;
      check.setAttribute('aria-label', 'Check now: question ' + (index + 1));
      checkButtons.push(check);
      check.addEventListener('click', function () {
        var result = attempt.check(q, new FormData(form).get(q.id));
        field.querySelectorAll('input').forEach(function (answer) { answer.disabled = true; });
        check.remove();
        feedback(field, q, index, result, attempt).focus();
      });
    });
    var button = el('button', 'Check answers', form); button.type = 'submit';
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var data = new FormData(form);
      quiz.questions.forEach(function (q) { attempt.check(q, data.get(q.id)); });
      showResults(quiz, entry, attempt);
    });
  }
  function feedback(parent, q, index, result, attempt, updateScore) {
    var verdict = el('p', result.selfMarked ? 'Correct (self-marked)' : result.correct ? 'Correct' : 'Incorrect', parent);
    verdict.className = result.correct ? 'correct' : 'incorrect'; verdict.tabIndex = -1;
    var response = result.response;
    var display = q.type === 'multiple-choice' && response != null ? q.options[Number(response)] : response;
    el('p', 'Your answer: ' + (display && display.trim() ? display : 'Not answered'), parent);
    el('p', q.type === 'multiple-choice' ? 'Correct answer: ' + q.options[q.answer] : 'Accepted answers: ' + q.answers.join('; '), parent);
    el('p', q.explanation, parent);
    el('p', 'Source: ' + q.sources.join('; '), parent).className = 'source';
    if (result.canSelfMark) {
      var mark = el('button', 'Count mine as correct', parent); mark.type = 'button';
      mark.setAttribute('aria-label', 'Count mine as correct for question ' + (index + 1));
      mark.addEventListener('click', function () {
        attempt.mark(q); verdict.textContent = 'Correct (self-marked)'; verdict.className = 'correct';
        verdict.focus(); mark.remove();
        if (updateScore) updateScore();
      });
    }
    return verdict;
  }
  function showResults(quiz, entry, attempt) {
    heading('Your results'); breadcrumbs(entry.subject, entry.exam);
    var summary = el('p', null, main); summary.setAttribute('role', 'status');
    function updateScore() {
      var score = attempt.score();
      summary.textContent = 'Your score: ' + score.correct + ' out of ' + score.total + ' (' + score.selfMarked + ' self-marked).';
      return score;
    }
    var score = updateScore();
    el('p', 'Compare your answers below. If a fill-in answer means the same thing as an accepted answer, you can count it as correct.', main);
    quiz.questions.forEach(function (q, i) {
      var section = el('section', null, main); section.className = 'review';
      el('h2', (i + 1) + '. ' + q.prompt, section);
      feedback(section, q, i, score.results[i], attempt, updateScore);
    });
    var retry = el('button', 'Try again', main);
    retry.addEventListener('click', function () { showQuiz(quiz, entry); });
  }
  function route() {
    var request = ++generation;
    var parts = location.hash.slice(1).split('/').filter(Boolean);
    if (!parts.length) {
      heading('What are you studying?');
      el('p', 'Choose a subject, then an exam to practise.', main);
      menu(unique(catalog, 'subject').map(function (q) { return {title: q.subject.title, hash: '#' + q.subject.id}; }));
      if (!catalog.length) el('p', 'No quizzes yet. Add a reviewed quiz to the catalog to begin.', main);
      return;
    }
    var subjects = catalog.filter(function (q) { return q.subject.id === parts[0]; });
    if (!subjects.length || parts.length > 3) return missing();
    var subject = subjects[0].subject;
    if (parts.length === 1) {
      heading(subject.title + ' exams'); breadcrumbs();
      menu(unique(subjects, 'exam').map(function (q) { return {title: q.exam.title, hash: '#' + subject.id + '/' + q.exam.id}; })); return;
    }
    var exams = subjects.filter(function (q) { return q.exam.id === parts[1]; });
    if (!exams.length) return missing();
    var exam = exams[0].exam;
    if (parts.length === 2) {
      heading(exam.title); breadcrumbs(subject);
      menu(exams.map(function (q) { return {title: q.title, hash: '#' + subject.id + '/' + exam.id + '/' + q.path.split('/').pop().replace(/\.json$/, '')}; })); return;
    }
    var entry = exams.find(function (q) { return q.path === 'quizzes/' + parts.join('/') + '.json'; });
    if (!entry) return missing();
    heading('Loading quiz…');
    fetchJSON(entry.path).then(function (quiz) {
      if (request !== generation) return;
      if (quiz.version === 2) showAriadne(quiz, {main, el, heading, nav: () => breadcrumbs(subject, exam)});
      else showQuiz(quiz, entry);
    }).catch(function () {
      if (request === generation) { heading('Quiz could not load'); breadcrumbs(subject, exam); el('p', 'Return to the exam and try again. If this continues, ask the quiz author to validate the published files.', main); }
    });
  }
  function missing() { heading('Page not found'); breadcrumbs(); el('p', 'Choose Subjects to find an available exam.', main); }
  fetchJSON('quizzes/catalog.json').then(function (data) {
    catalog = data; window.addEventListener('hashchange', route); route();
  }).catch(function () { heading('Subjects could not load'); el('p', 'Serve the site over HTTP as described in README.md, then refresh. If already served, validate the quiz catalog.', main); });
}());
