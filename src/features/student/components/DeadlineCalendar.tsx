"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useStudentPreview } from "../StudentPreviewProvider";
import { getTodayDate, shiftDate } from "../student.data";
import { formatDate, isOpenOpportunity } from "../student.logic";
import styles from "../student.module.css";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function DeadlineCalendar() {
  const { state, opportunities, evaluate } = useStudentPreview();
  const today = getTodayDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = new Date(`${month}-01T00:00:00Z`);
  const start = shiftDate(`${month}-01`, -((first.getUTCDay() + 6) % 7));
  const title = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const saved = opportunities.filter((item) => state.savedIds.includes(item.id)).toSorted((a, b) => a.deadline.localeCompare(b.deadline));
  const offsets = [state.reminders.sevenDays ? 7 : 0, state.reminders.threeDays ? 3 : 0, state.reminders.oneDay ? 1 : 0].filter(Boolean);
  const reminders = saved.filter((item) => isOpenOpportunity(item, today) && !evaluate(item).ready).flatMap((item) =>
    offsets.map((days) => ({ item, days, when: shiftDate(item.deadline, -days) })).filter(({ when }) => when >= today))
    .toSorted((a, b) => a.when.localeCompare(b.when));

  function move(offset: number) {
    const date = new Date(first);
    date.setUTCMonth(date.getUTCMonth() + offset);
    setMonth(date.toISOString().slice(0, 7));
  }

  return <>
    <div className={styles.pageHeading}><h1>Deadline calendar</h1></div>
    <div className={styles.calendarLayout}>
      <section className={styles.surface} aria-label="Monthly calendar">
        <div className={styles.sectionHeading}><h2>{title}</h2><div className={styles.formActions}>
          <Button type="button" variant="secondary" aria-label="Previous month" onClick={() => move(-1)}>‹</Button>
          <Button type="button" variant="secondary" onClick={() => setMonth(today.slice(0, 7))}>Today</Button>
          <Button type="button" variant="secondary" aria-label="Next month" onClick={() => move(1)}>›</Button>
        </div></div>
        <div className={styles.monthGrid}>
          {weekdays.map((day) => <strong key={day}>{day}</strong>)}
          {Array.from({ length: 42 }, (_, index) => {
            const day = shiftDate(start, index);
            return <div className={styles.calendarDay} key={day} aria-current={day === today ? "date" : undefined}>
              <time dateTime={day} aria-label={formatDate(day)}>{day.startsWith(month) ? Number(day.slice(8)) : ""}</time>
              {saved.filter((item) => item.deadline === day).map((item) => <Link key={item.id} href={`/opportunities/${item.id}`}>{item.title}</Link>)}
            </div>;
          })}
        </div>
      </section>
      <aside className={styles.surface}>
        <h2>Deadline overview</h2>
        {saved.length === 0 ? <p>Save an opportunity to track its deadline.</p> : <ul>{saved.map((item) => <li key={item.id}><Link href={`/opportunities/${item.id}`}>{item.title}</Link> · {formatDate(item.deadline)}</li>)}</ul>}
        <h2>Reminders</h2>
        {reminders.length === 0 ? <p>No upcoming reminders.</p> : <ul>{reminders.map(({ item, days, when }) => <li key={`${item.id}-${days}`}><strong>{when === today ? "Today" : formatDate(when)}</strong> · H-{days} · {item.title}</li>)}</ul>}
        <ButtonLink href="/settings#reminders-heading" variant="secondary">Reminder settings</ButtonLink>
      </aside>
    </div>
  </>;
}
