"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Sheet, useSay, Oops } from "@/app/bx/kit";
import { useAlerts } from "@/lib/alerts";
import { ago } from "./day";

export const PUSH_WORDS: Record<string, string> = {
  unsupported: "This browser can’t show notifications. You’ll still see alerts here while Footfall is open.",
  unavailable: "Notifications aren’t set up on our side yet. You’ll still see alerts here while Footfall is open.",
  denied: "Notifications are blocked for this site. Allow them in your browser’s site settings, then reload.",
  off: "Get a notification for every new booking, change and cancellation, even when this page is closed.",
  on: "On for this browser. Your phone gets them from the Footfall app.",
  busy: "Turning on…",
  checking: "Checking…",
};

/** Turn notifications on or off for this browser. */
export function PushControls() {
  const { push, pushError, enablePush, disablePush, sendTest } = useAlerts();
  const say = useSay();
  return (
    <>
      <p className="m">{PUSH_WORDS[push]}</p>
      {(push === "on" || push === "off" || push === "busy") && (
        <div className="ac" style={{ marginTop: 14 }}>
          {push === "on" ? (
            <>
              <button type="button" className="btn o s" onClick={async () => say(await sendTest())}>
                Send a test
              </button>
              <button type="button" className="btn o s" onClick={disablePush}>
                Turn off here
              </button>
            </>
          ) : (
            <button type="button" className="btn s" disabled={push === "busy"} onClick={enablePush}>
              Turn on notifications
            </button>
          )}
        </div>
      )}
      {pushError && <Oops>{pushError}</Oops>}
    </>
  );
}

export function AlertsSheet({ onClose }: { onClose: () => void }) {
  const { alerts, markRead, push, urlFor } = useAlerts();
  const router = useRouter();
  useEffect(markRead, [markRead]);
  return (
    <Sheet title="Alerts" onClose={onClose}>
      {alerts.length === 0 ? (
        <p className="m">Nothing yet. New bookings, moves and cancellations show up here.</p>
      ) : (
        <div className="cv rows">
          {alerts.slice(0, 15).map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                onClose();
                router.push(urlFor(a.kind));
              }}
            >
              <span className="grow">
                <b>{a.title}</b>
                {a.detail && (
                  <>
                    <br />
                    <span className="sm">{a.detail.replace(/ (?=[ap]m\b)/g, "\u00a0")}</span>
                  </>
                )}
              </span>
              <span className="sm n">{ago(a.created_at)}</span>
            </button>
          ))}
        </div>
      )}
      {push !== "checking" && (
        <div className="cv pad" style={{ marginTop: 14 }}>
          <PushControls />
        </div>
      )}
    </Sheet>
  );
}
