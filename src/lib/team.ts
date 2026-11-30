// Precios por volumen para uniformes de club (compartido cliente/servidor)
export const TEAM_TIERS = [
  { min: 8, unit: 149900, label: "8 a 14 jugadores" },
  { min: 15, unit: 134900, label: "15 a 24 jugadores" },
  { min: 25, unit: 119900, label: "25 jugadores o más" },
];
export const SHORTS_ADD = 49900;
export const SOCKS_ADD = 19900;

export function teamPrice(qty: number, shorts: boolean, socks: boolean) {
  const tier = [...TEAM_TIERS].reverse().find((t) => qty >= t.min) ?? TEAM_TIERS[0];
  const unit = tier.unit + (shorts ? SHORTS_ADD : 0) + (socks ? SOCKS_ADD : 0);
  return { tier, unit, total: unit * qty };
}
