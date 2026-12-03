import KickLoader from "@/components/KickLoader";

// Se muestra al instante al navegar mientras el servidor prepara la página.
// Aparece con un pequeño retraso para no parpadear cuando la página llega rápido.
export default function Loading() {
  return (
    <div className="flex min-h-svh items-center justify-center pt-[var(--nav-h)]" role="status" aria-live="polite">
      <div className="flex animate-[route-in_240ms_var(--ease-out-quint)_160ms_both] flex-col items-center gap-3 text-chalk-2">
        <KickLoader size={72} className="text-chalk" />
        <span className="eyebrow">Cargando</span>
      </div>
    </div>
  );
}
