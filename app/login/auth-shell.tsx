import "@/app/bx/bx.css";
import "@/app/dashboard/app.css";
import Link from "next/link";
import { Split } from "@/app/bx/kit";

/** Sign-in, "new password" and Start free: the form low on the left, the
 *  picture beside it. A `tall` form reaches up over the picture on a phone, so
 *  the picture is darker there. */
export function AuthShell({ title, sub, tall, children }: { title: string; sub: string; tall?: boolean; children: React.ReactNode }) {
  return (
    <Split
      low
      mood={tall ? "set" : "sign"}
      photo="/bx/stage.webp"
      stage={
        <>
          <div className="huge">We make busy people less busy</div>
          <p className="cap2">Footfall takes your bookings on WhatsApp.</p>
        </>
      }
    >
      <h1>{title}</h1>
      <p className="lead">{sub}</p>
      {children}
      <p className="sm legal">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </p>
    </Split>
  );
}
