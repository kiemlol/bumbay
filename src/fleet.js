// Prices in V10 test coins. Keep this ledger separate from casino stakes.
// Each sale records its price once, so later catalogue changes never reprice
// a player's existing cars. Vehicle numbers are stable across saved games.
export const carPrices = { 5: 7900, 6: 11900, 7: 90, 8: 110 }
const starterCredit = 20000
export function fleetState(sales = []) {
  return {
    owned: [0, 1, 2, 3, 4, ...sales.map(({ kind }) => kind)],
    coins: sales.reduce((balance, sale) => balance - sale.price, starterCredit),
  }
}
export function purchase(sales, kind) {
  if (!Number.isInteger(kind) || !Object.hasOwn(carPrices, kind)) return null
  const { owned, coins } = fleetState(sales)
  if (owned.includes(kind)) return sales
  const price = carPrices[kind]
  if (price > coins) return null
  return [...sales, { kind, price }]
}
