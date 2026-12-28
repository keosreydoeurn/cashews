const API_URL = "/api";
const apiUrl = (path) => `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const assetUrl = (path) => path;

export function asArray(value, ...keys) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];

  for (const key of [...keys, "data", "items"]) {
    const candidate = value[key];
    if (Array.isArray(candidate)) return candidate;
    if (candidate && typeof candidate === "object") {
      for (const nestedKey of keys) {
        if (Array.isArray(candidate[nestedKey])) return candidate[nestedKey];
      }
    }
  }
  return [];
}

async function readApiJson(response, label = "API") {
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error(`${label} returned an unexpected response (${response.status}). Check the Vercel /api routing.`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${label} returned invalid JSON (${response.status}).`);
  }
}

export async function api(path, options = {}) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(apiUrl(path), {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (response.status === 204) return null;
  const data = await readApiJson(response);
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export async function uploadImage(path, file) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers: {
      "Content-Type": file.type,
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: file
  });
  const data = await readApiJson(response, "Upload API");
  if (!response.ok) throw new Error(data.error ?? `Upload failed (${response.status}).`);
  return data;
}

export async function downloadFile(path) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(apiUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const data = await readApiJson(response, "Download API");
    throw new Error(data.error ?? `Download failed (${response.status}).`);
  }
  const blob = await response.blob();
  const filename = response.headers.get("Content-Disposition")?.match(/filename="([a-zA-Z0-9._-]+)"/)?.[1] ?? "kroya-report.csv";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function fetchFileUrl(path) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(apiUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const data = await readApiJson(response, "File API");
    throw new Error(data.error ?? `File request failed (${response.status}).`);
  }
  return URL.createObjectURL(await response.blob());
}
