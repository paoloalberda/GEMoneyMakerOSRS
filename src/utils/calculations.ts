import type { ItemMapping, PriceData, VolumeData, FlipOpportunity } from '../types'

export function calcGeTax(sellPrice: number): number {
  return Math.min(Math.floor(sellPrice * 0.01), 5_000_000)
}

export function formatGp(amount: number): string {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(2)}B`
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(2)}M`
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)}k`
  return amount.toLocaleString()
}

export function formatRoi(roi: number): string {
  return `${roi.toFixed(2)}%`
}

export function buildFlipOpportunities(
  mapping: ItemMapping[],
  prices: Record<string, PriceData>,
  volumes: Record<string, VolumeData>
): FlipOpportunity[] {
  const opportunities: FlipOpportunity[] = []

  for (const item of mapping) {
    const price = prices[String(item.id)]
    const vol = volumes[String(item.id)]

    if (!price || !vol) continue

    const buyPrice = price.low ?? vol.avgLowPrice
    const sellPrice = price.high ?? vol.avgHighPrice

    if (!buyPrice || !sellPrice || buyPrice <= 0 || sellPrice <= 0) continue
    if (sellPrice <= buyPrice) continue

    const tax = calcGeTax(sellPrice)
    const profit = sellPrice - buyPrice - tax
    if (profit <= 0) continue

    const roi = (profit / buyPrice) * 100

    const dailyVolume =
      (vol.highPriceVolume + vol.lowPriceVolume) * 24

    const flipsPerDay = 6
    const itemsPerFlip = Math.min(item.limit, dailyVolume / flipsPerDay)
    const profitPerLimit = profit * item.limit
    const estimatedDailyProfit = profit * itemsPerFlip * flipsPerDay

    opportunities.push({
      id: item.id,
      name: item.name,
      icon: item.icon,
      buyPrice,
      sellPrice,
      margin: sellPrice - buyPrice,
      tax,
      profit,
      roi,
      buyLimit: item.limit,
      dailyVolume,
      profitPerLimit,
      estimatedDailyProfit,
      members: item.members,
      highalch: item.highalch,
    })
  }

  return opportunities
}

export function filterByBudget(
  items: FlipOpportunity[],
  budgetGp: number
): FlipOpportunity[] {
  return items.filter((item) => item.buyPrice <= budgetGp)
}
