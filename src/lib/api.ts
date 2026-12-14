export interface ApiErrorPayload {
  ok?: false;
  error?: string;
  message?: string;
}

/** Parse API responses without masking HTML proxy/404 pages as JSON syntax errors. */
export async function readApiJson<T>(response: Response, action: string): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  const bodyText = await response.text();

  if (!contentType.toLowerCase().includes('application/json')) {
    const preview = bodyText.replace(/\s+/g, ' ').trim().slice(0, 180);
    throw new Error(
      `${action} expected JSON but received ${contentType || 'an unknown content type'} ` +
      `(HTTP ${response.status}). Check the backend route and proxy configuration. ` +
      (preview ? `Response: ${preview}` : '')
    );
  }

  let parsed: T;
  try {
    parsed = JSON.parse(bodyText) as T;
  } catch {
    throw new Error(`${action} returned invalid JSON (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const payload = parsed as ApiErrorPayload;
    throw new Error(payload.error || payload.message || `${action} failed (HTTP ${response.status}).`);
  }

  return parsed;
}
