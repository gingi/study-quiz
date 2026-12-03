# Study quiz

A static practice site: choose a subject and exam, answer multiple-choice and
fill-in-the-blank questions, then see your score, correct answers, explanations,
and source titles. Includes an eight-question original biology demo.

## Run locally

Python 3 is sufficient to serve the app. From the repository:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

Visit `http://127.0.0.1:8000` in a current browser. Stop with Ctrl+C. This is just a
local static-file server, not an app backend. Do not open `index.html` directly:
loading quiz JSON uses HTTP. **Serve only `site/`, never the repo root or materials
folder.** The server must not be exposed publicly.

No build, npm install, browser libraries, API credentials, accounts, or network
services are needed by the site. Answers stay in memory in the tab; refreshing or
navigating away clears the attempt. There is no timer, persistence or analytics.

## Checks

Validation needs Python's `jsonschema` (Draft 7 support; version 3.2 or newer).
It is already available in the initial development environment. On another machine,
use your usual Python environment and `python3 -m pip install -r requirements.txt`.

```sh
python3 scripts/validate.py              # published quizzes plus catalog
python3 scripts/validate.py drafts/my-quiz.json
python3 -m unittest discover -s tests -v
jjs tests/scoring.test.js                # installed Java 8 Nashorn engine
# Alternative on machines with Node.js:
node tests/scoring.test.js
```

A validation failure returns exit code 1, prints diagnostics, and changes no files.
Missing/unreadable files, invalid JSON, empty published collections, invalid
questions and stale catalogs fail. The scoring checks cover both question types,
including exact normalized matching, locked answers and self-marking.

At the top of a quiz, choose **Grade at the end** (default) or **Check each answer**.
In the latter mode, **Check now** locks just that response, even if it is empty,
and shows the answer and explanation. Switch modes whenever you like: checked
answers stay locked and other answers remain editable. **Check answers** finishes
the attempt and grades everything not already checked. Only a nonempty, missed
fill-in can be self-marked; the original response is kept.

Keyboard smoke: choose Biology → Cell energy → Photosynthesis essentials. Select
**Check each answer** with the arrow keys. Enter `plant chloroplasts` for question
2, then activate its **Check now** button. Focus should land on “Incorrect”; both
`chloroplasts` and `chloroplast` and the explanation should follow. Tab to **Count
mine as correct** and press Space. Switch to **Grade at the end**: question 2
should still be locked. Leave the other answers empty and select **Check answers**.
Expect 1 out of 8 (1 self-marked) with your original response still visible.

Select **Try again**. In the default mode, enter the same wrong answer and submit:
expect 0 out of 8. Self-mark on the results screen; verify the score becomes 1
out of 8 and focus moves to the updated verdict. With a screen reader, check the
question-specific button names and score announcement. Retry and submit empty
answers: expect 0 out of 8 (0 self-marked).
Also check radio controls with the arrow keys, browser Back, an unknown hash and a
narrow phone viewport. Focus should move to each new page heading, with no
horizontal scrolling. A missing catalog/quiz should show recovery guidance.

## Author a quiz

Use the repo-local `/author-quiz` skill in a new coding-agent session in this repo,
or read `.claude/skills/author-quiz/SKILL.md` as the workflow. Select specific private
inputs in `/home/shpaster/workspace/study-materials` only after owner permission
for real course materials. For a PDF study guide, place the guide **and** any
referenced labs or worksheets in that folder, then name the files to use. For
example: “Use `energy-guide.pdf` and `leaf-disk-lab.pdf` for Biology / Cell energy;
draft eight questions.” The skill extracts PDF text locally and cites each file
used by short title. If a worksheet is missing or a scan is unreadable, supply a
local copy or leave those questions out. No Classroom access or credentials are
needed. To try the original demo instead, select only
`/home/shpaster/workspace/study-materials/original-photosynthesis.md`.

Drafts go in ignored `drafts/`, not the served tree. Review factual accuracy, answer
variants and privacy before moving an approved quiz to
`site/quizzes/<subject>/<exam>/<id>.json` and adding its metadata/path to
`site/quizzes/catalog.json`. Revalidate, review the exact staged diff, then commit
only when authorized. Never copy materials into the repo. Source titles are public,
and validation cannot catch every privacy leak. The authoring skill is instructions,
not a sandbox; generation and review remain separate responsibilities.

## Publish with GitHub Pages (owner only)

Review before pushing: `site/` is the entire public website, including accepted
answers and source titles. Keep private materials out of Git altogether. Pages
publishes only `site/`, but a Git push transfers **all tracked history** on the
branch to the repository. Choose repository visibility accordingly.

1. On GitHub, create an **empty** repository that supports Pages. Do not initialize
   it with a README, license or `.gitignore`; local `main` already has history.
2. In **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
3. From the local repository, add the URL GitHub gave you (replace `OWNER/REPO`):

   ```sh
   git remote add origin https://github.com/OWNER/REPO.git
   git remote -v
   ```

4. Review the draft, approved quiz/catalog changes, and everything under `site/`.
   Run the checks above and commit the reviewed files to local `main`. Inspect
   the commits to be shared. When ready to publish, run `git push -u origin main`.
5. Open **Actions → Publish study quiz**. When deployment succeeds, follow the
   `github-pages` environment link to the site. If Pages settings were unavailable
   until the first push, enable Actions as in step 2 and re-run the failed job.

For subsequent quizzes, repeat the review, validation and commit steps, then
push `main`. The workflow runs on changes to `site/` or the Pages workflow; a
local draft, local commit or push to another branch does not deploy the site.

See [the design](docs/design.md) and [the JSON Schema](schema/quiz.schema.json).
