const API_URL = __API_URL__;
export const assetUrl = (path) => typeof path === "string" && path.startsWith("/uploads/")
  ? new URL(path, API_URL).toString()
  : path;

export async function api(path, options = {}) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export async function uploadImage(path, file) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": file.type,
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: file
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Upload failed (${response.status}).`);
  return data;
}

export async function downloadFile(path) {
  const token = localStorage.getItem("kroya_token");
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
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
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? `File request failed (${response.status}).`);
  }
  return URL.createObjectURL(await response.blob());
}

export function cashewImage(product = {}) {
  if (product.images?.[0]) return assetUrl(product.images[0]);
  if (product.image) return assetUrl(product.image);
  const imageBySlug = {
    "kampong-thom-raw-cashews": "cashew-raw-closeup.jpg",
    "honey-roasted-cashews": "cashew-honey.jpg",
    "sea-salt-cashews": "cashew-salted.jpg",
    "creamy-cashew-butter": "cashew-butter.jpg",
    "crunchy-cashew-butter": "cashew-butter-creamy.jpg",
    "cambodian-gift-box": "cashew-box.jpg",
    "chocolate-cashew-butter": "cashew-cacao.jpg",
    "family-snack-box": "cashew-family.jpg"
  };
  const image = imageBySlug[product.slug] ?? (
    product.category === "Cashew Butter" ? "cashew-butter.jpg" :
      product.category === "Gift Sets" ? "cashew-gift.jpg" : "cashew-raw-bowl.jpg"
  );
  return `/images/${image}`;
}
