import type { Metadata } from "next";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = { title: "Contacto" };

export default function Page() {
  return (
    <div className="wrap grid gap-12 pt-[calc(var(--nav-h)+64px)] lg:grid-cols-2">
      <div>
        <p className="eyebrow">Ayuda</p>
        <h1 data-split className="display mt-3 text-[clamp(2.4rem,6vw,5rem)]">Hablemos</h1>
        <p className="mt-4 max-w-md text-lg text-chalk-2">Respondemos en menos de un día hábil, de lunes a sábado.</p>
        <dl className="mt-10 space-y-6">
          <div>
            <dt className="label">Correo</dt>
            <dd className="mt-1 text-xl">hola@kancha.example</dd>
          </div>
          <div>
            <dt className="label">Taller y showroom</dt>
            <dd className="mt-1 text-xl">Barrio Laureles, Medellín</dd>
          </div>
          <div>
            <dt className="label">Horario</dt>
            <dd className="mt-1 text-xl">Lunes a sábado, 9:00 a 18:00</dd>
          </div>
        </dl>
      </div>
      <ContactForm />
    </div>
  );
}
