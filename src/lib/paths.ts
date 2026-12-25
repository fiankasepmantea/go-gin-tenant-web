// Pages that can be opened without a session. Everything else sends the visitor to /login first.
const PUBLIC_PAGES = ["/login", "/forgot-password", "/reset-password"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PAGES.some((p) => pathname === p || pathname === `${p}/`);
}

// The operator console (/operator) is for the person who runs the installation, not for the people of a tenant. It
// has its own gate: the operator key cookie instead of the session cookies.
export function isOperatorPath(pathname: string): boolean {
  return pathname === "/operator" || pathname.startsWith("/operator/");
}

export function isOperatorLogin(pathname: string): boolean {
  return pathname === "/operator/login" || pathname === "/operator/login/";
}
