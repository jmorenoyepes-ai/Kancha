/** Pista discreta de "sigue bajando" para secciones que se quedan fijas mientras se hace scroll */
export default function ScrollHint({ label = "Desliza", hidden = false, className = "" }: { label?: string; hidden?: boolean; className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none justify-center transition-opacity duration-300 ${hidden ? "opacity-0" : "opacity-100"} ${className}`}>
      <span className="flex items-center gap-2 rounded-full border border-line/70 bg-night/60 py-1.5 pl-3.5 pr-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-chalk-2 backdrop-blur">
        {label}
        <svg className="scroll-hint-arrow" width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  );
}
