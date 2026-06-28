import { useState, useMemo } from 'react'
import type { FlipOpportunity } from '../types'
import { formatGp, formatRoi } from '../utils/calculations'

interface Props {
  items: FlipOpportunity[]
}

export default function InvestmentCalculator({ items }: Props) {
  const [budgetM, setBudgetM] = useState(50)
  const [riskProfile, setRiskProfile] = useState<'safe' | 'balanced' | 'aggressive'>('balanced')

  const budgetGp = budgetM * 1_000_000

  const picks = useMemo(() => {
    const affordable = items.filter((i) => i.buyPrice <= budgetGp * 0.5)

    const scored = affordable.map((item) => {
      const volumeScore = Math.min(item.dailyVolume / 10000, 1)
      const roiScore = Math.min(item.roi / 10, 1)
      const profitScore = Math.min(item.estimatedDailyProfit / 5_000_000, 1)

      let score: number
      if (riskProfile === 'safe') {
        score = volumeScore * 0.5 + profitScore * 0.3 + roiScore * 0.2
      } else if (riskProfile === 'balanced') {
        score = volumeScore * 0.3 + profitScore * 0.4 + roiScore * 0.3
      } else {
        score = volumeScore * 0.1 + profitScore * 0.3 + roiScore * 0.6
      }

      const canBuy = Math.floor(Math.min(budgetGp * 0.25, item.buyPrice * item.buyLimit) / item.buyPrice)
      const dailyProfit = item.profit * canBuy * 6

      return { ...item, score, canBuy, dailyProfit }
    })

    return scored.sort((a, b) => b.score - a.score).slice(0, 5)
  }, [items, budgetGp, riskProfile])

  const totalDailyProfit = picks.reduce((sum, p) => sum + p.dailyProfit, 0)

  return (
    <div className="space-y-6">
      <div className="bg-osrs-surface border border-osrs-border rounded-xl p-6">
        <h2 className="text-lg font-bold text-white mb-4">Investment Calculator</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm text-gray-400 mb-2">
              Budget: <span className="text-gold-400 font-semibold">{formatGp(budgetM * 1_000_000)}</span>
            </label>
            <input
              type="range"
              min={1}
              max={500}
              value={budgetM}
              onChange={(e) => setBudgetM(Number(e.target.value))}
              className="w-full accent-yellow-500"
            />
            <div className="flex justify-between text-xs text-gray-600 mt-1">
              <span>1M</span><span>250M</span><span>500M</span>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">Risk Profile</label>
            <div className="flex gap-2">
              {(['safe', 'balanced', 'aggressive'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRiskProfile(r)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
                    riskProfile === r
                      ? r === 'safe'
                        ? 'bg-blue-600 text-white'
                        : r === 'balanced'
                        ? 'bg-yellow-600 text-white'
                        : 'bg-red-600 text-white'
                      : 'bg-osrs-bg border border-osrs-border text-gray-400 hover:border-gray-500'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-600 mt-2">
              {riskProfile === 'safe' && 'Prioritises high volume, liquid items. Lower ROI but reliable flips.'}
              {riskProfile === 'balanced' && 'Mix of volume and profit margin. Good for consistent daily income.'}
              {riskProfile === 'aggressive' && 'Highest ROI items. May have lower volume — flips can take longer.'}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-osrs-surface border border-gold-600/30 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-white">Recommended Portfolio</h3>
          <div className="text-right">
            <div className="text-xs text-gray-500">Estimated Daily Income</div>
            <div className="text-gold-400 font-bold text-xl">{formatGp(totalDailyProfit)}</div>
          </div>
        </div>

        <div className="space-y-3">
          {picks.map((item) => (
            <div key={item.id} className="bg-osrs-bg rounded-lg p-4 flex items-center gap-4">
              <img
                src={`https://oldschool.runescape.wiki/images/${item.icon.replace(/ /g, '_')}`}
                alt={item.name}
                className="w-8 h-8 object-contain flex-shrink-0"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
              <div className="flex-1 min-w-0">
                <div className="text-white font-medium truncate">{item.name}</div>
                <div className="text-xs text-gray-500">
                  Buy {item.canBuy.toLocaleString()} @ {formatGp(item.buyPrice)} · sell @ {formatGp(item.sellPrice)}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-green-400 font-semibold text-sm">{formatGp(item.profit)}/flip</div>
                <div className="text-xs text-gray-500">{formatRoi(item.roi)} ROI</div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-gold-400 font-semibold">{formatGp(item.dailyProfit)}</div>
                <div className="text-xs text-gray-500">est/day</div>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-600 mt-4">
          * Budget split evenly across 4 picks (25% each). Estimates assume 6 flips/day (4h GE limit resets). Actual results vary with market conditions.
        </p>
      </div>
    </div>
  )
}
