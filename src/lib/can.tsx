"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { bff } from "@/lib/api";
import type { Envelope } from "@/lib/types";

// What the signed-in user may call, as "METHOD /api/v1/path" strings. The screens use it only to hide the buttons
// a user cannot use; the API checks every request again.
type CanFn = (method: string, path: string) => boolean;

const Ctx = createContext<CanFn>(() => false);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [granted, setGranted] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    bff<Envelope<{ permissions: string[] }>>("auth/permissions", { signal: ctl.signal })
      .then((r) => setGranted(new Set(r.data.permissions)))
      .catch(() => {
        // If the list cannot be read nothing is granted: a button must never show up just because a lookup failed.
        // The reads of the screens do not depend on it.
        if (!ctl.signal.aborted) setGranted(new Set());
      });
    return () => ctl.abort();
  }, []);

  const can = useMemo<CanFn>(
    () => (method, path) => (granted ? granted.has(`${method} /api/v1/${path}`) : false),
    [granted],
  );
  return <Ctx.Provider value={can}>{children}</Ctx.Provider>;
}

// useCan returns can("POST", "units"): whether the user may call POST /api/v1/units. Paths use the route pattern,
// for example "users/:id" or "units/import".
export function useCan(): CanFn {
  return useContext(Ctx);
}
