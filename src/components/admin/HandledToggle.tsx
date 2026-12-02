"use client";
import { useAdmin } from "./useAdmin";

export default function HandledToggle({ id, handled }: { id: string; handled: boolean }) {
  const { act, pending } = useAdmin();
  return (
    <button className="chip !min-h-9" data-on={handled} disabled={pending} onClick={() => act({ action: "message.handled", id, handled: !handled })}>
      {handled ? "Respondido" : "Marcar respondido"}
    </button>
  );
}
