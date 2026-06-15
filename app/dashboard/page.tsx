import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isValidSession, COOKIE_NAME } from "@/lib/auth";
import NumbersManager from "./NumbersManager";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const ok = isValidSession(cookies().get(COOKIE_NAME)?.value);
  if (!ok) redirect("/login");
  return <NumbersManager />;
}
