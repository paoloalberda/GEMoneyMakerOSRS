export interface ItemMapping {
  id: number
  name: string
  examine: string
  members: boolean
  lowalch: number
  highalch: number
  limit: number
  value: number
  icon: string
}

export interface PriceData {
  high: number | null
  highTime: number | null
  low: number | null
  lowTime: number | null
}

export interface VolumeData {
  avgHighPrice: number | null
  avgLowPrice: number | null
  highPriceVolume: number
  lowPriceVolume: number
}

export interface FlipOpportunity {
  id: number
  name: string
  icon: string
  buyPrice: number
  sellPrice: number
  margin: number
  tax: number
  profit: number
  roi: number
  buyLimit: number
  dailyVolume: number
  profitPerLimit: number
  estimatedDailyProfit: number
  members: boolean
  highalch: number
}

export type SortKey = keyof Pick<
  FlipOpportunity,
  'profit' | 'roi' | 'estimatedDailyProfit' | 'profitPerLimit' | 'dailyVolume' | 'buyPrice'
>

export type Tab = 'flippers' | 'longterm' | 'calculator' | 'predictions'
