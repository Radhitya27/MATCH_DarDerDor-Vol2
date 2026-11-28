"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactElement } from "react";
import styles from "./auth.module.css";

export function AuthHeaderLink({ accountMode }: Readonly<{ accountMode: boolean }>): ReactElement | null {
  const pathname: string = usePathname();
  const isSignIn: boolean = pathname === "/sign-in";
  if (accountMode && isSignIn) return null;
  return <Link href={isSignIn ? "/sign-up" : "/sign-in"} className={styles.headerLink}>{isSignIn ? "Create an account" : "Sign in"}</Link>;
}
