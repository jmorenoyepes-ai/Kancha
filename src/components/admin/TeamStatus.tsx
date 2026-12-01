"use client";
import { useAdmin } from "./useAdmin";

const STEPS = ["recibido", "diseño", "producción", "enviado"];

export default function TeamStatus({ id, status }: { id: string; status: string }) {
  const { act, pending } = useAdmin();
  return (
    <select
      className="input !min-h-10 w-40 capitalize"
      defaultValue={status}
      disabled={pending}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => act({ action: "team.status", id, status: e.target.value }, "Estado actualizado")}
      aria-label="Estado del pedido de club"
    >
      {STEPS.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}
