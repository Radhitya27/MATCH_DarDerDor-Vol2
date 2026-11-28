import { sendDueReminders } from "../src/lib/server/reminders.ts";

const result = await sendDueReminders();
if (!result.configured) console.error("Configure the database, public origin, and Resend credentials.");
else console.log(`MATCH reminders sent: ${result.delivered}; failed: ${result.failed}`);
if (!result.configured || result.failed) process.exitCode = 1;
