"use server";

import { applyEmailAccountLink, emailAccountLink } from "./email-accounts";

export async function requestAccountEmail(email: string, purpose: "register" | "reset"): Promise<boolean> {
  if (purpose !== "register" && purpose !== "reset") return false;
  try {
    await emailAccountLink(email, purpose);
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

export async function completeAccountEmail(token: string, password: string, purpose: "register" | "reset"): Promise<boolean> {
  return (purpose === "register" || purpose === "reset") && await applyEmailAccountLink(token, password, purpose);
}
