import type { ItemMapping, PriceData, VolumeData } from '../types'

const BASE = '/api/osrs'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) throw new Error(`OSRS API error: ${res.status}`)
  return res.json()
}

export async function fetchMapping(): Promise<ItemMapping[]> {
  return get<ItemMapping[]>('/mapping')
}

export async function fetchLatestPrices(): Promise<Record<string, PriceData>> {
  const data = await get<{ data: Record<string, PriceData> }>('/latest')
  return data.data
}

export async function fetchHourlyVolumes(): Promise<Record<string, VolumeData>> {
  const data = await get<{ data: Record<string, VolumeData> }>('/1h')
  return data.data
}

export interface TimeseriesPoint {
  timestamp: number
  avgHighPrice: number
  avgLowPrice: number
  highPriceVolume: number
  lowPriceVolume: number
}

export async function fetchTimeseries(
  itemId: number,
  timestep: '5m' | '1h' | '6h' | '24h' = '24h'
): Promise<TimeseriesPoint[]> {
  const data = await get<{ data: TimeseriesPoint[] }>(`/timeseries?timestep=${timestep}&id=${itemId}`)
  return data.data
}
