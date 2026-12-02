// Validación de tarjetas compartida entre el checkout (navegador) y la pasarela simulada (servidor)

export const digits = (s: string) => s.replace(/\D/g, "");

export function luhn(num: string) {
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
  return num.length > 0 && sum % 10 === 0;
}

export type Brand = "Visa" | "Mastercard" | "American Express" | "Diners" | "Tarjeta";

export function cardBrand(num: string): Brand {
  if (/^4/.test(num)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(num)) return "Mastercard";
  if (/^3[47]/.test(num)) return "American Express";
  if (/^(36|38|30[0-5])/.test(num)) return "Diners";
  return "Tarjeta";
}

export type CardInput = { number: string; holder: string; exp: string; cvc: string };

/** Devuelve los errores por campo (vacío = tarjeta válida) */
export function validateCard(c: CardInput, now = new Date()): Partial<Record<keyof CardInput, string>> {
  const e: Partial<Record<keyof CardInput, string>> = {};
  const num = digits(c.number);
  if (num.length < 14 || num.length > 19 || !luhn(num)) e.number = "El número de tarjeta no es válido.";
  if (c.holder.trim().length < 3) e.holder = "Nombre como aparece en la tarjeta.";
  const m = c.exp.match(/^(\d{2})\s*\/\s*(\d{2})$/);
  if (!m) e.exp = "Usa el formato MM/AA.";
  else {
    const month = +m[1], year = 2000 + +m[2];
    if (month < 1 || month > 12) e.exp = "El mes debe estar entre 01 y 12.";
    else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) e.exp = "La tarjeta está vencida.";
  }
  const cvcLen = cardBrand(num) === "American Express" ? 4 : 3;
  if (!new RegExp(`^\\d{${cvcLen}}$`).test(c.cvc)) e.cvc = `El código de seguridad tiene ${cvcLen} dígitos.`;
  return e;
}

/** Números de prueba que la pasarela simulada rechaza a propósito */
export const DECLINED_CARDS: Record<string, string> = {
  "4000000000000002": "Pago rechazado por el banco: fondos insuficientes.",
  "4000000000009995": "Pago rechazado: la tarjeta está bloqueada. Comunícate con tu banco.",
  "4000000000000069": "Pago rechazado: el banco no autorizó la transacción.",
};
