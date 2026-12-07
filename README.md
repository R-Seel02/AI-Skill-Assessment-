# AI Tools for Student Skill Assessment

Quinnipiac University capstone project. The system uses AI to assess student coursework and give two kinds of output:

- **For students:** personalized feedback on the specific skills each student is struggling with and needs to work on.
- **For instructors:** a class-wide report showing which areas the class as a whole is struggling with, so they can spend more time on them in class.

Student work is de-identified before it is labeled or used for model training. Raw or identifiable student data is never stored in this repo (see [`AGENTS.md`](AGENTS.md)).

**Live site (GitHub Pages):** https://r-seel02.github.io/AI-Skill-Assessment-/ — published automatically from `main`.

**Project board:** [Trello](https://trello.com/b/nCPTcGuw/ai-tools-for-student-skill-assessment) ·
**Design docs:** team Google Drive (master design document, problem statement, literature review)

## Repo layout

```
src/        React + TypeScript frontend (Vite), deployed to GitHub Pages
tests/      Frontend tests (Vitest + Testing Library)
ml/         Python ML pipeline: de-identification, labeling, training, evaluation
  src/skill_assessment/
    eval/     Benchmarks for the model (FERMAT baseline)
  serving/    PowerShell scripts to install, download and serve the LLM on the L4 VM (Windows)
  tests/
docs/       Technical docs that live with the code
data/       Local-only datasets. Git-ignored except its README; never commit student data
.github/    PR template, issue templates, CI and Pages deploy workflows
```

The layout is a starting skeleton; it will follow the architecture in the master design document as that is finalised.

To run the model on the L4 VM and measure the untuned baseline, follow [`docs/l4-serving.md`](docs/l4-serving.md).

## Setup

Prerequisites: Node.js 22+ (24 LTS recommended) and Python 3.11+.

```bash
git clone https://github.com/R-Seel02/AI-Skill-Assessment-.git
cd AI-Skill-Assessment-
cp .env.example .env          # fill in local values; never commit .env

# Frontend
npm ci

# ML pipeline (use a virtual environment)
cd ml
python -m venv .venv
source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -e ".[dev]" -r requirements.txt
cd ..
```

## Run

```bash
npm run dev        # Vite dev server on http://localhost:5173
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

## Frontend

The frontend is **Evergrow** (formerly MathDx): all 11 screens from the mockup, for students and instructors. It runs entirely on synthetic demo data until the back end is ready.

### Try it

Run `npm run dev`, open the app, and choose **Continue as a student** or **Continue as an instructor** on the sign-in page. Every screen is reached through the app's own navigation. For presentations, open the app with `?demo=1` in the URL (for example `http://localhost:5173/?demo=1`) to show a dark switcher at the bottom of the page that jumps between the 11 screens and signs in with the right role for each one; without the flag it stays hidden. On the upload page, the sample links show the three paths a photo can take: a normal diagnosis, a low-confidence one held for instructor review, and a photo from another course that stops the pipeline.

### Code map

```
src/api/types.ts        Every data shape the screens use (mirrors the REST/JSON contract)
src/api/client.ts       EvergrowApi interface: one method per back-end endpoint, documented
src/api/mock/           In-memory mock of that API, with synthetic fixtures
src/api/index.ts        Picks which implementation the app uses
src/router.ts           Hash routes (see below)
src/session.ts          Signed-in user and instructor workspace contexts
src/providers.tsx       Providers for those contexts
src/screens/            One file per screen
src/components/         Shells, the demo switcher (?demo=1 only) and shared UI (ui.tsx)
src/lib/                Mastery rules (mastery.ts) and data-loading hooks (useApi.ts)
```

Screens never import fixtures. They load everything through `api`, so they do not change when the mock is replaced.

### Routes

Hash routes keep deep links and refreshes working on GitHub Pages without a `404.html` fallback.

| Route | Screen |
| --- | --- |
| `#/sign-in` | Sign in |
| `#/student/dashboard`, `#/student/progress` | Student Dashboard (progress scrolls to My Progress) |
| `#/student/assignments/:assignmentId/problems/:problemId/submit` | Work Upload |
| `#/student/submissions/:submissionId` | Analyzing Document |
| `#/student/reports/:reportId` | Feedback Report |
| `#/instructor/courses` | My Courses |
| `#/instructor/courses/:courseId/setup` | Course Setup |
| `#/instructor/courses/:courseId/dashboard` | Faculty Dashboard |
| `#/instructor/courses/:courseId/review` | Review Queue |
| `#/instructor/courses/:courseId/students` | Student Progress |
| `#/instructor/courses/:courseId/reports` | Reports |
| `#/instructor/courses/:courseId/settings` | Mastery Settings |

Signed-out visitors go to sign in. A user who opens the other role's page is sent to their own home.

### Plugging in the back end

1. Write `src/api/http.ts` exporting an object that implements `EvergrowApi` with `fetch` calls. Each method in `src/api/client.ts` names its endpoint and payload. Set `isMock: false`.
2. In `src/api/index.ts`, change `export const api: EvergrowApi = mockApi` to use it.
3. Add any variable it reads (for example `VITE_API_BASE_URL`) to `.env.example`.

With `isMock: false`, the demo switcher, demo role buttons and sample photos disappear, and sign-in shows a single university sign-in link. Long-running work (the submission pipeline and the course scan) is polled, so the back end only needs status endpoints, not websockets. The mock's tests in `tests/mockApi.test.ts` describe the behaviour the screens expect.

### Privacy rules the UI follows

- Instructors see students as anonymous tokens. A name appears only after a confirmation dialog, and each reveal is logged (REQ-66–68).
- The feedback report never shows the reference solution or the final answer, and it is labelled as AI-generated (REQ-53/54).
- All names and records in `src/api/mock/fixtures.ts` are made up.

## Test and lint

These are the same checks CI runs on every pull request.

```bash
npm run lint && npm run typecheck && npm test

cd ml
ruff check . && ruff format --check .
pytest -q
```

## Contributing

1. Pick up a card on the Trello board and move it to **In Progress**.
2. Branch from `main`: one branch and one PR per card.
3. Open a PR using the template: link the card and copy its acceptance criteria.
4. CI must pass and one teammate must approve before merging. `main` is protected.

## GitHub Pages

`.github/workflows/deploy.yml` runs CI, builds the app, and publishes `dist/` to GitHub Pages on every push to `main`. One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The Vite `base` is `./` (relative), so the build works under any repo name. The app uses hash routes, so deep links work without a `404.html` fallback.

## Team

Ryan Seely · Tripp Menhall · Isaias Barreto

Advisor: Prof. Kruti Shah · Client: Dr. J

## License

[MIT](LICENSE)
