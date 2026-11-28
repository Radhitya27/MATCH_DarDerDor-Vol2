import { hasEmailAccounts } from "@/lib/server/email-accounts";
import { redirect } from "next/navigation";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { hasStudentDatabase } from "@/lib/server/student-db";

export default function ContributorSignInPage() {
  if (!hasStudentDatabase()) redirect("/sign-in");
  return <SignInForm emailAccounts={hasEmailAccounts()} accountMode contributor />;
}
