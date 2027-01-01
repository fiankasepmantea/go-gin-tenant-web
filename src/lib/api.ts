// Browser-side client for the same-origin proxy (src/app/api/bff). It never handles tokens.
import type { Envelope, ErrorEnvelope, FieldDetail, TenantInfo } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldDetail[] = [],
    readonly requestId?: string,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let env: Partial<ErrorEnvelope> | null = null;
  try {
    env = (await res.json()) as Partial<ErrorEnvelope>;
  } catch {
    /* not JSON */
  }
  const retry = Number(res.headers.get("retry-after"));
  return new ApiError(
    res.status,
    env?.error?.code ?? "internal_error",
    env?.error?.message ?? res.statusText,
    env?.error?.details ?? [],
    res.headers.get("x-request-id") ?? undefined,
    Number.isFinite(retry) && retry > 0 ? retry : undefined,
  );
}

function redirectToLogin(notice?: string): void {
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    window.location.assign(notice ? `/login?notice=${notice}` : "/login");
  }
}

// A suspended tenant (or one whose contract ended) is refused on every request, even with a token that has not
// expired: end the session and go back to the login, which says why.
async function leaveSuspended(err: ApiError): Promise<ApiError> {
  if (err.status === 403 && err.code === "tenant_suspended") {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    redirectToLogin("suspended");
  }
  return err;
}

// Calls the Go API through the proxy and returns the parsed JSON body (undefined for 204).
// A JSON string body gets a JSON content type; FormData is sent as it is so the browser adds the boundary.
export async function bff<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  const res = await fetch(`/api/bff/${path}`, { ...init, headers, credentials: "same-origin", cache: "no-store" });
  if (res.status === 401) {
    redirectToLogin();
    throw await parseError(res);
  }
  if (!res.ok) throw await leaveSuspended(await parseError(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function bffBlob(path: string): Promise<Blob> {
  const res = await fetch(`/api/bff/${path}`, { credentials: "same-origin", cache: "no-store" });
  if (res.status === 401) redirectToLogin();
  if (!res.ok) throw await leaveSuspended(await parseError(res));
  return res.blob();
}

// The login route is not under /api/bff because it has no session yet.
export async function login(tenantCode: string, username: string, password: string): Promise<void> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tenant_code: tenantCode, username, password }),
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) throw await parseError(res);
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
}

// Forgot and reset password need no session, so they go to their own routes, like login. The API answers forgot
// with 202 whether or not the account exists, so a success here says nothing about the account.
async function postPublic(path: string, body: unknown): Promise<void> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) throw await parseError(res);
}

export function forgotPassword(tenantCode: string, identifier: string): Promise<void> {
  return postPublic("/api/auth/password/forgot", { tenant_code: tenantCode, identifier });
}

// Forgot password with a one-time code, sent by e-mail or WhatsApp.
export function requestPasswordOtp(tenantCode: string, identifier: string, channel: string): Promise<void> {
  return postPublic("/api/auth/password/otp/request", { tenant_code: tenantCode, identifier, channel });
}

export function resetPasswordWithOtp(tenantCode: string, identifier: string, code: string, newPassword: string): Promise<void> {
  return postPublic("/api/auth/password/otp/reset", { tenant_code: tenantCode, identifier, code, new_password: newPassword });
}

// Whether the link of the e-mail can still be used. Rejects with an ApiError (400 invalid_request) when it cannot.
export function checkResetToken(token: string): Promise<void> {
  return postPublic("/api/auth/password/reset/check", { token });
}

export function resetPassword(token: string, newPassword: string): Promise<void> {
  return postPublic("/api/auth/password/reset", { token, new_password: newPassword });
}

// The picture of a user. The browser can show it with a plain <img>: the proxy adds the token. The file id in the
// address changes with every new picture, so the browser never shows an old one.
export function avatarSrc(userId: string, fileId: string): string {
  return `/api/bff/auth/users/${encodeURIComponent(userId)}/avatar?v=${encodeURIComponent(fileId)}`;
}

export async function uploadAvatar(userId: string, file: Blob, name = "avatar.webp"): Promise<void> {
  const body = new FormData();
  body.append("file", file, name);
  await bff(`users/${userId}/avatar`, { method: "PUT", body });
}

// The logo of a tenant is public (the login page shows it before sign-in). `version` changes when it is replaced,
// so the browser never keeps showing the old one.
export function logoSrc(code: string, version?: string): string {
  return `/api/tenant-logo?code=${encodeURIComponent(code)}${version ? `&v=${encodeURIComponent(version)}` : ""}`;
}

export async function uploadLogo(file: Blob, name = "logo.webp"): Promise<Envelope<TenantInfo>> {
  const body = new FormData();
  body.append("file", file, name);
  return bff<Envelope<TenantInfo>>("tenant/logo", { method: "PUT", body });
}

export async function removeLogo(): Promise<Envelope<TenantInfo>> {
  return bff<Envelope<TenantInfo>>("tenant/logo", { method: "DELETE" });
}

export async function removeAvatar(userId: string): Promise<void> {
  await bff(`users/${userId}/avatar`, { method: "DELETE" });
}

// Calls the operator API through its own proxy (src/app/api/operator). The operator key is in an httpOnly cookie; a
// 401 means it is missing or was rotated, so the console asks for it again.
export async function operatorApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/json");
  const res = await fetch(`/api/operator/${path}`, { ...init, headers, credentials: "same-origin", cache: "no-store" });
  if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/operator/login")) {
    window.location.assign("/operator/login");
  }
  if (!res.ok) throw await parseError(res);
  return (await res.json()) as T;
}

export async function operatorLogin(key: string): Promise<void> {
  const res = await fetch("/api/operator/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key }),
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) throw await parseError(res);
}

export async function operatorLogout(): Promise<void> {
  await fetch("/api/operator/logout", { method: "POST", credentials: "same-origin" });
}
