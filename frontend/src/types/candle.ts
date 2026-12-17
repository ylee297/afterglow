export type Emotion =
  | 'peace'
  | 'hope'
  | 'love'
  | 'comfort'
  | 'remembrance'
  | 'healing'
  | 'gratitude'

export const EMOTIONS: readonly Emotion[] = [
  'peace',
  'hope',
  'love',
  'comfort',
  'remembrance',
  'healing',
  'gratitude',
]

/** Slim record used to render the lake. Times are epoch milliseconds. */
export interface CandleSummary {
  id: string
  x: number
  y: number
  emotion: Emotion
  createdAt: number
  expiresAt: number
  supportCount: number
}

/** Full record, fetched only when a candle is opened. */
export interface CandleDetail extends CandleSummary {
  content: string
  mine: boolean
  supportedByMe: boolean
  preserveAsStar: boolean
}
