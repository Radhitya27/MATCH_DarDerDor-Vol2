# MATCH · Campus Opportunities

MATCH helps ITB undergraduates find scholarships and competitions, understand
eligibility, and prepare before the deadline. Its hosted stack is Next.js/PWA,
Supabase PostgreSQL and Auth, Vercel Cron, and Resend.

## Run locally

Use Node.js 22.13 or later. Run `npm ci` and `npm run dev`, then open
`http://localhost:3000/sign-in`. **Explore student preview** uses fictional
browser-local data. `/demo` shows a fictional profile and historical sources
from the proposal. GEM uses the ITB Undergraduate Scholarship announcement,
which fits the undergraduate scope. The SM ITB archive card links to ITB
Admissions and the 2025 report cited by the proposal for follow-up verification.

To test hosted features locally, use the Supabase configuration below. An
optional local-only account mode still accepts a private SQLite file through
`MATCH_DB_PATH`. SQLite credentials do not automatically transfer to Supabase.

## Deploy to Vercel and Supabase

1. Create or select a Supabase project. Apply
   `supabase/migrations/20261128000100_match.sql` in the SQL editor or with
   `supabase db push`. The migration enables row-level security and removes
   direct browser access; Next.js authorizes the server-side operations.
2. Import this GitHub repository into Vercel as a Next.js project. Set these
   **server-only** variables for Production:
   - `POSTGRES_URL` — supplied by the Vercel Supabase integration. For a manual
     connection or override, set `MATCH_DATABASE_URL` to the Supabase
     transaction-pooler URI (port 6543, with SSL enabled).
   - `SUPABASE_URL` — the project's HTTPS API origin.
   - `SUPABASE_SERVICE_ROLE_KEY` — the project's server service-role credential
     for approved provisioning and password recovery.
   - `CRON_SECRET` — a random secret for the Vercel Cron request.
   - For email verification, resets, and reminders, configure either a Resend
     key and verified sender (`MATCH_RESEND_API_KEY`, `MATCH_MAIL_FROM`) or
     Gmail SMTP (`MATCH_GMAIL_ADDRESS`, `MATCH_GMAIL_APP_PASSWORD`). MATCH uses
     Resend when both Resend variables are set.
   - Optional `MATCH_APP_ORIGIN` — the canonical production HTTPS origin;
     otherwise Vercel supplies the production domain.
3. Deploy from Vercel. Verify `/sign-in`, `/demo`, `/api/health`, account registration from
   an inbox the team controls, and the cron run. The configured job runs
   daily at 08:00 Asia/Jakarta. It sends H-7/H-3/H-1 emails for saved
   applications that are still incomplete. The calendar and home show
   notices to the signed-in user.

The browser does not receive database credentials or the service-role key.
Registration sends a one-time link before the user sets a password.
Supabase Auth stores and checks hosted passwords. MATCH issues its own
HttpOnly session after a successful check to enforce student and contributor
roles in the application.

## Use Gmail without a custom domain

Use a dedicated Gmail account for MATCH. Turn on Google 2-Step Verification,
then create an App Password at <https://myaccount.google.com/apppasswords>.
In the Vercel Production environment, set `MATCH_GMAIL_ADDRESS` to the
sending Gmail address and `MATCH_GMAIL_APP_PASSWORD` to the Google App
Password as a sensitive variable. Redeploy and verify registration from
an ITB inbox the team controls. Gmail SMTP uses port 465 with TLS and is
intended for a small pilot subject to Google's sending limits.

## Provision contributor and admin accounts

Set the database and Supabase variables using the team's secret manager.
From a trusted terminal in this repository:

```bash
read -rsp 'Account password: ' MATCH_ACCOUNT_PASSWORD
printf '%s' "$MATCH_ACCOUNT_PASSWORD" | node --experimental-strip-types scripts/provision-student.mjs operator@example.com admin
unset MATCH_ACCOUNT_PASSWORD
```

The operator signs in and approves an affiliation request in **Contributor
access**. Run the same command with the approved email and the
`contributor` role. Contributors can save drafts, upload announcement
posters, verify links and requirements, publish, and edit. A pending
revision preserves the last published version.

The board flags overlapping deadlines and uses shared document readiness.
MATCH stores readiness flags instead of student document files. Team
search shares contact details only after both students accept a connection.
AI extraction is optional in the proposal. Contributor entry and verification
in this version use structured manual input.
