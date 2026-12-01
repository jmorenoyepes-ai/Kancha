"use client";
import { STATUS_LABEL } from "@/lib/format";
import { useAdmin } from "./useAdmin";

export default function StatusSelect({ id, status }: { id: string; status: string }) {
  const { act, pending } = useAdmin();
  return (
    <select
      className="input !min-h-10 min-w-[160px]"
      defaultValue={status}
      disabled={pending}
      aria-label="Cambiar estado"
      onChange={(e) => {
        const v = e.target.value;
        if (v === "CANCELLED" && !confirm("¿Cancelar el pedido? El stock se devuelve al inventario.")) {
          e.target.value = status;
          return;
        }
        act({ action: "order.status", id, status: v }, `Estado: ${STATUS_LABEL[v]}`);
      }}
    >
      {Object.entries(STATUS_LABEL).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
