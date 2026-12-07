"use client";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { openExternal, type ConfirmRequest } from "@/lib/host";
import {
  PROVIDER_NAMES,
  type RelayPromptState,
} from "@/lib/wallet-relay-client";
import styles from "./host-dialogs.module.css";

type Pending = ConfirmRequest & { resolve: (ok: boolean) => void };

/**
 * Dialogs that must work inside Telegram and Discord, where window.confirm is unreliable:
 * transaction review and the mobile-wallet approval prompt.
 */
export function HostDialogs() {
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [relay, setRelay] = useState<RelayPromptState | null>(null);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onConfirm = (e: Event) => {
      e.preventDefault();
      setConfirm((e as CustomEvent<Pending>).detail);
    };
    const onRelay = (e: Event) =>
      setRelay((e as CustomEvent<RelayPromptState | null>).detail);
    addEventListener("sophia-confirm", onConfirm);
    addEventListener("sophia-wallet-relay", onRelay);
    return () => {
      removeEventListener("sophia-confirm", onConfirm);
      removeEventListener("sophia-wallet-relay", onRelay);
    };
  }, []);

  useEffect(() => {
    if (confirm || relay) primary.current?.focus();
  }, [confirm, relay]);

  const close = (ok: boolean) => {
    confirm?.resolve(ok);
    setConfirm(null);
  };
  const cancelRelay = () => {
    dispatchEvent(new Event("sophia-wallet-relay-cancel"));
    setRelay(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirm) close(false);
      else if (relay) cancelRelay();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  if (confirm)
    return (
      <div className={styles.scrim}>
        <div
          className={styles.sheet}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="host-confirm-title"
          aria-describedby="host-confirm-body"
        >
          <h2 id="host-confirm-title">{confirm.title}</h2>
          <p id="host-confirm-body" className={styles.body}>
            {confirm.body}
          </p>
          <div className={styles.actions}>
            <button className="button secondary" onClick={() => close(false)}>
              {confirm.cancelLabel || "Cancel"}
            </button>
            <button
              ref={primary}
              className="button"
              onClick={() => close(true)}
            >
              {confirm.confirmLabel || "Continue"}
            </button>
          </div>
        </div>
      </div>
    );

  if (relay) {
    const name = PROVIDER_NAMES[relay.provider];
    const qr = `data:image/svg+xml;utf8,${encodeURIComponent(relay.qr)}`;
    return (
      <div className={styles.scrim}>
        <div
          className={styles.sheet}
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-relay-title"
        >
          <h2 id="host-relay-title">{relay.title}</h2>
          <p className={styles.body}>{relay.body}</p>
          {relay.handheld ? (
            <button
              ref={primary}
              className={`button full ${styles.open}`}
              onClick={() => openExternal(relay.url)}
            >
              Open {name}
            </button>
          ) : (
            <figure className={styles.qr}>
              <img src={qr} alt={`QR code that opens this request in ${name}`} />
              <figcaption>
                Scan with your phone’s camera, then approve in {name}.
              </figcaption>
            </figure>
          )}
          <p className={styles.waiting} role="status">
            <LoaderCircle size={15} className="spin" aria-hidden="true" />
            Waiting for {name}. Come back here after you approve.
          </p>
          <div className={styles.actions}>
            {!relay.handheld && (
              <button
                className="button secondary"
                onClick={() => openExternal(relay.url)}
              >
                Open on this device
              </button>
            )}
            <button
              ref={relay.handheld ? undefined : primary}
              className="button secondary"
              onClick={cancelRelay}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }
  return null;
}
