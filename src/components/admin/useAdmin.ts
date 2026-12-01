"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

export function useAdmin() {
  const router = useRouter();
  const [pending, start] = useTransition();
  async function act(body: Record<string, unknown>, success?: string) {
    const r = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) {
      toast.error(d.error ?? "No se pudo guardar.");
      return d;
    }
    if (success) toast.success(success);
    start(() => router.refresh());
    return d;
  }
  return { act, pending };
}
