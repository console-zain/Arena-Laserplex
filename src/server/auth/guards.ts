import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function getDemoCustomer() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.status === "ACTIVE" &&
    session.user.role === "CUSTOMER" &&
    session.user.isAnonymous
    ? session.user
    : null;
}

export async function requireCustomer() {
  const user = await getDemoCustomer();
  if (!user) redirect("/my-account");
  return { user };
}

export async function requireAdmin() {
  const user = await db.user.findUniqueOrThrow({
    where: { email: "admin@arena-demo.invalid", role: "ADMIN", status: "ACTIVE" },
  });
  return { user };
}
