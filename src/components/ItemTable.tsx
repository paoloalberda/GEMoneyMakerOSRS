import { useState } from 'react'
import type { FlipOpportunity, SortKey } from '../types'
import { formatGp, formatRoi } from '../utils/calculations'
import ItemDetailModal from './ItemDetailModal'

interface Props {
  items: FlipOpportunity[]
  defaultSort: SortKey
  budgetGp: number
}

const COLUMNS: { key: SortKey; label: string; tip: string }[] = [
  { key: 'buyPrice', label: 'Buy Price', tip: 'Instant buy price' },
  { key: 'profit', label: 'Profit/flip', tip: 'Profit per single item after GE tax' },
  { key: 'roi', label: 'ROI %', tip: 'Return on investment per flip' },
  { key: 'profitPerLimit', label: 'Profit/limit', tip: 'Profit if you fill your full buy limit' },
  { key: 'estimatedDailyProfit', label: 'Est. Daily GP', tip: 'Estimated GP/day based on volume and buy limit (6 flips/day)' },
  { key: 'dailyVolume', label: 'Daily Volume', tip: 'Total items traded per day' },
]

export default function ItemTable({ items, defaultSort, budgetGp }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>(defaultSort)
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [page, setPage] = useState(0)
  const [selectedItem, setSelectedItem] = useState<FlipOpportunity | null>(null)
  const PAGE_SIZE = 25

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
    setPage(0)
  }

  const sorted = [...items].sort((a, b) => {
    const diff = a[sortKey] - b[sortKey]
    return sortDir === 'desc' ? -diff : diff
  })

  const affordable = sorted.filter((i) => i.buyPrice <= budgetGp)
  const paged = affordable.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const totalPages = Math.ceil(affordable.length / PAGE_SIZE)

  function roiColor(roi: number) {
    if (roi >= 5) return 'text-green-400'
    if (roi >= 2) return 'text-yellow-400'
    return 'text-orange-400'
  }

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-osrs-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-osrs-border bg-osrs-surface text-left">
              <th className="px-4 py-3 text-gray-400 font-medium">Item</th>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-gray-400 font-medium cursor-pointer select-none hover:text-gold-400 transition-colors"
                  title={col.tip}
                  onClick={() => handleSort(col.key)}
                >
                  <span className="flex items-center gap-1">
                    {col.label}
                    {sortKey === col.key && (
                      <span className="text-gold-400">{sortDir === 'desc' ? '↓' : '↑'}</span>
                    )}
                  </span>
                </th>
              ))}
              <th className="px-4 py-3 text-gray-400 font-medium">Limit</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((item, i) => (
              <tr
                key={item.id}
                className={`border-b border-osrs-border cursor-pointer transition-colors hover:bg-osrs-surface ${
                  i % 2 === 0 ? 'bg-osrs-card' : 'bg-osrs-bg'
                }`}
                onClick={() => setSelectedItem(item)}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={`https://oldschool.runescape.wiki/images/${item.icon.replace(/ /g, '_')}`}
                      alt={item.name}
                      className="w-6 h-6 object-contain"
                      onError={(e) => {
                        ;(e.target as HTMLImageElement).style.display = 'none'
                      }}
                    />
                    <span className="text-white font-medium">{item.name}</span>
                    {item.members && (
                      <span className="text-xs text-yellow-600 bg-yellow-600/10 px-1 rounded">P2P</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-gray-300">{formatGp(item.buyPrice)}</td>
                <td className="px-4 py-3 text-green-400 font-semibold">{formatGp(item.profit)}</td>
                <td className={`px-4 py-3 font-semibold ${roiColor(item.roi)}`}>{formatRoi(item.roi)}</td>
                <td className="px-4 py-3 text-gold-400 font-semibold">{formatGp(item.profitPerLimit)}</td>
                <td className="px-4 py-3 text-gold-300">{formatGp(item.estimatedDailyProfit)}</td>
                <td className="px-4 py-3 text-gray-400">{item.dailyVolume.toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-400">{item.buyLimit.toLocaleString()}</td>
              </tr>
            ))}
            {paged.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                  No items match your current budget filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm text-gray-400">
          <span>
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, affordable.length)} of {affordable.length} items
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded border border-osrs-border hover:border-gold-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              ← Prev
            </button>
            <button
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded border border-osrs-border hover:border-gold-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {selectedItem && (
        <ItemDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
    </div>
  )
}
