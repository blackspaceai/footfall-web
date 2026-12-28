import { By } from "@/app/bx/kit";
import { money } from "./day";

/** How a chat goes, with the shop's own price in it. Always shown as an
    example: nobody has sent these. */
export function Talk({ name, minor, minutes, anim }: { name: string; minor: number; minutes: number; anim?: boolean }) {
  // "Haircut" reads as "haircut" in a sentence; "BP check" stays as it is.
  const said = /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
  const lines: [string, string][] = [
    ["", `Hi, how much for ${said}?`],
    ["h", `${name} is ${minor ? money(minor) : "free"}. It takes ${minutes} minutes. Which day suits you?`],
    ["", "Tomorrow evening?"],
    ["h", "I can do 5:30 or 6:30 tomorrow. Which one shall I book?"],
  ];
  return (
    <div className="cv pad">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <By of="footfall" />
        <span className="tag">Example</span>
      </div>
      <div className={`chatb ${anim ? "anim" : ""}`} style={{ marginTop: 14 }}>
        {lines.map(([w, text], i) => (
          <div key={i} className={`bub ${w}`} style={anim ? { animationDelay: `${i * 0.4}s` } : undefined}>
            {text}
          </div>
        ))}
      </div>
    </div>
  );
}
