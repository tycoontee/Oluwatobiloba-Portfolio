import type { KeyboardEvent } from "react";
import type { Skill } from "../types";
import { config } from "../config";
import { assetUrl } from "../api";

interface Props {
  skills: Skill[];
  categories: string[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}

const SIZE = 800;
const C = SIZE / 2;
const PALETTE = ["#7866ed", "#347f78", "#d27d4f", "#5b7cba", "#b7719d", "#7a9d68"];

interface NodeInfo {
  skill: Skill;
  x: number;
  y: number;
  r: number;
  color: string;
  branch: { x: number; y: number };
}

interface BranchInfo {
  name: string;
  color: string;
  x: number;
  y: number;
  skillCount: number;
}

/** Splits the circle between categories (wider slice = more skills), then spreads each category's skills along its slice. */
function layout(skills: Skill[], categoryNames: string[]) {
  const categories = [...new Set([...categoryNames, ...skills.map((skill) => skill.category)])];
  const groups = categories.map((name) => skills.filter((skill) => skill.category === name));
  const totalWeight = groups.reduce((total, group) => total + Math.max(group.length, 1), 0);
  const nodes: NodeInfo[] = [];
  const branches: BranchInfo[] = [];
  let cursor = -Math.PI / 2;

  categories.forEach((name, ci) => {
    const group = groups[ci];
    const span = (Math.max(group.length, 1) / totalWeight) * Math.PI * 2;
    const mid = cursor + span / 2;
    const color = PALETTE[ci % PALETTE.length];
    const branch = { x: C + Math.cos(mid) * 108, y: C + Math.sin(mid) * 108 };
    branches.push({ name, color, ...branch, skillCount: group.length });

    group.forEach((skill, i) => {
      const angle = cursor + (span * (i + 0.5)) / group.length;
      const radius = 190 + (i % 3) * 52;
      nodes.push({
        skill,
        x: C + Math.cos(angle) * radius,
        y: C + Math.sin(angle) * radius,
        r: 9 + skill.level * 3.5,
        color,
        branch,
      });
    });
    cursor += span;
  });

  return { nodes, branches };
}

export default function SkillTree({ skills, categories, selectedId, onSelect }: Props) {
  if (categories.length === 0 && skills.length === 0) return <p className="empty">No categories yet. Add one from the admin page.</p>;

  const { nodes, branches } = layout(skills, categories);

  const onKey = (e: KeyboardEvent, id: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id);
    }
  };

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="tree" role="group" aria-label="Skill map. Each circle is a skill, grouped by category.">
      {/* trunk lines from the centre to each category */}
      {branches.map((b) => (
        <path key={b.name} d={`M${C},${C} L${b.x},${b.y}`} stroke={b.color} strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      ))}

      {/* twigs from each category to its skills */}
      {nodes.map(({ skill, x, y, color, branch }) => {
        const cx = (branch.x + x) / 2 + (y - branch.y) * 0.12;
        const cy = (branch.y + y) / 2 - (x - branch.x) * 0.12;
        return <path key={`e-${skill.id}`} d={`M${branch.x},${branch.y} Q${cx},${cy} ${x},${y}`} stroke={color} strokeWidth={2} fill="none" opacity={0.45} />;
      })}

      {/* category labels */}
      {branches.map((b) => (
        <g
          key={`l-${b.name}`}
          aria-label={b.skillCount > 0 ? `${b.name}, ${b.skillCount} ${b.skillCount === 1 ? "skill" : "skills"}` : `${b.name}, no skills yet`}
        >
          <text x={b.x} y={b.y} className="tree-category" fill={b.color} textAnchor="middle" dy="-10">
            {b.name}
          </text>
          {b.skillCount === 0 && (
            <text x={b.x} y={b.y} className="tree-category-empty" textAnchor="middle" dy="10">
              No skills yet
            </text>
          )}
        </g>
      ))}

      {/* centre */}
      <circle cx={C} cy={C} r={46} fill="var(--deep)" />
      {config.profileImage ? (
        <>
          <defs>
            <clipPath id="profile-photo-clip">
              <circle cx={C} cy={C} r={46} />
            </clipPath>
          </defs>
          <image
            href={config.profileImage}
            x={C - 46}
            y={C - 46}
            width={92}
            height={92}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#profile-photo-clip)"
          />
        </>
      ) : (
        <text x={C} y={C} className="tree-initials" textAnchor="middle" dominantBaseline="central">
          {config.initials}
        </text>
      )}

      {/* skills */}
      {nodes.map(({ skill, x, y, r, color }) => {
        const selected = skill.id === selectedId;
        return (
          <g
            key={skill.id}
            className={`node${selected ? " is-selected" : ""}`}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${skill.name}, level ${skill.level} of 5${skill.isLearning ? ", currently learning" : ""}`}
            onClick={() => onSelect(skill.id)}
            onKeyDown={(e) => onKey(e, skill.id)}
          >
            {skill.isLearning && <circle cx={x} cy={y} r={r + 7} className="learning-ring" />}
            <circle cx={x} cy={y} r={r + 4} className="node-focus" />
            <circle cx={x} cy={y} r={r} fill={selected ? "var(--deep)" : color} />
            {skill.icon && /^(https?:\/\/|\/)/i.test(skill.icon) ? (
              <>
                <defs>
                  <clipPath id={`skill-logo-${skill.id}`}>
                    <circle cx={x} cy={y} r={r} />
                  </clipPath>
                </defs>
                <image
                  href={assetUrl(skill.icon)}
                  x={x - r}
                  y={y - r}
                  width={r * 2}
                  height={r * 2}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#skill-logo-${skill.id})`}
                />
              </>
            ) : skill.icon ? (
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={r * 0.85} fill="#fff">
                {skill.icon}
              </text>
            ) : null}
            <text x={x} y={y + r + 17} textAnchor="middle" className="node-label">
              {skill.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
