import { useEffect, useState } from 'react'
import { fetchTimeseries, type TimeseriesPoint } from '../api/osrsWikiApi'
import type { FlipOpportunity } from '../types'
import { formatGp, formatRoi } from '../utils/calculations'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'

interface Props {
  item: FlipOpportunity
  onClose: () => void
}

export default function ItemDetailModal({ item, onClose }: Props) {
  const [series, setSeries] = useState<TimeseriesPoint[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetchTimeseries(item.id, '24h')
      .then((data) => setSeries(data.slice(-90)))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [item.id])

  const chartData = series.map((d) => ({
    date: new Date(d.timestamp * 1000).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }),
    high: d.avgHighPrice,
    low: d.avgLowPrice,
    volume: d.highPriceVolume + d.lowPriceVolume,
  }))

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="bg-osrs-surface border border-osrs-border rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-osrs-border">
          <div className="flex items-center gap-3">
            <img
              src={`https://oldschool.runescape.wiki/images/${item.icon.replace(/ /g, '_')}`}
              alt={item.name}
              className="w-8 h-8 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
            />
            <h2 className="text-xl font-bold text-white">{item.name}</h2>
            {item.members && <span className="text-xs text-yellow-600 bg-yellow-600/10 px-2 py-0.5 rounded">Members</span>}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">×</button>
        </div>

        <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Stat label="Buy Price" value={formatGp(item.buyPrice)} />
          <Stat label="Sell Price" value={formatGp(item.sellPrice)} />
          <Stat label="GE Tax" value={formatGp(item.tax)} dim />
          <Stat label="Profit/flip" value={formatGp(item.profit)} highlight />
          <Stat label="ROI" value={formatRoi(item.roi)} highlight />
          <Stat label="Buy Limit" value={item.buyLimit.toLocaleString()} />
          <Stat label="Profit/Limit" value={formatGp(item.profitPerLimit)} gold />
          <Stat label="Est. Daily GP" value={formatGp(item.estimatedDailyProfit)} gold />
        </div>

        <div className="px-6 pb-6">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">90-Day Price History</h3>
          {loading ? (
            <div className="h-48 flex items-center justify-center text-gray-500">Loading chart...</div>
          ) : chartData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-gray-500">No historical data available.</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="highGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="lowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34d399" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                  tickLine={false}
                  tickFormatter={(v) => formatGp(v)}
                />
                <Tooltip
                  contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8 }}
                  labelStyle={{ color: '#9ca3af' }}
                  formatter={(v: number, name: string) => [formatGp(v), name === 'high' ? 'Sell Price' : 'Buy Price']}
                />
                <Area type="monotone" dataKey="high" stroke="#f59e0b" fill="url(#highGrad)" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="low" stroke="#34d399" fill="url(#lowGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="px-6 pb-6">
          <a
            href={`https://prices.runescape.wiki/osrs/item/${item.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gold-400 hover:text-gold-300 text-sm underline"
          >
            View on OSRS Wiki →
          </a>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, highlight, gold, dim }: { label: string; value: string; highlight?: boolean; gold?: boolean; dim?: boolean }) {
  return (
    <div className="bg-osrs-bg rounded-lg p-3">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className={`text-base font-semibold ${highlight ? 'text-green-400' : gold ? 'text-gold-400' : dim ? 'text-red-400' : 'text-white'}`}>
        {value}
      </div>
    </div>
  )
}
