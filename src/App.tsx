import { useEffect, useState, useMemo } from 'react'
import { fetchMapping, fetchLatestPrices, fetchHourlyVolumes } from './api/osrsWikiApi'
import { buildFlipOpportunities } from './utils/calculations'
import type { FlipOpportunity, Tab } from './types'
import ItemTable from './components/ItemTable'
import InvestmentCalculator from './components/InvestmentCalculator'
import PredictionsTab from './components/PredictionsTab'
import { formatGp } from './utils/calculations'

const BUDGET_PRESETS = [10, 25, 50, 100, 250, 500]

export default function App() {
  const [items, setItems] = useState<FlipOpportunity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [tab, setTab] = useState<Tab>('flippers')
  const [budgetM, setBudgetM] = useState(100)
  const [membersOnly, setMembersOnly] = useState(true)
  const [minVolume, setMinVolume] = useState(100)

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const [mapping, prices, volumes] = await Promise.all([
        fetchMapping(),
        fetchLatestPrices(),
        fetchHourlyVolumes(),
      ])
      const opps = buildFlipOpportunities(mapping, prices, volumes)
      setItems(opps)
      setLastUpdated(new Date())
    } catch (e) {
      setError('Failed to load OSRS GE data. The Wiki API may be temporarily unavailable.')
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  const budgetGp = budgetM * 1_000_000

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (membersOnly && !item.members) return false
      if (item.buyPrice > budgetGp) return false
      if (item.dailyVolume < minVolume) return false
      return true
    })
  }, [items, budgetGp, membersOnly, minVolume])

  const topFlippers = useMemo(
    () => [...filtered].sort((a, b) => b.estimatedDailyProfit - a.estimatedDailyProfit),
    [filtered]
  )

  const longTermHitters = useMemo(() => {
    return [...filtered]
      .filter((i) => i.buyLimit >= 100 && i.dailyVolume >= 1000)
      .sort((a, b) => b.profitPerLimit - a.profitPerLimit)
  }, [filtered])

  const stats = useMemo(() => {
    if (filtered.length === 0) return null
    const top5Daily = topFlippers.slice(0, 5).reduce((s, i) => s + i.estimatedDailyProfit, 0)
    const avgRoi = filtered.reduce((s, i) => s + i.roi, 0) / filtered.length
    return { top5Daily, avgRoi, count: filtered.length }
  }, [filtered, topFlippers])

  return (
    <div className="min-h-screen bg-osrs-bg text-gray-200 font-sans">
      <header className="border-b border-osrs-border bg-osrs-surface sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🪙</span>
            <div>
              <h1 className="text-lg font-bold text-gold-400 leading-tight">GE Money Maker</h1>
              <p className="text-xs text-gray-500">OSRS Grand Exchange Flip Tracker</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {lastUpdated && (
              <span className="text-xs text-gray-600 hidden sm:block">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              className="text-xs px-3 py-1.5 rounded border border-osrs-border hover:border-gold-500 text-gray-400 hover:text-gold-400 transition-colors disabled:opacity-50"
            >
              {loading ? 'Loading…' : '↻ Refresh'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Stats bar */}
        {stats && !loading && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Items Analysed" value={stats.count.toLocaleString()} />
            <StatCard label="Budget" value={formatGp(budgetGp)} gold />
            <StatCard label="Top 5 Est. Daily" value={formatGp(stats.top5Daily)} gold />
            <StatCard label="Avg ROI" value={`${stats.avgRoi.toFixed(2)}%`} />
          </div>
        )}

        {/* Filters */}
        <div className="bg-osrs-surface border border-osrs-border rounded-xl p-4 flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-gray-400">Budget:</span>
            <div className="flex gap-2 flex-wrap">
              {BUDGET_PRESETS.map((m) => (
                <button
                  key={m}
                  onClick={() => setBudgetM(m)}
                  className={`px-3 py-1 rounded text-sm transition-colors ${
                    budgetM === m
                      ? 'bg-gold-500 text-black font-semibold'
                      : 'bg-osrs-bg border border-osrs-border text-gray-400 hover:border-gold-500'
                  }`}
                >
                  {m}M
                </button>
              ))}
              <input
                type="number"
                value={budgetM}
                onChange={(e) => setBudgetM(Number(e.target.value))}
                className="w-20 bg-osrs-bg border border-osrs-border rounded px-2 py-1 text-sm text-white focus:border-gold-500 outline-none"
                min={1}
              />
            </div>
          </div>

          <div className="flex items-center gap-4 flex-wrap ml-auto">
            <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
              <input
                type="checkbox"
                checked={membersOnly}
                onChange={(e) => setMembersOnly(e.target.checked)}
                className="accent-yellow-500"
              />
              Members only
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-400">
              Min daily vol:
              <select
                value={minVolume}
                onChange={(e) => setMinVolume(Number(e.target.value))}
                className="bg-osrs-bg border border-osrs-border rounded px-2 py-1 text-sm text-white outline-none"
              >
                <option value={0}>Any</option>
                <option value={100}>100+</option>
                <option value={500}>500+</option>
                <option value={1000}>1,000+</option>
                <option value={5000}>5,000+</option>
                <option value={10000}>10,000+</option>
              </select>
            </label>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-osrs-border">
          {([
            { id: 'flippers', label: '⚡ Active Flippers' },
            { id: 'longterm', label: '📈 Long-term Heavy Hitters' },
            { id: 'predictions', label: '🔮 Predictions' },
            { id: 'calculator', label: '🧮 Investment Calculator' },
          ] as const).map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
                tab === id
                  ? 'border-gold-500 text-gold-400'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="w-12 h-12 border-4 border-osrs-border border-t-gold-500 rounded-full animate-spin" />
            <p className="text-gray-500 text-sm">Fetching live GE data from OSRS Wiki…</p>
          </div>
        )}

        {error && (
          <div className="bg-red-900/20 border border-red-800 rounded-xl p-6 text-center">
            <p className="text-red-400">{error}</p>
            <button onClick={loadData} className="mt-3 text-sm text-gold-400 hover:underline">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {tab === 'flippers' && (
              <div>
                <p className="text-sm text-gray-500 mb-4">
                  High-volume items with the best profit margins right now. Sorted by estimated daily GP assuming 6 buy-limit flips per day.
                </p>
                <ItemTable items={topFlippers} defaultSort="estimatedDailyProfit" budgetGp={budgetGp} />
              </div>
            )}
            {tab === 'longterm' && (
              <div>
                <p className="text-sm text-gray-500 mb-4">
                  Items with high profit-per-buy-limit and strong daily volume — the workhorses for steady income. These are the ones to build a consistent cash stack around.
                </p>
                <ItemTable items={longTermHitters} defaultSort="profitPerLimit" budgetGp={budgetGp} />
              </div>
            )}
            {tab === 'predictions' && (
              <PredictionsTab items={filtered} budgetGp={budgetGp} />
            )}
            {tab === 'calculator' && (
              <InvestmentCalculator items={filtered} />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-osrs-border mt-12 py-6 text-center text-xs text-gray-600">
        Data from{' '}
        <a href="https://prices.runescape.wiki" target="_blank" rel="noopener noreferrer" className="hover:text-gray-400">
          prices.runescape.wiki
        </a>{' '}
        · Refreshes every 5 min · GE tax (1%) factored in · Estimates only — always verify in-game
      </footer>
    </div>
  )
}

function StatCard({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="bg-osrs-surface border border-osrs-border rounded-lg p-4">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className={`text-lg font-bold ${gold ? 'text-gold-400' : 'text-white'}`}>{value}</div>
    </div>
  )
}
