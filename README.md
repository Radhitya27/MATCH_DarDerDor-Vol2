# MATCH · Campus Opportunities

## Run the student pilot

Use Node.js 22.13 or later. Account mode uses a SQLite file and accepts student
accounts provisioned by the team. The team is responsible for verifying that
the supplied ITB address belongs to the student before provisioning it.

```bash
npm ci
umask 077
mkdir -p tmp
export MATCH_DB_PATH="$PWD/tmp/match.sqlite"
read -rsp 'Student password: ' MATCH_STUDENT_PASSWORD
printf '%s' "$MATCH_STUDENT_PASSWORD" | node --experimental-strip-types scripts/provision-student.mjs student@itb.ac.id
unset MATCH_STUDENT_PASSWORD
npm run dev
```

Open `http://127.0.0.1:3000/sign-in`. Sign in, save a profile, and open Discover.
The three initial opportunities are sourced from ITB and IAF FEB UI. Closed
scholarships remain available for reviewing their requirements. A rule that
cannot be confirmed from a profile requires manual review.

Keep `NEXT_PUBLIC_API_BASE_URL` empty when using SQLite. With an external
auth origin configured, the existing authentication client and student preview
are used. Without either setting, the student preview remains available.

The SQLite pilot persists sessions and profiles. Board, notes, and checklist
progress still use browser storage. Email verification, self-service password
recovery, and contributor publishing belong to subsequent integration work.
Run the pilot on a single instance with a persistent private data directory.
Use HTTPS for a deployed pilot.
