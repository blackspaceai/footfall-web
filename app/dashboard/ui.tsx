"use client";

/* Small pieces the admin page uses. Everything customers see is built from
   app/bx instead. Styles live in dashboard.css. */

const PATHS: Record<string, React.ReactNode> = {
  calendar: <path d="M8 3v3M16 3v3M3.5 9.5h17M5 5h14a1.5 1.5 0 0 1 1.5 1.5v12.5A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5Zm3 8h2m3 0h2m-7 3.5h2m3 0h2" />,
  box: <path d="M20 7.5 12 3 4 7.5v9L12 21l8-4.5v-9ZM12 12v9M12 12 4 7.5M12 12l8-4.5" />,
  shield: <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6L12 3Zm-3 9 2 2 4-4.5" />,
  right: <path d="m9.5 6 6 6-6 6" />,
  search: <path d="m20 20-4.2-4.2M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" />,
  users: <path d="M17 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M10 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-1.4a3.6 3.6 0 0 0-2.7-3.5M16.5 3.6a3.5 3.5 0 0 1 0 6.8" />,
  alert: <path d="M12 9v4m0 3.5h.01M10.3 4.3 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />,
  chat: <path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.6L3.5 21l1.4-4.4A8.5 8.5 0 1 1 20.5 12Z" />,
  phone: <path d="M8.2 3.5H5.5a2 2 0 0 0-2 2.1C4.1 14 10 19.9 18.4 20.5a2 2 0 0 0 2.1-2v-2.7l-4-1.7-2 2a12 12 0 0 1-6.6-6.6l2-2-1.7-4Z" />,
};

export function Icon({ name, size = 18, className }: { name: keyof typeof PATHS | string; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

const AVA = ["#149c60", "#3c68c0", "#b0642f", "#7d5bb5", "#c04f6e", "#2f8f9c", "#8a6a12"];
const avaColor = (name: string) =>
  AVA[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVA.length];
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => w && /[\p{L}\d]/u.test(w[0]))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span className="ava" style={{ width: size, height: size, background: avaColor(name), fontSize: Math.round(size * 0.38) }}>
      {initials(name)}
    </span>
  );
}

export const rupeesShort = (minor: number) => {
  const r = minor / 100;
  if (r >= 100000) return `₹${(r / 100000).toFixed(r >= 1000000 ? 0 : 1)}L`;
  if (r >= 10000) return `₹${(r / 1000).toFixed(0)}k`;
  return `₹${r.toLocaleString("en-IN")}`;
};

/* "919876500012" → "+91 98765 00012" */
export const phone = (p: string | null | undefined) => {
  if (!p) return "";
  const d = p.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return `+${d}`;
};

export const timeAgo = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
