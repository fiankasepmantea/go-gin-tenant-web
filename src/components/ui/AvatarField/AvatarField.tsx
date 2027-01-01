"use client";

import { useEffect, useRef, useState } from "react";
import { shrinkImage } from "@/lib/image";
import { useI18n } from "@/i18n/provider";
import { Avatar } from "@/components/ui/Avatar/Avatar";

// Choose a picture for a user. `current` is the picture the user has now (edit) and `onRemove` is given when it
// can be removed right away (edit). The chosen file is handed to the parent, which sends it with the form (add)
// or at once (`onChoose` decides). The picture is made small first (see shrinkImage).
export function AvatarField({
  userId,
  name,
  current,
  busy,
  onChoose,
  onRemove,
}: {
  userId: string;
  name: string;
  current?: string | null;
  busy?: boolean;
  onChoose: (file: { blob: Blob; name: string }) => void;
  onRemove?: () => void;
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError(t("avatar.notImage"));
      return;
    }
    const small = await shrinkImage(file);
    setPreview(URL.createObjectURL(small.blob));
    onChoose(small);
  }

  return (
    <div className="avatar-field">
      {preview ? (
        <span className="avatar avatar-lg" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
          <img src={preview} alt="" width={96} height={96} />
        </span>
      ) : (
        <Avatar userId={userId} name={name} fileId={current} size="lg" />
      )}
      <div className="avatar-actions">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          hidden
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = ""; // the same file can be chosen again
          }}
        />
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => input.current?.click()}>
          {current || preview ? t("avatar.change") : t("avatar.choose")}
        </button>
        {onRemove && current && !preview && (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onRemove}>
            {t("avatar.remove")}
          </button>
        )}
        <span className="muted">{t("avatar.help")}</span>
        {error && (
          <span className="field-error" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
