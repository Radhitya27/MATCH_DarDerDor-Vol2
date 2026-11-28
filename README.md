# MATCH · Campus Opportunities

MATCH helps ITB undergraduates find scholarships and competitions, understand
eligibility, and prepare before the deadline. The app includes a SQLite-backed
student and contributor workspace and a browser-only demo.

## Run locally

Use Node.js 22.13 or later. To explore the demo, run `npm ci` and `npm run dev`.
Open `http://127.0.0.1:3000/sign-in` and select **Explore student preview**.

To run with real accounts, start from the repository root:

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

Use the email and password you entered above at `/sign-in`. The team should
verify ownership before manually provisioning an account. Leave
`NEXT_PUBLIC_API_BASE_URL` unset to use the SQLite backend.

## Contributor workflow

1. Provision the first operator with the same command, passing the operator's
   email and `admin` after the script name.
2. Submit a request from **Request contributor access**. The operator reviews
   the affiliation in **Contributor access** and approves or rejects it.
3. After approval, provision the approved email with the `contributor` role
   and give the contributor their credentials through a private channel.
4. Sign in via **Contributor sign in**. Save a draft, submit it for verification,
   check the official source and document list, then publish. A draft or
   pending revision leaves the last published version available to students.

## Email and deployment

Set `MATCH_APP_ORIGIN` to the deployed HTTPS origin, `MATCH_RESEND_API_KEY`
to a Resend API key, and `MATCH_MAIL_FROM` to a verified sender. With those
variables set, students can request an account link and set their password
after verifying their ITB address. Password reset uses a single-use link and
revokes existing sessions.

Use one Node deployment with a persistent private volume for `MATCH_DB_PATH`.
Run the reminder worker with the same environment and database:

```bash
node --experimental-strip-types scripts/send-reminders.mjs
```

Schedule the command at least daily in `Asia/Jakarta` and retry failures on
the same day. Each configured H-7/H-3/H-1 notification is sent on its due date
and recorded to avoid duplicates. The deadline calendar shows upcoming
reminders even without an email provider. Use HTTPS for a deployed instance.

## Scope

Board, reusable checklist status, notes, reminder preferences, and team
connections are stored per account. MATCH stores preparation status without
saving document files. Students opt in before their name and program are
shown to peers, and email is shared only after acceptance. The PWA can be
installed where the browser supports it and shows an offline reconnect page.

Contributor entry and verification are manual. AI extraction is optional
in the proposal and is outside this MVP.

### Deploy on Render

Use the repository's `render.yaml` to create a Blueprint in Render.
The Blueprint uses a paid Starter web service and a 1 GB persistent disk.
Keep the service at one instance because both the site and worker use that
disk. The service listens on Render's `PORT` and checks `/sign-in` for health.

After deployment, use the Render service shell to provision the first
student or administrator using the local provisioning command above.
Keep the service's existing `MATCH_DB_PATH`. To enable self-service
registration, password reset, and emailed reminders, add
`MATCH_RESEND_API_KEY` and `MATCH_MAIL_FROM` as service secrets. Render supplies
`RENDER_EXTERNAL_URL` as the default origin for email links. Set
`MATCH_APP_ORIGIN` if you use a different public URL. The Blueprint's start
command runs the reminder worker every 15 minutes on the web instance,
so it does not need a separate Render cron service.
