/* Typed API client using env base URL. Handles the standard error envelope.
   Dev B owns this. Called by hooks/components throughout the app.
*/

import type { ApiError, StocksResponse } from "@/types/api"

const API_BASE_URL =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_BASE_URL
    ? process.env.NEXT_PUBLIC_API_BASE_URL
    : "http://localhost:8000"

export class ApiErrorWithStatus extends Error {
  constructor(public status: number, public error: ApiError) {
    super(error.error.message)
    this.name = "ApiErrorWithStatus"
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body: ApiError = await response.json().catch(() => ({
      error: { code: "unknown", message: `Request failed with status ${response.status}` },
    }))
    throw new ApiErrorWithStatus(response.status, body)
  }
  return response.json()
}

export async function fetchStocks(): Promise<StocksResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/stocks`, { cache: "no-store" })
  return handleResponse<StocksResponse>(res)
}

export async function healthCheck(): Promise<{ status: string }> {
  const res = await fetch(`${API_BASE_URL}/api/v1/health`, { cache: "no-store" })
  return handleResponse<{ status: string }>(res)
}
