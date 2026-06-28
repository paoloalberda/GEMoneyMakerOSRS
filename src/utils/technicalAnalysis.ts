import type { TimeseriesPoint } from '../api/osrsWikiApi'
import type { FlipOpportunity } from '../types'

export type Signal = 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL'

export interface PredictionResult {
  item: FlipOpportunity
  currentPrice: number
  ma7: number
  ma30: number
  rsi14: number
  trend7d: number
  trend30d: number
  slopePerDay: number
  predictedPrice7d: number
  predictedGainPct: number
  volumeTrend: number
  score: number
  signal: Signal
  confidence: number
}

function linearRegression(values: number[]): { slope: number; intercept: number; r2: number } {
  const n = values.length
  if (n < 2) return { slope: 0, intercept: values[0] ?? 0, r2: 0 }

  const xBar = (n - 1) / 2
  const yBar = values.reduce((s, v) => s + v, 0) / n

  let ssXY = 0
  let ssXX = 0
  let ssTot = 0

  for (let i = 0; i < n; i++) {
    ssXY += (i - xBar) * (values[i] - yBar)
    ssXX += (i - xBar) ** 2
    ssTot += (values[i] - yBar) ** 2
  }

  const slope = ssXX === 0 ? 0 : ssXY / ssXX
  const intercept = yBar - slope * xBar

  const ssRes = values.reduce((s, v, i) => s + (v - (slope * i + intercept)) ** 2, 0)
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot

  return { slope, intercept, r2 }
}

function movingAverage(values: number[], period: number): number {
  const slice = values.slice(-period).filter((v) => v > 0)
  if (slice.length === 0) return 0
  return slice.reduce((s, v) => s + v, 0) / slice.length
}

function calcRsi(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50

  let gains = 0
  let losses = 0

  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1]
    if (diff > 0) gains += diff
    else losses += Math.abs(diff)
  }

  const avgGain = gains / period
  const avgLoss = losses / period

  if (avgLoss === 0) return 100
  const rs = avgGain / avgLoss
  return 100 - 100 / (1 + rs)
}

export function analyzeItem(
  item: FlipOpportunity,
  history: TimeseriesPoint[]
): PredictionResult | null {
  if (history.length < 14) return null

  const sorted = [...history].sort((a, b) => a.timestamp - b.timestamp)
  const highPrices = sorted.map((d) => d.avgHighPrice).filter((v) => v > 0)
  const volumes = sorted.map((d) => d.highPriceVolume + d.lowPriceVolume)

  if (highPrices.length < 14) return null

  const midPrices = sorted
    .map((d) => (d.avgHighPrice + d.avgLowPrice) / 2)
    .filter((v) => v > 0)

  const currentPrice = item.sellPrice
  const ma7 = movingAverage(midPrices, 7)
  const ma30 = movingAverage(midPrices, 30)

  const price7dAgo = midPrices[midPrices.length - 7] ?? midPrices[0]
  const price30dAgo = midPrices[midPrices.length - 30] ?? midPrices[0]

  const trend7d = price7dAgo > 0 ? ((currentPrice - price7dAgo) / price7dAgo) * 100 : 0
  const trend30d = price30dAgo > 0 ? ((currentPrice - price30dAgo) / price30dAgo) * 100 : 0

  const reg30 = linearRegression(midPrices.slice(-30))
  const slopePerDay = reg30.slope
  const predictedPrice7d = currentPrice + slopePerDay * 7
  const predictedGainPct = currentPrice > 0 ? ((predictedPrice7d - currentPrice) / currentPrice) * 100 : 0

  const rsi14 = calcRsi(highPrices.slice(-30))

  const vol7 = volumes.slice(-7).reduce((s, v) => s + v, 0) / 7
  const vol30 = volumes.slice(-30).reduce((s, v) => s + v, 0) / 30
  const volumeTrend = vol30 > 0 ? ((vol7 - vol30) / vol30) * 100 : 0

  // Scoring: 0-10 scale
  let score = 5

  // Trend signals
  if (slopePerDay > 0) score += 1
  if (slopePerDay > 0 && reg30.r2 > 0.5) score += 1
  if (slopePerDay < 0) score -= 1
  if (slopePerDay < 0 && reg30.r2 > 0.5) score -= 1

  // Short-term momentum
  if (trend7d > 3) score += 1
  else if (trend7d < -3) score -= 1

  // Price vs moving averages
  if (currentPrice > ma7 && ma7 > ma30) score += 1
  if (currentPrice < ma7 && ma7 < ma30) score -= 1

  // RSI signals (oversold = buy, overbought = sell)
  if (rsi14 < 30) score += 2
  else if (rsi14 < 45) score += 1
  else if (rsi14 > 70) score -= 2
  else if (rsi14 > 55) score -= 1

  // Volume confirmation
  if (volumeTrend > 20 && slopePerDay > 0) score += 1
  if (volumeTrend < -20 && slopePerDay < 0) score -= 1

  score = Math.max(0, Math.min(10, score))

  let signal: Signal
  if (score >= 8) signal = 'STRONG BUY'
  else if (score >= 6.5) signal = 'BUY'
  else if (score >= 4) signal = 'HOLD'
  else if (score >= 2.5) signal = 'SELL'
  else signal = 'STRONG SELL'

  const confidence = Math.round((Math.abs(score - 5) / 5) * 100)

  return {
    item,
    currentPrice,
    ma7,
    ma30,
    rsi14,
    trend7d,
    trend30d,
    slopePerDay,
    predictedPrice7d,
    predictedGainPct,
    volumeTrend,
    score,
    signal,
    confidence,
  }
}

export function signalColor(signal: Signal): string {
  switch (signal) {
    case 'STRONG BUY': return 'text-emerald-400'
    case 'BUY': return 'text-green-400'
    case 'HOLD': return 'text-yellow-400'
    case 'SELL': return 'text-orange-400'
    case 'STRONG SELL': return 'text-red-400'
  }
}

export function signalBadge(signal: Signal): string {
  switch (signal) {
    case 'STRONG BUY': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    case 'BUY': return 'bg-green-500/20 text-green-400 border-green-500/30'
    case 'HOLD': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    case 'SELL': return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
    case 'STRONG SELL': return 'bg-red-500/20 text-red-400 border-red-500/30'
  }
}
