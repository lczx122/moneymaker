/** Shared shapes between the API routes and the client. */

export interface Quote {
  /** Symbol as the user entered it, upper-cased (e.g. "AAPL"). */
  symbol: string;
  name?: string;
  /** Trading date of the price, YYYY-MM-DD. */
  date?: string;
  time?: string;
  open?: number;
  high?: number;
  low?: number;
  /** Last traded price. Undefined when the feed has no data for the symbol. */
  price?: number;
  volume?: number;
  /** True when this quote is generated sample data (market feed unreachable). */
  demo?: boolean;
}

export interface HistoryPoint {
  date: string;
  close: number;
}

export interface HistoryResponse {
  symbol: string;
  points: HistoryPoint[];
  demo?: boolean;
}
