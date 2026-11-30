import { Suspense } from "react";
import { redirect } from "next/navigation";
import AuthForm from "@/components/account/AuthForm";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Crear cuenta" };

export default async function Page() {
  if (await getSession()) redirect("/cuenta");
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
