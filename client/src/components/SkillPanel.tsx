import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatDate } from "../api";
import type { SkillDetail } from "../types";
import Stars from "./Stars";
import ReviewList from "./ReviewList";
import ReviewForm from "./ReviewForm";

const LEVELS = ["Beginner", "Basic", "Comfortable", "Strong", "Expert"];

export default function SkillPanel({ skillId, onClose }: { skillId: number; onClose: () => void }) {
  const [skill, setSkill] = useState<SkillDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setSkill(null);
    setError("");
    api.get<SkillDetail>(`/skills/${skillId}`).then(setSkill).catch((e: Error) => setError(e.message));
  }, [skillId]);

  if (error) return <p className="error">{error}</p>;
  if (!skill) return <p className="muted">Loading…</p>;

  const growthStage = skill.isLearning
    ? "Learning in progress"
    : skill.projects.length > 0
      ? `Applied in ${skill.projects.length} ${skill.projects.length === 1 ? "project" : "projects"}`
      : "Exploring and practicing";

  return (
    <article className="panel stack">
      <button className="link-btn close" onClick={onClose}>
        Close
      </button>
      <div>
        <h2>{skill.name}</h2>
        <p className="muted">
          {skill.category}. Learned {formatDate(skill.learnedAt)}.
        </p>
      </div>

      <p>
        <span className="level" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} className={n <= skill.level ? "on" : ""} />
          ))}
        </span>{" "}
        {LEVELS[skill.level - 1]}
        {skill.isLearning && <span className="badge">Learning now</span>}
      </p>

      <p className="growth-stage"><span className="growth-stage-dot" />{growthStage}</p>

      {skill.description && <p>{skill.description}</p>}

      {skill.learningStory && (
        <section className="skill-story">
          <h3>My learning story</h3>
          <p>{skill.learningStory}</p>
        </section>
      )}

      {skill.milestones.length > 0 && (
        <section className="skill-journey">
          <h3>Growth journey</h3>
          <ol className="milestone-list">
            {skill.milestones.map((milestone) => (
              <li key={milestone.id}>
                <time dateTime={milestone.achievedAt}>{formatDate(milestone.achievedAt, true)}</time>
                <strong>{milestone.title}</strong>
                {milestone.detail && <p>{milestone.detail}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {skill.projects.length > 0 && (
        <section className="skill-projects">
          <h3>Proof in projects</h3>
          <ul>
            {skill.projects.map((p) => (
              <li key={p.id}><Link to="/projects">{p.title}</Link></li>
            ))}
          </ul>
        </section>
      )}

      <h3>
        Reviews {skill.avgRating !== null && (<><Stars value={skill.avgRating} /> <span className="muted">({skill.reviewCount})</span></>)}
      </h3>
      <ReviewList reviews={skill.reviews} />
      <ReviewForm target={{ skillId: skill.id }} label={skill.name} />
    </article>
  );
}
