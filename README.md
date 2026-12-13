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
services are needed by the site. In a plain (v1) quiz, answers stay in this tab;
refreshing or navigating away clears the attempt. Neither mode has timers or analytics.

### Play an Ariadne pack

Choose **English → Literature → Romeo and Juliet**. The roadmap shows
which concepts depend on which others. Start with placement (6–8 questions), then
play five at a time. **Sure** is selected on each new question. Choose **Hunch** for
a guess, or **Not sure yet** to flag a gap. All three earn participation XP; only
direct, confident answers build evidence of recall or application. A probable
prerequisite is a prompt to check it, not credit for knowing it.

Choose **save here** to keep one progress record per pack in this browser’s local
storage, or **without saving** on a shared device. No names or typed answers are
stored. The cursor advances once per scored answer; use **Pause at roadmap** to
see partial progress. Reviews use local calendar days. Clearing browser data also
clears saved games. Under **Move progress to another device**, export a text code;
open the same pack in another current browser and import it. Confirm the replacement
and choose **save here** if you want to keep an imported game on a new device.
Codes contain progress and are not encrypted; share them only as intended.

From a deployed HTTPS site, use the phone browser’s **Add to Home Screen** action.
The icon opens the study catalog. A connection is still needed to load the site
and its static pack files; there is no offline service worker or AI at play time.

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
node --test tests/ariadne.test.js         # game rules and save transfer (modern Node)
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

## Prepare Google Classroom access (account owner only)

The local-file authoring workflow above works without Google. The Classroom
fetcher is not available yet. These steps explain what consenting to it would
allow; wait for the local tool and its review before signing in. The website and
GitHub Pages do **not** need Google credentials.

1. In a Google Cloud project you control, enable **Google Classroom API** and
   **Google Drive API**. In **Google Auth Platform**, configure the app name,
   support email and developer contact. For an external app, keep its audience in
   **Testing** and add only the intended school account as a test user. School
   policy may still block third-party apps; being a test user does not override it.
2. In **Data Access**, review the following read-only scopes. Each name below is
   appended to `https://www.googleapis.com/auth/`:

   | Scope | Purpose and limit |
   | --- | --- |
   | `classroom.courses.readonly` | List courses so the owner can select one. |
   | `classroom.courseworkmaterials.readonly` | Find guide and worksheet attachments on Classwork **material** posts. It does not cover assignments. |
   | `drive.readonly` | Read files already shared with the signed-in account. This grant covers **all** accessible Drive files, not just course files; restricting downloads to the selected guide and its references is the local tool’s responsibility. |
   | `classroom.coursework.me.readonly` (only if assignment lookup is approved) | Find attachments on the student's **assignments**. The grant can also read that student's grades, even though finding attachments does not require fetching grades or submissions. |

3. Under **Clients**, create an OAuth client of type **Desktop app**. Keep the
   downloaded client configuration in a private location outside the repository,
   `site/`, and the materials folder. Do not send it to an agent, commit it, put
   it in an Actions secret, or enter a Google password in a terminal.
4. The **first live check is sign-in**, not a download. The owner will sign in in
   their own browser, verify the Google account and listed scopes, and return to
   the loopback redirect on the same machine. If Google reports an admin block,
   stop there and use owner-selected local copies or consult the school admin.
   Do not try another account to get around a school restriction.

Only the refresh token may be persisted by the tool, under `~/.config/study-quiz/`
with mode `0600`; access tokens stay in memory. An external app in Testing with
these scopes normally has a seven-day refresh-token lifetime, so a later run may
require sign-in again. To disconnect, revoke the app in the Google account’s
third-party access settings and remove its local token. The intended download
folder is `/home/shpaster/workspace/study-materials/<course>/<exam>/`, never the
website or a Git checkout. Never put tokens, client JSON, or course files in a
quiz draft or a support report.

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
