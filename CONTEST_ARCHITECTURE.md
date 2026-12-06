# Contest & Leaderboard Architecture Documentation

## 1. Overview

The Contest module adds **LeetCode-style timed coding contests** to ProjectX Judge. Multiple authenticated users can register for and participate in live contests simultaneously, admins can create and configure contests from the existing PostgreSQL problem bank, and a real-time leaderboard ranks participants by **total score**, **wrong-submission deductions/penalties**, and **time taken**.

### Integration with Existing Services
| Service | Responsibility |
|---|---|
| **`judge-frontend`** (React + Vite + React Router) | Contest listing, registration, live contest timer, contest IDE, leaderboard UI, and admin contest builder |
| **`judge-backend`** (Express + PostgreSQL + JWT) | Auth/role validation, contest CRUD, participant registration, contest submission recording, and leaderboard ranking queries |
| **`judge-server`** (Compiler API) | Stateless code compilation & execution (`POST /execute`) for each testcase |
| **PostgreSQL** | Persistent storage for `contests`, `contest_problems`, `contest_participants`, and `contest_submissions` |

---

## 2. High-Level Architecture

```mermaid
flowchart LR
  User["Users (/contests, /contests/:id)"] -->|JWT + Contest API| Backend["judge-backend (:5000)"]
  Admin["Admin (/admin)"] -->|JWT role=admin| Backend
  User -->|POST /execute| Compiler["judge-server (:3000)"]
  Backend <-->|SQL Queries| DB[("PostgreSQL")]
```

### Participation Flow
1. **Admin creates a contest** (`POST /api/contests`) with a title, start time, duration, wrong-submission penalty settings, and a curated list of problems from the `problems` table (each assigned a point value, e.g., `3`, `4`, `5`, `6`).
2. **Users view contests** at `/contests` (grouped into **Live**, **Upcoming**, and **Past**) and click **Register** (`POST /api/contests/:id/register`).
3. **During the live window** (`start_time <= NOW() <= end_time`), registered users open `/contests/:id`, pick a problem, and write code in the contest IDE (`/contests/:id/problems/:problemId`).
4. **On Submit**:
   - `judge-frontend` runs the code against all testcases of that problem via `judge-server` (`POST /execute`).
   - Once the overall verdict is computed, `judge-frontend` sends the submission to `judge-backend` (`POST /api/contests/:id/submit`).
   - `judge-backend` validates that the contest is still live, stores the submission in `contest_submissions`, and updates the participant's score, wrong-attempt count, and finish time.
5. **Leaderboard** (`GET /api/contests/:id/leaderboard`) ranks all participants dynamically (polled every 10–15 seconds during live contests).

---

## 3. PostgreSQL Database Schema

These tables extend the existing `users` (`id`, `username`, `role`) and `problems` (`id`, `title`, `difficulty`, ...) tables in [`judge-backend/db.js`](file:///c:/Users/AKS/Desktop/WebDev/projectX-clone/judge-backend/db.js).

```sql
-- 1. Contests metadata
CREATE TABLE IF NOT EXISTS contests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  wrong_penalty_minutes INTEGER NOT NULL DEFAULT 5,
  wrong_point_deduction NUMERIC(6,2) NOT NULL DEFAULT 0.5,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Problems included in a contest (ordered Q1..Qn with point weights)
CREATE TABLE IF NOT EXISTS contest_problems (
  contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  problem_id TEXT NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 4,
  PRIMARY KEY (contest_id, problem_id)
);

-- 3. Registered participants per contest
CREATE TABLE IF NOT EXISTS contest_participants (
  contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (contest_id, user_id)
);

-- 4. Submissions made inside a contest
CREATE TABLE IF NOT EXISTS contest_submissions (
  id BIGSERIAL PRIMARY KEY,
  contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  problem_id TEXT NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  verdict TEXT NOT NULL, -- 'ACCEPTED' | 'WRONG_ANSWER' | 'COMPILE_ERROR' | 'RUNTIME_ERROR' | 'TIME_LIMIT_EXCEEDED'
  execution_time INTEGER DEFAULT 0,
  tests_passed INTEGER DEFAULT 0,
  total_tests INTEGER DEFAULT 0,
  code TEXT NOT NULL,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contest_subs_lookup
  ON contest_submissions (contest_id, user_id, problem_id, submitted_at);
```

---

## 4. LeetCode-Style Scoring & Leaderboard Ranking Rules

### Per-Problem Evaluation (for each `(contest_id, user_id, problem_id)`)
1. Look at all submissions ordered chronologically by `submitted_at ASC`.
2. Find the **first** submission where `verdict = 'ACCEPTED'`:
   - If **no `ACCEPTED` submission exists**, the problem contributes `0` points and `0` penalty time (unsolved problems do not add wrong-attempt penalties to finish time, matching LeetCode).
   - If an **`ACCEPTED` submission exists** at `accepted_at`:
     - `wrong_attempts` = count of non-`ACCEPTED` submissions for this problem with `submitted_at < accepted_at`.
     - **Points earned** (with point deduction for wrong submissions, floored at 30% of base points so solving always rewards progress):
       $$\text{problem\_score} = \max\left(0.3 \times \text{base\_points},\; \text{base\_points} - \text{wrong\_attempts} \times \text{wrong\_point\_deduction}\right)$$
     - **Solve time (seconds)**:
       $$\text{solve\_seconds} = \text{EXTRACT(EPOCH FROM } (\text{accepted\_at} - \text{contest.start\_time}))$$
     - Any submissions **after** `accepted_at` are recorded in history but ignored for score and penalty calculation.

### Participant Totals
For each participant in the contest:
- **`total_score`**: Sum of `problem_score` across all solved problems in the contest.
- **`problems_solved`**: Count of distinct contest problems with at least one `ACCEPTED` submission.
- **`total_wrong_attempts`**: Sum of `wrong_attempts` across all solved problems.
- **`finish_time_seconds`**:
  $$\text{finish\_time\_seconds} = \max(\text{solve\_seconds}) + (\text{total\_wrong\_attempts} \times \text{wrong\_penalty\_minutes} \times 60)$$
  *(The time of the latest accepted problem plus 5 minutes per wrong attempt on solved problems.)*

### Leaderboard Sorting Order (Rank `1, 2, 3, ...`)
1. **`total_score DESC`** — Higher total score ranks higher.
2. **`finish_time_seconds ASC`** — Faster effective finish time (taking time taken + wrong-submission penalty into account) breaks ties.
3. **`last_accepted_at ASC`** — Earlier final accepted submission breaks remaining ties.
4. **`username ASC`** — Deterministic fallback for identical timestamps.

---

## 5. Backend API Specification (`judge-backend`)

All endpoints use the existing `authMiddleware` (JWT in `Authorization` header or `pxj_token` cookie) and `adminMiddleware` (`req.user.role === 'admin'`) from [`judge-backend/server.js`](file:///c:/Users/AKS/Desktop/WebDev/projectX-clone/judge-backend/server.js).

### Admin Contest Management (`authMiddleware` + `adminMiddleware`)
| Method & Path | Purpose | Request Body |
|---|---|---|
| `POST /api/contests` | Create a contest | `{ title, description, startTime, endTime, wrongPenaltyMinutes, wrongPointDeduction, problems: [{ problemId, points }] }` |
| `PUT /api/contests/:id` | Update contest timing, penalties, or problem list | Same as above |
| `DELETE /api/contests/:id` | Delete a contest and its records | — |

### User Contest Participation (`authMiddleware`)
| Method & Path | Purpose | Behavior |
|---|---|---|
| `GET /api/contests` | List all contests | Returns each contest with derived `status` (`UPCOMING` \| `LIVE` \| `ENDED`), `participantCount`, `problemCount`, and `isRegistered` for `req.user.id` |
| `GET /api/contests/:id` | Contest details | Returns contest metadata, ordered `problems` (with `points`, `solved`, `wrongAttempts`, `earnedPoints` for `req.user.id`), and server `now` timestamp for accurate countdowns |
| `POST /api/contests/:id/register` | Register current user | Inserts `(contest_id, req.user.id)` into `contest_participants` (`ON CONFLICT DO NOTHING`) |
| `POST /api/contests/:id/submit` | Record a contest submission | Verifies user is registered and `start_time <= NOW() <= end_time`; inserts into `contest_submissions` and returns updated problem status |
| `GET /api/contests/:id/leaderboard` | Get ranked leaderboard | Computes and returns sorted rows: `rank`, `userId`, `username`, `totalScore`, `problemsSolved`, `finishTimeSeconds`, `totalWrongAttempts`, and per-problem cell status (`Q1..Qn`: solved time, wrong attempts, points) |

---

## 6. Frontend Routes & Component Structure (`judge-frontend`)

### New React Router Subroutes (in [`src/App.jsx`](file:///c:/Users/AKS/Desktop/WebDev/projectX-clone/judge-frontend/src/App.jsx))
| Route | Component | Purpose |
|---|---|---|
| `/contests` | `ContestsPage.jsx` | Lists **Live**, **Upcoming**, and **Past** contests with countdowns, participant count, and **Register** / **Enter Contest** actions |
| `/contests/:contestId` | `ContestDetailPage.jsx` | Contest hub with live header timer, two tabs: **Problems** (`Q1`–`Qn` with point values, solved status, wrong attempts) and **Leaderboard** (LeetCode-style grid showing Rank, User, Score, Finish Time, and `Q1..Qn` status cells) |
| `/contests/:contestId/problems/:problemId` | Contest-aware IDE (`ideView`) | Opens the coding IDE locked to that contest problem; clicking **Submit** evaluates testcases and posts to `POST /api/contests/:id/submit` |
| `/admin` | [`AdminDashboard.jsx`](file:///c:/Users/AKS/Desktop/WebDev/projectX-clone/judge-frontend/src/components/AdminDashboard.jsx) | Add a **Contests** tab alongside **Questions** so admins can create/edit/delete contests, pick problems, set point weights, and configure wrong-submission deductions |

### Leaderboard UI Layout (LeetCode Contest Style)
| Rank | Participant | Score | Finish Time | Q1 (3 pts) | Q2 (4 pts) | Q3 (5 pts) | Q4 (6 pts) |
|---|---|---|---|---|---|---|---|
| 1 | `alex` | `18.0` | `00:42:15` | `00:04:10` | `00:12:40` | `00:25:00` *(1 WA)* | `00:37:15` |
| 2 | `user` | `11.5` | `00:39:00` | `00:06:20` | `00:18:10` *(1 WA)* | `00:34:00` | `—` |

- Each `Q` cell displays the solve timestamp (relative to `start_time`), a red badge if wrong attempts occurred (e.g., `1 WA`), or `—` if unsolved.
- Highlight the currently logged-in user's row at the top or with a distinct border so they can track their live rank immediately.

---

## 7. Security & Edge-Case Rules
- **Server-side time enforcement**: Never trust the client clock for `submitted_at` or contest window checks—always use PostgreSQL `NOW()` on `POST /api/contests/:id/submit` and return `403 Contest is not active` outside `[start_time, end_time]`.
- **Virtual / Practice after contest ends**: Once `NOW() > end_time`, block ranked submissions (`POST /api/contests/:id/submit`) so the final leaderboard freezes permanently, while still allowing users to open problems in normal `/problems/:problemId` practice mode.
- **Registration gate**: Require registration in `contest_participants` before accepting a submission to `/api/contests/:id/submit`.
- **Idempotent scoring**: Submissions after a user's first `ACCEPTED` on a problem are stored for history but do not alter their score, `accepted_at`, or `wrong_attempts`.
