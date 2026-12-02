import { z } from "zod";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, ok, parse, emailSchema } from "@/lib/api";
import { checkCoupon } from "@/lib/coupons";
import { CUSTOM_NAME_FEE, CUSTOM_NUMBER_FEE, shippingFor } from "@/lib/format";
import { drawStickers } from "@/data/album";
import { jerseyDesignSchema } from "@/lib/design";

const item = z.object({
  productId: z.string(),
  size: z.string(),
  qty: z.number().int().min(1).max(10),
  custom: z
    .object({
      name: z.string().max(14).optional(),
      number: z.string().regex(/^\d{0,2}$/).optional(),
      design: jerseyDesignSchema.optional(),
    })
    .optional(),
});

const schema = z.object({
  items: z.array(item).min(1, "Tu carrito está vacío.").max(30),
  customer: z.object({
    email: emailSchema,
    name: z.string().trim().min(3, "Escribe tu nombre completo."),
    phone: z.string().trim().regex(/^3\d{9}$/, "Celular colombiano de 10 dígitos, empieza por 3."),
    document: z.string().trim().regex(/^\d{6,11}$/, "Cédula de 6 a 11 dígitos."),
    address: z.string().trim().min(6, "Escribe la dirección completa."),
    city: z.string().trim().min(2, "Elige la ciudad."),
    department: z.string().trim().min(2, "Elige el departamento."),
    notes: z.string().max(300).optional(),
  }),
  payment: z.discriminatedUnion("method", [
    z.object({
      method: z.literal("card"),
      number: z.string(),
      holder: z.string().min(3),
      exp: z.string(),
      cvc: z.string(),
      installments: z.number().int().min(1).max(36).default(1),
    }),
    z.object({ method: z.literal("pse"), bank: z.string().min(2), personType: z.enum(["natural", "juridica"]) }),
    z.object({ method: z.literal("nequi"), phone: z.string() }),
    z.object({ method: z.literal("cod") }),
  ]),
  coupon: z.string().optional(),
});

function luhn(num: string) {
  let sum = 0;
  let alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = +num[i];
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function brand(num: string) {
  if (/^4/.test(num)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(num)) return "Mastercard";
  if (/^3[47]/.test(num)) return "American Express";
  if (/^(36|38|30[0-5])/.test(num)) return "Diners";
  return "Tarjeta";
}

/** Pasarela simulada: devuelve aprobación o rechazo con motivo, como lo haría un procesador real */
function gateway(p: z.infer<typeof schema>["payment"], total: number):
  | { approved: true; ref: string; detail: string; status: "PAID" | "PENDING" }
  | { approved: false; reason: string; field?: string } {
  const ref = "KP-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
  switch (p.method) {
    case "card": {
      const num = p.number.replace(/\D/g, "");
      if (num.length < 14 || num.length > 19 || !luhn(num)) return { approved: false, reason: "El número de tarjeta no es válido.", field: "number" };
      const m = p.exp.match(/^(\d{2})\s*\/\s*(\d{2})$/);
      if (!m) return { approved: false, reason: "Fecha de vencimiento inválida (MM/AA).", field: "exp" };
      const month = +m[1], year = 2000 + +m[2];
      const now = new Date();
      if (month < 1 || month > 12 || year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1))
        return { approved: false, reason: "La tarjeta está vencida.", field: "exp" };
      const cvcLen = brand(num) === "American Express" ? 4 : 3;
      if (!new RegExp(`^\\d{${cvcLen}}$`).test(p.cvc)) return { approved: false, reason: `El código de seguridad tiene ${cvcLen} dígitos.`, field: "cvc" };
      if (num === "4000000000000002") return { approved: false, reason: "Pago rechazado por el banco: fondos insuficientes." };
      if (num === "4000000000009995") return { approved: false, reason: "Pago rechazado: la tarjeta está bloqueada. Comunícate con tu banco." };
      if (num === "4000000000000069") return { approved: false, reason: "Pago rechazado: el banco no autorizó la transacción." };
      return { approved: true, ref, detail: `${brand(num)} •••• ${num.slice(-4)} · ${p.installments} ${p.installments === 1 ? "cuota" : "cuotas"}`, status: "PAID" };
    }
    case "pse":
      if (p.bank === "Banco de Pruebas Rechazo") return { approved: false, reason: "El banco rechazó la transacción PSE." };
      return { approved: true, ref, detail: `PSE · ${p.bank} · Persona ${p.personType}`, status: "PAID" };
    case "nequi": {
      const phone = p.phone.replace(/\D/g, "");
      if (!/^3\d{9}$/.test(phone)) return { approved: false, reason: "El celular de Nequi debe tener 10 dígitos.", field: "phone" };
      if (phone === "3000000000") return { approved: false, reason: "Rechazaste el pago en la app de Nequi o el tiempo se agotó." };
      return { approved: true, ref, detail: `Nequi · ${phone.slice(0, 3)} ••• ${phone.slice(-4)}`, status: "PAID" };
    }
    case "cod":
      if (total > 1000000) return { approved: false, reason: "El pago contra entrega aplica para pedidos hasta $1.000.000." };
      return { approved: true, ref, detail: "Pago contra entrega (efectivo o datáfono)", status: "PENDING" };
  }
}

function orderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `KCH-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function POST(req: Request) {
  const p = await parse(req, schema);
  if ("res" in p) return p.res;
  const { items, customer, payment, coupon } = p.data;
  const session = await getSession();

  // 1. Re-precio desde la base: nunca confiamos en el precio del navegador
  const products = await prisma.product.findMany({
    where: { id: { in: items.map((i) => i.productId) }, active: true },
    include: { variants: true },
  });
  type Line = {
    prod: (typeof products)[number];
    variant: (typeof products)[number]["variants"][number];
    qty: number;
    unitPrice: number;
    custom: (typeof items)[number]["custom"];
  };
  const lines: Line[] = [];
  for (const i of items) {
    const prod = products.find((x) => x.id === i.productId);
    if (!prod) return fail("Uno de los productos ya no está disponible. Revisa tu carrito.", 409);
    const variant = prod.variants.find((v) => v.size === i.size);
    if (!variant) return fail(`La talla ${i.size} de ${prod.name} no existe.`, 409);
    if (variant.stock < i.qty)
      return fail(
        variant.stock === 0
          ? `${prod.name} talla ${i.size} se agotó mientras comprabas.`
          : `Solo quedan ${variant.stock} unidades de ${prod.name} talla ${i.size}.`,
        409,
      );
    const isJersey = prod.model === "jersey";
    const extra = isJersey ? (i.custom?.name ? CUSTOM_NAME_FEE : 0) + (i.custom?.number ? CUSTOM_NUMBER_FEE : 0) : 0;
    lines.push({ prod, variant, qty: i.qty, unitPrice: prod.price + extra, custom: i.custom });
  }
  const subtotal = lines.reduce((a, l) => a + l.unitPrice * l.qty, 0);

  // 2. Cupón
  let discount = 0;
  let couponCode: string | null = null;
  if (coupon) {
    const c = await checkCoupon(coupon, subtotal, session?.uid);
    if (!c.ok) return fail(c.error, 422, { coupon: c.error });
    discount = c.discount;
    couponCode = c.code;
  }
  const shipping = shippingFor(subtotal - discount);
  const total = Math.max(0, subtotal - discount + shipping);

  // 3. Pasarela simulada (con una pequeña espera realista)
  await new Promise((r) => setTimeout(r, 900));
  const g = gateway(payment, total);
  if (!g.approved) return fail(g.reason, 402, g.field ? { [g.field]: g.reason } : undefined);

  // 4. Transacción: descontar stock de forma atómica y crear el pedido
  try {
    const order = await prisma.$transaction(async (tx) => {
      for (const l of lines) {
        const r = await tx.variant.updateMany({ where: { id: l.variant.id, stock: { gte: l.qty } }, data: { stock: { decrement: l.qty } } });
        if (r.count === 0) throw new Error(`STOCK:${l.prod.name} talla ${l.variant.size}`);
      }
      if (couponCode) {
        const c = await tx.coupon.update({ where: { code: couponCode }, data: { uses: { increment: 1 } } });
        if (c.maxUses !== null && c.uses > c.maxUses) throw new Error("COUPON");
      }
      return tx.order.create({
        data: {
          number: orderNumber(),
          userId: session?.uid ?? null,
          ...customer,
          subtotal,
          discount,
          shipping,
          total,
          couponCode,
          paymentMethod: payment.method,
          paymentRef: g.ref,
          paymentDetail: g.detail,
          status: g.status,
          items: {
            create: lines.map((l) => ({
              productId: l.prod.id,
              name: l.prod.name,
              size: l.variant.size,
              color: l.prod.colorName,
              qty: l.qty,
              unitPrice: l.unitPrice,
              custom: l.custom ? (l.custom as object) : undefined,
            })),
          },
        },
      });
    });

    // 5. Premio: cromos del álbum para cuentas registradas
    let stickers: string[] = [];
    if (session) {
      const drawn = drawStickers(3);
      stickers = drawn.map((s) => s.code);
      for (const s of drawn) {
        await prisma.sticker.upsert({
          where: { userId_code: { userId: session.uid, code: s.code } },
          update: {},
          create: { userId: session.uid, code: s.code, source: "compra" },
        });
      }
    }
    // El navegador que compró puede ver su confirmación aunque no tenga cuenta
    const jar = await cookies();
    const prev = (jar.get("kancha_orders")?.value ?? "").split(",").filter(Boolean);
    jar.set("kancha_orders", [order.number, ...prev].slice(0, 8).join(","), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 90 });
    return ok({ ok: true, number: order.number, id: order.id, stickers });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.startsWith("STOCK:")) return fail(`${msg.slice(6)} se agotó mientras pagabas. No se hizo ningún cobro.`, 409);
    if (msg === "COUPON") return fail("El cupón se terminó de usar justo ahora. No se hizo ningún cobro.", 409);
    console.error(e);
    return fail("No pudimos crear el pedido. No se hizo ningún cobro.", 500);
  }
}
