const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export const formatCOP = (n: number) => cop.format(n).replace(/ /g, " ");

export const FREE_SHIPPING_FROM = 250000;
export const SHIPPING_FEE = 14900;

export function shippingFor(subtotal: number) {
  return subtotal >= FREE_SHIPPING_FROM || subtotal === 0 ? 0 : SHIPPING_FEE;
}

export const formatDate = (d: Date | string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d));

export const formatDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(d));

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pago pendiente",
  PAID: "Pago aprobado",
  PREPARING: "Preparando",
  SHIPPED: "En camino",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

// Precio extra de la personalización de camiseta
export const CUSTOM_NAME_FEE = 25000;
export const CUSTOM_NUMBER_FEE = 15000;
