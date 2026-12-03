/**
 * Guayo que patea un balón: indicador de "cargando" de KANCHA.
 * Solo CSS (transform y opacity), así sigue fluido aunque el navegador esté ocupado.
 */
export default function KickLoader({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`kick ${className}`} width={size} height={size / 2} viewBox="0 0 48 24" fill="none" aria-hidden>
      {/* césped */}
      <path d="M1 22.5h46" stroke="currentColor" strokeOpacity=".25" strokeLinecap="round" />
      <g className="kick-boot">
        {/* caña, empeine y puntera */}
        <path d="M3 2.5h6.2v8.2l6.6 3.1c2.4 1.1 3.6 2.6 3.2 4.7H3z" fill="currentColor" />
        {/* tapones */}
        <path d="M5 18.5v1.8M9.6 18.5v1.8M14.4 18.5v1.8M18 18.5v1.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        {/* cordones */}
        <path d="M9.6 12.4l2.6 1.2" stroke="var(--kick-detail, #07100b)" strokeWidth="1" strokeLinecap="round" opacity=".55" />
      </g>
      <g className="kick-ball">
        <circle cx="24.5" cy="19" r="3.4" fill="currentColor" />
        <path d="M24.5 17.4l1.4 1-.5 1.6h-1.8l-.5-1.6z" fill="var(--kick-detail, #07100b)" opacity=".7" />
      </g>
    </svg>
  );
}
