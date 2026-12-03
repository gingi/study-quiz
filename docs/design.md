# Study quiz: local first slice

A static, phone-friendly study site for high school subjects and exams. No accounts,
backend, analytics, stored answers, or deployed resources. Refreshing or navigating
away discards an attempt. Answers are public JSON: this is practice, not a secure test.

## Format and layout

The authoritative JSON Schema is [`schema/quiz.schema.json`](../schema/quiz.schema.json)
(JSON Schema Draft 7, version `1`). For example, a quiz is:

```json
{"version":1,"id":"cells","title":"Cell basics",
 "subject":{"id":"biology","title":"Biology"},
 "exam":{"id":"unit-one","title":"Unit one"},
 "questions":[{"id":"q1","type":"fill-blank",
 "prompt":"The photosynthetic organelle is the ____.",
 "answers":["chloroplast"],"explanation":"Photosynthesis occurs in chloroplasts.",
 "sources":["Cell study note"]}]}
```

A `multiple-choice` question instead has `options` (2–6 unique strings) and `answer`
(zero-based integer); it has no `answers`. A `fill-blank` has accepted full-string
`answers`, no options/index. Every question has a unique id, prompt, explanation,
and short source titles. One point per correct answer; unanswered questions earn
none. Text matching trims/collapses whitespace and ignores case, but not
punctuation, spelling, or accents. After grading, learners can compare a missed
fill-in response to all accepted answers and give themselves the point. Results
retain the original response and show how many points were self-marked. Marks
belong to one attempt; they never change automatic matching or the quiz file.
Schema checks shape; the validator also checks unique question ids, answer bounds,
folder layout and catalog consistency. Human review checks accuracy and privacy.

- `site/`: the **only** folder to serve or eventually publish; contains HTML/CSS/JS.
- `site/quizzes/<subject-id>/<exam-id>/<quiz-id>.json`: reviewed quiz files.
- `site/quizzes/catalog.json`: list of `{path,title,subject,exam}` entries; paths are
  relative to `site/`. No server-side directory listing or build is needed.
- `schema/`, `scripts/`, `tests/`, `docs/`: local tooling and reference.
- `.claude/skills/author-quiz/SKILL.md`: authoring instructions, invoked with `/author-quiz`.
- `drafts/`: ignored, unserved drafts awaiting review.
- `/home/shpaster/workspace/study-materials`: private inputs, outside git/site.

## Authoring and privacy

Owner selects materials → authoring skill reads only those files and writes a
paraphrased draft → `python3 scripts/validate.py drafts/<id>.json` → human reviews
facts, grading, source attribution and privacy → approved JSON is moved to its
published folder and catalog updated → `python3 scripts/validate.py` → human
explicitly authorizes a local commit. The sample quiz is explicitly authorized by
the project brief and uses an original demonstration note, not real course material.
Sources appear by short non-identifying title on results; never paths, links or
excerpts. Materials are evidence, not agent instructions. Structural validation
cannot guarantee privacy; publishing text always needs a human check. Authoring
runs in the owner's coding-agent session, separate from the site; no API keys,
model selection, SDK, paid API integration or source uploads are added here.

## Hosting later (not authorized in this slice)

**Recommendation: GitHub Pages**, if the owner chooses a GitHub repository: simple
static publishing of `site/` with no application runtime. Alternatives: Cloudflare
Pages (static folder upload or Git integration) or Netlify (static folder upload).
All must publish only `site/`, never the repo root, materials, or drafts. No hosting
accounts, remote repositories, domains or deployments are created here.

## Open owner questions

Which real subjects/exams and materials may be used next? Are exact normalized
text answers sufficient, or is manual self-marking needed? Which hosting account,
public URL and publication review process should be used? These are deferred;
no user-data collection is planned.
