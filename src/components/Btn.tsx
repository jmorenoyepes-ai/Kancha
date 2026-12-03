"use client";
import type { ButtonHTMLAttributes } from "react";
import KickLoader from "./KickLoader";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** mientras es true el botón se bloquea y muestra el guayo pateando: no se puede enviar dos veces */
  pending?: boolean;
  /** texto para lectores de pantalla mientras carga */
  pendingLabel?: string;
};

/** Botón de acción con estado de carga. Usa las mismas clases .btn de siempre. */
export default function Btn({ pending = false, pendingLabel = "Procesando…", disabled, className = "btn btn-primary", children, ...rest }: Props) {
  return (
    <button {...rest} className={className} disabled={disabled || pending} aria-busy={pending || undefined} data-pending={pending || undefined}>
      <span className="btn-label">{children}</span>
      {pending && (
        <span className="btn-loader">
          <KickLoader size={58} />
          <span className="sr-only">{pendingLabel}</span>
        </span>
      )}
    </button>
  );
}
