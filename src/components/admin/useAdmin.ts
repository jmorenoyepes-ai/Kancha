"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { postJSON } from "@/lib/request";

export function useAdmin() {
  const router = useRouter();
  const [refreshing, start] = useTransition();
  const [sending, setSending] = useState(false);
  // candado síncrono: dos clics en el mismo frame no alcanzan a ver el estado de React actualizado
  const lock = useRef(false);

  async function act(body: Record<string, unknown>, success?: string) {
    if (lock.current) return { error: "Ya se está guardando." };
    lock.current = true;
    setSending(true);
    try {
      const r = await postJSON("/api/admin", body);
      const d = r.data;
      if (!r.ok) {
        toast.error(d.error ?? "No se pudo guardar.");
        return d;
      }
      if (success) toast.success(success);
      start(() => router.refresh());
      return d;
    } finally {
      lock.current = false;
      setSending(false);
    }
  }
  // "pending" cubre la petición y el refresco de la página: el botón queda bloqueado todo ese tiempo
  return { act, pending: sending || refreshing };
}
