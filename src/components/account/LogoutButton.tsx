"use client";
import { useRouter } from "next/navigation";
import { postJSON } from "@/lib/request";

export default function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  return (
    <button
      className={compact ? "flex min-h-11 items-center rounded-xl px-3 text-left text-sm text-chalk-2 hover:bg-night-3 hover:text-chalk" : "btn btn-ghost"}
      onClick={async () => {
        await postJSON("/api/auth", { action: "logout" });
        router.push("/");
        router.refresh();
      }}
    >
      Cerrar sesión
    </button>
  );
}
