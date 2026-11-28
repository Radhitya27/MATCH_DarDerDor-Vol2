import type { Metadata } from "next";
import type { ReactElement } from "react";
import { DeadlineCalendar } from "@/features/student/components/DeadlineCalendar";

export const metadata: Metadata = { title: "Deadlines" };

export default function DeadlinesPage(): ReactElement { return <DeadlineCalendar />; }
