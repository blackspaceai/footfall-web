import "../dashboard.css";
import Link from "next/link";

/* BlackSpace's own page, not a customer's: it keeps the older, plainer look. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="db">
      <main className="db-main">
        <header className="topbar">
          <h1>Admin</h1>
          <span className="spacer" />
          <Link href="/dashboard" className="btn ghost">
            Back to Footfall
          </Link>
        </header>
        <div className="page wide">{children}</div>
      </main>
    </div>
  );
}
