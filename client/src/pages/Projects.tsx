import { useEffect, useState } from "react";
import { api } from "../api";
import type { Project } from "../types";
import ReviewForm from "../components/ReviewForm";

export default function Projects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<Project[]>("/projects").then(setProjects).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="page">
      <section className="projects-intro">
        <p className="eyebrow">SELECTED WORK</p>
        <h1>Small ideas.<br /><span>Real things built.</span></h1>
        <p className="muted">A collection of projects, experiments, and the tools behind them.</p>
      </section>
      {error && <p className="error page-message">{error}</p>}
      {!projects && !error && <p className="muted page-message">Loading projects…</p>}
      {projects?.length === 0 && <p className="empty">No projects yet. Add one from the admin page.</p>}

      <div className="projects">
        {projects?.map((p) => (
          <article key={p.id} className="project">
            <div className="project-visual">
              {p.media && p.media.length > 0 ? (
                <div className="project-gallery">
                  {p.media.map((item, index) => item.type === "video" ? (
                    <video key={item.id} src={item.url} controls preload="metadata" aria-label={`Video ${index + 1} for ${p.title}`} />
                  ) : (
                    <img key={item.id} src={item.url} alt={`${p.title} gallery ${index + 1}`} loading="lazy" />
                  ))}
                </div>
              ) : p.imageUrl ? (
                <img src={p.imageUrl} alt={`Screenshot of ${p.title}`} loading="lazy" />
              ) : (
                <div className="project-placeholder" aria-hidden="true"><span>{p.title.slice(0, 1).toUpperCase()}</span></div>
              )}
              <span className="project-index">{String((projects?.findIndex((item) => item.id === p.id) ?? 0) + 1).padStart(2, "0")}</span>
            </div>
            <div className="stack">
              <p className="eyebrow project-eyebrow">PROJECT · {new Date(p.createdAt).getFullYear()}</p>
              <h2>{p.title}</h2>
              <p>{p.description}</p>
              {p.skills.length > 0 && (
                <div className="chips">
                  {p.skills.map((s) => (
                    <span key={s.id} className="chip static">
                      {s.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="links">
                {p.liveUrl && (
                  <a href={p.liveUrl} target="_blank" rel="noreferrer">
                    Live project <span aria-hidden="true">↗</span>
                  </a>
                )}
                {p.repoUrl && (
                  <a href={p.repoUrl} target="_blank" rel="noreferrer">
                    Source code <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
              <details>
                <summary>Review this project</summary>
                <ReviewForm target={{ projectId: p.id }} label={p.title} />
              </details>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
