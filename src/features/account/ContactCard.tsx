"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, bff } from "@/lib/api";
import { cleanCode, type OtpChannel } from "@/lib/otp";
import type { Envelope, User } from "@/lib/types";
import { ruleText, useI18n } from "@/i18n/provider";
import styles from "./ContactCard.module.css";
import { Dialog } from "@/components/ui/Dialog/Dialog";

// E-mail address and WhatsApp number of the signed-in user. Both receive one-time codes. Changing one needs a code
// sent to the NEW address or number, so only its owner can attach it to the account.
export function ContactCard() {
  const { t } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [changing, setChanging] = useState<OtpChannel | null>(null);

  const load = useCallback(() => {
    bff<Envelope<User>>("auth/profile")
      .then((r) => setUser(r.data))
      .catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  if (!user) return null;
  return (
    <section className={styles["contact-card"]} aria-labelledby="contact-title">
      <h2 id="contact-title">{t("contact.title")}</h2>
      <p className="muted">{t("contact.help")}</p>
      <dl className={styles["contact-list"]}>
        <dt className="muted">{t("users.email")}</dt>
        <dd className="mono">
          {user.email}
        </dd>
        <dd>
          <button type="button" className="btn btn-sm" onClick={() => setChanging("email")}>
            {t("contact.change")}
          </button>
        </dd>
        <dt className="muted">{t("users.phone")}</dt>
        <dd className="mono">
          {user.phone ? user.phone : t("contact.none")}
        </dd>
        <dd>
          <button type="button" className="btn btn-sm" onClick={() => setChanging("whatsapp")}>
            {user.phone ? t("contact.change") : t("contact.add")}
          </button>
        </dd>
      </dl>
      {changing && (
        <ContactDialog
          channel={changing}
          onClose={() => setChanging(null)}
          onDone={() => {
            load();
            window.dispatchEvent(new Event("tc:profile-changed"));
          }}
        />
      )}
    </section>
  );
}

function ContactDialog({ channel, onClose, onDone }: { channel: OtpChannel; onClose: () => void; onDone: () => void }) {
  const { t, errorText } = useI18n();
  const [contact, setContact] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  function fail(err: unknown) {
    setError(errorText(err));
    if (err instanceof ApiError) {
      const m: Record<string, string> = {};
      for (const d of err.details) m[d.field] = ruleText(t, d.rule);
      setFields(m);
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setFields({});
    try {
      await bff("auth/account/contact/otp", { method: "POST", body: JSON.stringify({ channel, contact: contact.trim() }) });
      setSent(true);
    } catch (err) {
      fail(err);
    } finally {
      setPending(false);
    }
  }

  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = cleanCode(String(new FormData(e.currentTarget).get("code") ?? ""));
    setPending(true);
    setError(null);
    setFields({});
    try {
      await bff("auth/account/contact", { method: "PUT", body: JSON.stringify({ channel, contact: contact.trim(), code }) });
      setDone(true);
      onDone();
    } catch (err) {
      fail(err);
    } finally {
      setPending(false);
    }
  }

  const title = channel === "email" ? t("contact.titleEmail") : t("contact.titlePhone");
  return (
    <Dialog open onClose={onClose} title={title}>
      {done ? (
        <>
          <div className="alert alert-ok" role="status">
            {t("contact.done")}
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" onClick={onClose}>
              {t("form.close")}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={sent ? confirm : send} className={styles["form"]}>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <div className="field">
            <label htmlFor="contact-new">{channel === "email" ? t("contact.newEmail") : t("contact.newPhone")}</label>
            <input
              id="contact-new"
              className="input"
              type={channel === "email" ? "email" : "tel"}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              readOnly={sent}
              required
              maxLength={254}
              autoComplete="off"
              aria-invalid={fields.contact ? true : undefined}
              aria-describedby={fields.contact ? "contact-new-err" : channel === "whatsapp" ? "contact-new-help" : undefined}
            />
            {channel === "whatsapp" && !fields.contact && (
              <span id="contact-new-help" className="muted">
                {t("contact.phoneHelp")}
              </span>
            )}
            {fields.contact && (
              <span id="contact-new-err" className="field-error">
                {fields.contact}
              </span>
            )}
          </div>
          {sent && (
            <div className="field">
              <label htmlFor="contact-code">{t("otp.code")}</label>
              <input id="contact-code" name="code" className="input mono" required inputMode="numeric" autoComplete="one-time-code" maxLength={12} aria-invalid={fields.code ? true : undefined} aria-describedby="contact-code-help" />
              <span id="contact-code-help" className={fields.code ? "field-error" : "muted"}>
                {fields.code ?? t("contact.codeHelp")}
              </span>
            </div>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={onClose}>
              {t("form.cancel")}
            </button>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? t("form.saving") : sent ? t("contact.confirm") : t("otp.send")}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
