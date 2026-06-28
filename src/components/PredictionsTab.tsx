import { useEffect, useState, useRef, useMemo } from 'react'
import { fetchTimeseries } from '../api/osrsWikiApi'
import type { FlipOpportunity } from '../types'
import {
  analyzeItem,
  signalBadge,
  signalColor,
  type PredictionResult,
  type Signal,
} from '../utils/technicalAnalysis'
import { formatGp } from '../utils/calculations'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'

interface Props {
  items: FlipOpportunity[]
  budgetGp: number
}

const SIGNAL_ORDER: Signal[] = ['STRONG BUY', 'BUY', 'HOLD', 'SELL', 'STRONG SELL']
const ANALYZE_TOP_N = 120

async function batchFetch(ids: number[], onProgress: (n: number) => void): Promise<Map<number, Awaited<ReturnType<typeof fetchTimeseries>>>> {
  const results = new Map<number, Awaited<ReturnType<typeof fetchTimeseries>>>()
  const BATCH = 10

  for (let i = 0; i < ids.length; i += BATCH) {
    const chunk = ids.slice(i, i + BATCH)
    const settled = await Promise.allSettled(
      chunk.map((id) => fetchTimeseries(id, '24h').then((data) => ({ id, data })))
    )
    settled.forEach((r) => {
      if (r.status === 'fulfilled') results.set(r.value.id, r.value.data)
    })
    onProgress(Math.min(i + BATCH, ids.length))
    // Tiny yield so UI can breathe between batches
    await new Promise((r) => setTimeout(r, 50))
  }

  return results
}

export default function PredictionsTab({ items, budgetGp }: Props) {
  const [predictions, setPredictions] = useState<PredictionResult[]>([])
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [total, setTotal] = useState(0)
  const [signalFilter, setSignalFilter] = useState<Signal | 'ALL'>('ALL')
  const [sortKey, setSortKey] = useState<'score' | 'predictedGainPct' | 'trend7d' | 'trend30d' | 'rsi14'>('score')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [chartData, setChartData] = useState<Map<number, { date: string; high: number; low: number; mid: number }[]>>(new Map())
  const abortRef = useRef(false)

  const topItems = useMemo(() => {
    return [...items]
      .filter((i) => i.buyPrice <= budgetGp && i.dailyVolume >= 500)
      .sort((a, b) => b.estimatedDailyProfit - a.estimatedDailyProfit)
      .slice(0, ANALYZE_TOP_N)
  }, [items, budgetGp])

  async function runAnalysis() {
    abortRef.current = false
    setLoading(true)
    setProgress(0)
    setTotal(topItems.length)
    setPredictions([])

    const ids = topItems.map((i) => i.id)
    const histories = await batchFetch(ids, (n) => {
      if (!abortRef.current) setProgress(n)
    })

    if (abortRef.current) return

    const results: PredictionResult[] = []
    for (const item of topItems) {
      const history = histories.get(item.id)
      if (!history) continue
      const result = analyzeItem(item, history)
      if (result) results.push(result)

      // Store chart data for expanded view
      const sorted = [...history].sort((a, b) => a.timestamp - b.timestamp).slice(-60)
      setChartData((prev) => {
        const next = new Map(prev)
        next.set(item.id, sorted.map((d) => ({
          date: new Date(d.timestamp * 1000).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }),
          high: d.avgHighPrice,
          low: d.avgLowPrice,
          mid: Math.round((d.avgHighPrice + d.avgLowPrice) / 2),
        })))
        return next
      })
    }

    results.sort((a, b) => b.score - a.score)
    setPredictions(results)
    setLoading(false)
  }

  useEffect(() => {
    if (topItems.length > 0) runAnalysis()
    return () => { abortRef.current = true }
  }, [topItems])

  const filtered = useMemo(() => {
    const list = signalFilter === 'ALL' ? predictions : predictions.filter((p) => p.signal === signalFilter)
    return [...list].sort((a, b) => {
      if (sortKey === 'rsi14') return a.rsi14 - b.rsi14
      return b[sortKey] - a[sortKey]
    })
  }, [predictions, signalFilter, sortKey])

  const signalCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const p of predictions) {
      counts[p.signal] = (counts[p.signal] ?? 0) + 1
    }
    return counts
  }, [predictions])

  function rsiLabel(rsi: number) {
    if (rsi < 30) return <span className="text-emerald-400 text-xs">Oversold</span>
    if (rsi > 70) return <span className="text-red-400 text-xs">Overbought</span>
    return <span className="text-gray-500 text-xs">Neutral</span>
  }

  function trendArrow(pct: number) {
    if (pct > 2) return <span className="text-green-400">▲ {pct.toFixed(1)}%</span>
    if (pct < -2) return <span className="text-red-400">▼ {Math.abs(pct).toFixed(1)}%</span>
    return <span className="text-gray-500">→ {pct.toFixed(1)}%</span>
  }

  return (
    <div className="space-y-5">
      <div className="bg-osrs-surface border border-osrs-border rounded-xl p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Price Predictions</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Linear regression · RSI · Moving averages · Volume trend — analysing top {ANALYZE_TOP_N} items by daily profit
            </p>
          </div>
          <button
            onClick={runAnalysis}
            disabled={loading}
            className="px-4 py-2 text-sm rounded-lg border border-gold-600/40 text-gold-400 hover:bg-gold-600/10 disabled:opacity-40 transition-colors"
          >
            {loading ? 'Analysing…' : '↻ Re-analyse'}
          </button>
        </div>

        {loading && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Fetching price history…</span>
              <span>{progress}/{total}</span>
            </div>
            <div className="w-full bg-osrs-bg rounded-full h-1.5">
              <div
                className="bg-gold-500 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${total > 0 ? (progress / total) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}

        {!loading && predictions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {(['ALL', ...SIGNAL_ORDER] as const).map((s) => {
              const count = s === 'ALL' ? predictions.length : signalCounts[s] ?? 0
              const active = signalFilter === s
              return (
                <button
                  key={s}
                  onClick={() => setSignalFilter(s)}
                  className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                    active
                      ? s === 'ALL'
                        ? 'bg-white/10 border-white/20 text-white'
                        : `border ${signalBadge(s as Signal)} font-semibold`
                      : 'bg-osrs-bg border-osrs-border text-gray-500 hover:border-gray-500'
                  }`}
                >
                  {s} ({count})
                </button>
              )
            })}
          </div>
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <div className="bg-osrs-surface border border-osrs-border rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-osrs-border flex items-center gap-4 flex-wrap">
            <span className="text-xs text-gray-500">Sort by:</span>
            {(
              [
                { key: 'score', label: 'Signal Strength' },
                { key: 'predictedGainPct', label: 'Predicted 7d Gain' },
                { key: 'trend7d', label: '7d Trend' },
                { key: 'trend30d', label: '30d Trend' },
                { key: 'rsi14', label: 'RSI' },
              ] as const
            ).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setSortKey(key)}
                className={`text-xs px-2 py-1 rounded transition-colors ${
                  sortKey === key ? 'text-gold-400 bg-gold-500/10' : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-osrs-border">
            {filtered.slice(0, 50).map((pred) => {
              const expanded = expandedId === pred.item.id
              const chart = chartData.get(pred.item.id) ?? []
              const potentialGP = Math.round(
                (pred.predictedGainPct / 100) * pred.currentPrice * pred.item.buyLimit
              )

              return (
                <div key={pred.item.id}>
                  <div
                    className="px-4 py-3 flex items-center gap-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
                    onClick={() => setExpandedId(expanded ? null : pred.item.id)}
                  >
                    <img
                      src={`https://oldschool.runescape.wiki/images/${pred.item.icon.replace(/ /g, '_')}`}
                      alt={pred.item.name}
                      className="w-7 h-7 object-contain flex-shrink-0"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium text-sm truncate">{pred.item.name}</span>
                        <span className={`text-xs px-2 py-0.5 rounded border font-semibold flex-shrink-0 ${signalBadge(pred.signal)}`}>
                          {pred.signal}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {formatGp(pred.currentPrice)} · limit {pred.item.buyLimit.toLocaleString()} · vol {pred.item.dailyVolume.toLocaleString()}/day
                      </div>
                    </div>

                    <div className="hidden sm:grid grid-cols-4 gap-6 text-right flex-shrink-0">
                      <div>
                        <div className="text-xs text-gray-600 mb-0.5">7d</div>
                        <div className="text-sm font-medium">{trendArrow(pred.trend7d)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 mb-0.5">30d</div>
                        <div className="text-sm font-medium">{trendArrow(pred.trend30d)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 mb-0.5">RSI</div>
                        <div className="text-sm font-semibold text-white">{pred.rsi14.toFixed(0)}</div>
                        <div>{rsiLabel(pred.rsi14)}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-600 mb-0.5">Pred. 7d</div>
                        <div className={`text-sm font-semibold ${signalColor(pred.signal)}`}>
                          {pred.predictedGainPct > 0 ? '+' : ''}{pred.predictedGainPct.toFixed(1)}%
                        </div>
                        <div className="text-xs text-gray-600">{formatGp(pred.predictedPrice7d)}</div>
                      </div>
                    </div>

                    <div className="text-gray-600 text-sm flex-shrink-0">{expanded ? '▲' : '▼'}</div>
                  </div>

                  {expanded && (
                    <div className="px-4 pb-5 bg-osrs-bg border-t border-osrs-border">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 mb-5">
                        <MiniStat
                          label="Predicted price (7d)"
                          value={formatGp(pred.predictedPrice7d)}
                          sub={`${pred.predictedGainPct > 0 ? '+' : ''}${pred.predictedGainPct.toFixed(2)}%`}
                          highlight={pred.predictedGainPct > 0}
                        />
                        <MiniStat
                          label="Potential GP (full limit)"
                          value={formatGp(Math.abs(potentialGP))}
                          sub={potentialGP >= 0 ? 'profit' : 'loss'}
                          highlight={potentialGP > 0}
                        />
                        <MiniStat
                          label="RSI (14)"
                          value={pred.rsi14.toFixed(1)}
                          sub={pred.rsi14 < 30 ? 'Oversold — buy zone' : pred.rsi14 > 70 ? 'Overbought — caution' : 'Neutral range'}
                          highlight={pred.rsi14 < 30}
                        />
                        <MiniStat
                          label="Vol trend (7d vs 30d)"
                          value={`${pred.volumeTrend > 0 ? '+' : ''}${pred.volumeTrend.toFixed(1)}%`}
                          sub="volume momentum"
                          highlight={pred.volumeTrend > 0}
                        />
                      </div>

                      {chart.length > 0 ? (
                        <>
                          <div className="text-xs text-gray-500 mb-2">60-Day Price History + Predicted Range</div>
                          <ResponsiveContainer width="100%" height={200}>
                            <AreaChart data={chart}>
                              <defs>
                                <linearGradient id={`grad-${pred.item.id}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" />
                              <XAxis dataKey="date" tick={{ fill: '#4b5563', fontSize: 10 }} tickLine={false} interval="preserveStartEnd" />
                              <YAxis tick={{ fill: '#4b5563', fontSize: 10 }} tickLine={false} tickFormatter={(v) => formatGp(v)} width={60} />
                              <Tooltip
                                contentStyle={{ background: '#141414', border: '1px solid #2a2a2a', borderRadius: 8, fontSize: 12 }}
                                labelStyle={{ color: '#9ca3af' }}
                                formatter={(v: number, name: string) => [
                                  formatGp(v),
                                  name === 'high' ? 'Sell' : name === 'low' ? 'Buy' : 'Mid',
                                ]}
                              />
                              <ReferenceLine
                                y={pred.predictedPrice7d}
                                stroke={pred.predictedGainPct > 0 ? '#34d399' : '#f87171'}
                                strokeDasharray="4 4"
                                label={{ value: `Target ${formatGp(pred.predictedPrice7d)}`, fill: pred.predictedGainPct > 0 ? '#34d399' : '#f87171', fontSize: 10, position: 'insideTopRight' }}
                              />
                              <Area type="monotone" dataKey="mid" stroke="#f59e0b" fill={`url(#grad-${pred.item.id})`} strokeWidth={2} dot={false} />
                              <Area type="monotone" dataKey="high" stroke="#6b7280" fill="none" strokeWidth={1} dot={false} strokeDasharray="2 2" />
                              <Area type="monotone" dataKey="low" stroke="#6b7280" fill="none" strokeWidth={1} dot={false} strokeDasharray="2 2" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </>
                      ) : (
                        <div className="h-40 flex items-center justify-center text-gray-600 text-sm">No chart data</div>
                      )}

                      <div className="mt-3 flex items-center gap-4">
                        <a
                          href={`https://prices.runescape.wiki/osrs/item/${pred.item.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-gold-400 hover:underline"
                        >
                          View on OSRS Wiki →
                        </a>
                        <span className="text-xs text-gray-600">
                          Signal score: {pred.score.toFixed(1)}/10 · Confidence: {pred.confidence}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {!loading && filtered.length === 0 && predictions.length > 0 && (
        <div className="text-center py-12 text-gray-600">No items match the selected signal filter.</div>
      )}

      {!loading && predictions.length === 0 && !loading && (
        <div className="text-center py-12 text-gray-600">No data yet — click Re-analyse to start.</div>
      )}

      <p className="text-xs text-gray-700 pb-4">
        * Predictions use 30-day linear regression + RSI + MA crossovers on OSRS Wiki historical data. Past price trends do not guarantee future performance. Always verify margins in-game before investing.
      </p>
    </div>
  )
}

function MiniStat({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className="bg-osrs-surface rounded-lg p-3">
      <div className="text-xs text-gray-600 mb-1">{label}</div>
      <div className={`font-semibold ${highlight ? 'text-green-400' : 'text-white'}`}>{value}</div>
      <div className="text-xs text-gray-600 mt-0.5">{sub}</div>
    </div>
  )
}
