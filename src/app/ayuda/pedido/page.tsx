import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { orderToken } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

export const metadata: Metadata = { title: "Estado de mi pedido" };

async function lookup(formData: FormData) {
  "use server";
  if (!(await rateLimit("order-lookup", 10, 10 * 60_000))) redirect("/ayuda/pedido?error=limite");
  const number = String(formData.get("number") ?? "").trim().toUpperCase();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const order = await prisma.order.findUnique({ where: { number }, select: { email: true } });
  if (!order || order.email !== email) redirect("/ayuda/pedido?error=1");
  redirect(`/pedido/${number}?t=${orderToken(number, email)}`);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="wrap max-w-xl pt-[calc(var(--nav-h)+64px)]">
      <p className="eyebrow">Ayuda</p>
      <h1 className="display mt-3 text-[2.6rem] sm:text-6xl">Estado de mi pedido</h1>
      <p className="mt-3 text-chalk-2">Escribe el número de tu pedido (empieza por KCH) y el correo con el que compraste.</p>
      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-[#e0605a]/50 bg-[#3a1414] px-4 py-3 text-sm text-[#ffd2cf]">
          {error === "limite" ? "Demasiados intentos. Espera unos minutos." : "No encontramos un pedido con ese número y ese correo."}
        </p>
      )}
      <form action={lookup} className="mt-8 space-y-4">
        <div className="field">
          <label htmlFor="o-num">Número de pedido</label>
          <input id="o-num" name="number" required className="input uppercase" placeholder="KCH-261201-AB12CD" />
        </div>
        <div className="field">
          <label htmlFor="o-mail">Correo</label>
          <input id="o-mail" name="email" type="email" required className="input" />
        </div>
        <button className="btn btn-primary">Buscar pedido</button>
      </form>
    </div>
  );
}
