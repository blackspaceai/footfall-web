import "@/app/bx/bx.css";
import "@/app/dashboard/app.css";
import Link from "next/link";
import { Split } from "@/app/bx/kit";

/** Sign-in and "new password": the form low on the left, the picture beside it. */
export function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <Split
      low
      mood="sign"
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
