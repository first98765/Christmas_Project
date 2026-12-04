export async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  if (!response.ok) {
    let message = "Request failed";
    try { message = (await response.json()).message || message; } catch {}
    throw new Error(message);
  }
  return response.json();
}
