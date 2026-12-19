export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

/**
 * Helper centralizado para peticiones al backend.
 * Adjunta automáticamente el token JWT desde localStorage si existe.
 */
export async function apiFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers || {});

  if (
    !headers.has("Content-Type") &&
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (
    typeof window !== "undefined" &&
    response.status === 403 &&
    !endpoint.includes("/auth/login") &&
    !endpoint.includes("/solicitudes?estado=Pendiente")
  ) {
    try {
      const cloned = response.clone();
      const data = await cloned.json().catch(() => null);
      const msg =
        data?.message ||
        data?.error ||
        "No tienes permiso para realizar esta acción.";
      window.__showAlertModal?.({
        type: "permission",
        title: "Sin permiso para realizar esta acción",
        message: msg,
      });
    } catch {
      window.__showAlertModal?.({
        type: "permission",
        title: "Sin permiso para realizar esta acción",
        message: "No tienes permiso para realizar esta acción.",
      });
    }
  }

  return response;
}
