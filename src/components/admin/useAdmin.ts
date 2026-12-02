"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { postJSON } from "@/lib/request";

export function useAdmin() {
  const router = useRouter();
  const [pending, start] = useTransition();
  async function act(body: Record<string, unknown>, success?: string) {
    const r = await postJSON("/api/admin", body);
    const d = r.data;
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
