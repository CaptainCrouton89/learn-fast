/**
 * SWR Fetcher Utility
 *
 * Shared fetcher function for SWR hooks with proper error handling.
 */

export class FetchError extends Error {
  info: unknown;
  status: number;

  constructor(message: string, status: number, info?: unknown) {
    super(message);
    this.name = 'FetchError';
    this.status = status;
    this.info = info;
  }
}

/**
 * Generic fetcher for SWR that handles API responses with { data, error } format
 */
export async function fetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    let errorInfo: unknown;
    try {
      errorInfo = await response.json();
    } catch {
      errorInfo = { message: 'Failed to fetch data' };
    }

    throw new FetchError(
      'An error occurred while fetching the data.',
      response.status,
      errorInfo
    );
  }

  const json = await response.json();

  // Handle API responses that wrap data in { data: T } format
  if (json && typeof json === 'object' && 'data' in json) {
    return json.data as T;
  }

  return json as T;
}

/**
 * Fetcher for endpoints that return data directly (not wrapped in { data })
 */
export async function rawFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    let errorInfo: unknown;
    try {
      errorInfo = await response.json();
    } catch {
      errorInfo = { message: 'Failed to fetch data' };
    }

    throw new FetchError(
      'An error occurred while fetching the data.',
      response.status,
      errorInfo
    );
  }

  return response.json();
}
