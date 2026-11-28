"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { studentDemoCookie } from "./demo-mode";

export async function openStudentDemo(): Promise<void> {
  (await cookies()).set(studentDemoCookie, "1", {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8,
    secure: process.env.NODE_ENV === "production" && process.env.MATCH_INSECURE_LOCAL_COOKIE !== "1",
  });
  redirect("/home");
}

export async function exitStudentDemo(): Promise<void> {
  (await cookies()).delete(studentDemoCookie);
  redirect("/sign-in");
}
