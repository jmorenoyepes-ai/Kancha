"use client";
import Link from "next/link";
import { postJSON } from "@/lib/request";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Btn from "../Btn";

const SHOW_DEMO = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO === "1";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const sp = useSearchParams();
  const back = sp.get("volver") || "";
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [sending, setSending] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setBanner("");
    setErrors({});
    const r = await postJSON("/api/auth", { action: mode, ...f });
    const d = r.data;
    setSending(false);
    if (!r.ok) {
      setErrors(d.fields ?? {});
      setBanner(d.error ?? "No se pudo completar. Inténtalo de nuevo.");
      return;
    }
    router.push(back.startsWith("/") ? back : d.role === "ADMIN" ? "/admin" : "/cuenta");
    router.refresh();
  }

  return (
    <div className="wrap grid min-h-svh place-items-center pb-16 pt-[calc(var(--nav-h)+40px)]">
      <div className="w-full max-w-md">
        <p className="eyebrow">{mode === "login" ? "Bienvenido de vuelta" : "Únete a KANCHA"}</p>
        <h1 className="display mt-3 text-[2.6rem] sm:text-6xl">{mode === "login" ? "Ingresar" : "Crear cuenta"}</h1>
        <p className="mt-3 text-chalk-2">
          {mode === "login" ? "Sigue tus pedidos, guarda favoritos y reclama tus cupones." : "Con cuenta ganas cromos del álbum en cada compra y puedes reclamar los cupones de los juegos."}
        </p>
        {banner && (
          <p role="alert" className="mt-6 rounded-xl border border-[#e0605a]/50 bg-[#3a1414] px-4 py-3 text-sm text-[#ffd2cf]">
            {banner}
          </p>
        )}
        <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
          {mode === "register" && (
            <div className="field">
              <label htmlFor="a-name">Nombre</label>
              <input id="a-name" autoComplete="name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name} />
              {errors.name && <p className="field-error">{errors.name}</p>}
            </div>
          )}
          <div className="field">
            <label htmlFor="a-email">Correo</label>
            <input id="a-email" type="email" autoComplete="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={!!errors.email} />
            {errors.email && <p className="field-error">{errors.email}</p>}
          </div>
          <div className="field">
            <label htmlFor="a-pass">Contraseña</label>
            <div className="relative">
              <input
                id="a-pass"
                type={show ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className="input pr-24"
                value={f.password}
                onChange={(e) => setF({ ...f, password: e.target.value })}
                aria-invalid={!!errors.password}
              />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 min-h-9 -translate-y-1/2 rounded-lg px-3 text-sm text-chalk-2 hover:text-chalk">
                {show ? "Ocultar" : "Mostrar"}
              </button>
            </div>
            {errors.password && <p className="field-error">{errors.password}</p>}
          </div>
          <Btn className="btn btn-primary w-full" pending={sending} pendingLabel={mode === "login" ? "Ingresando…" : "Creando tu cuenta…"}>
            {mode === "login" ? "Ingresar" : "Crear mi cuenta"}
          </Btn>
        </form>
        <p className="mt-6 text-center text-sm text-chalk-2">
          {mode === "login" ? (
            <>
              ¿No tienes cuenta?{" "}
              <Link href={`/cuenta/registro${back ? `?volver=${back}` : ""}`} className="link font-semibold text-gold">
                Créala aquí
              </Link>
            </>
          ) : (
            <>
              ¿Ya tienes cuenta?{" "}
              <Link href={`/cuenta/ingresar${back ? `?volver=${back}` : ""}`} className="link font-semibold text-gold">
                Ingresa
              </Link>
            </>
          )}
        </p>
        {mode === "login" && SHOW_DEMO && (
          <p className="mt-8 rounded-xl border border-line p-4 text-xs text-mute">
            Cuentas de prueba: <span className="text-chalk-2">hincha@kancha.test</span> y <span className="text-chalk-2">admin@kancha.test</span>, contraseña <span className="text-chalk-2">kancha123</span>.
          </p>
        )}
      </div>
    </div>
  );
}
