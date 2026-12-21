"use client";

import { useState } from "react";
import { avatarSrc } from "@/lib/api";
import { initials } from "@/lib/image";

// The picture of a user, or the initials when there is none (or it cannot be loaded). Decorative: the name is
// always written next to it, so it has no alt text of its own.
export function Avatar({
  userId,
  name,
  fileId,
  size = "md",
}: {
  userId: string;
  name: string;
  fileId?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = fileId && failed !== fileId ? avatarSrc(userId, fileId) : null;
  return (
    <span className={`avatar avatar-${size}`} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- same-origin picture behind the proxy, already small
        <img src={src} alt="" width={96} height={96} loading="lazy" onError={() => setFailed(fileId ?? null)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}
