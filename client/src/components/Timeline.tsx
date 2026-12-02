import type { Skill } from "../types";
import { formatDate } from "../api";

/** A real sequence: skills in the order they were learned, newest first. */
export default function Timeline({ skills, onSelect }: { skills: Skill[]; onSelect: (id: number) => void }) {
  const sorted = [...skills].sort((a, b) => +new Date(b.learnedAt) - +new Date(a.learnedAt));
  const groups = new Map<string, Skill[]>();
  sorted.forEach((s) => {
    const key = formatDate(s.learnedAt);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  });

  return (
    <ol className="timeline">
      {[...groups].map(([month, items]) => (
        <li key={month}>
          <h3>{month}</h3>
          <div className="chips">
            {items.map((s) => (
              <button key={s.id} className="chip" onClick={() => onSelect(s.id)}>
                {s.name}
              </button>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
