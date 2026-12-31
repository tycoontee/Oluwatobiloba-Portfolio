import { useEffect, useState } from "react";
import { api } from "../api";
import type { Project } from "../types";
import ReviewForm from "../components/ReviewForm";

type MediaViewer = { projectTitle: string; items: NonNullable<Project["media"]>; index: number };

export default function Projects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState("");
  const [viewer, setViewer] = useState<MediaViewer | null>(null);
  const [activeProject, setActiveProject] = useState(0);
  const [expandedMedia, setExpandedMedia] = useState<Record<number, boolean>>({});

  useEffect(() => {
    api.get<Project[]>("/projects").then(setProjects).catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!projects?.length) return;
    setActiveProject((current) => Math.min(current, projects.length - 1));
  }, [projects]);

  useEffect(() => {
    if (!viewer) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewer(null);
      if (event.key === "ArrowRight") setViewer((current) => current && { ...current, index: (current.index + 1) % current.items.length });
      if (event.key === "ArrowLeft") setViewer((current) => current && { ...current, index: (current.index - 1 + current.items.length) % current.items.length });
    };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = "";
    };
  }, [viewer]);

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

      {projects && projects.length > 0 && (
        <section className="project-carousel" aria-label="Project carousel">
          <div className="project-carousel-controls">
            <button
              type="button"
              className="project-carousel-arrow"
              aria-label="Previous project"
              disabled={projects.length < 2}
              onClick={() => setActiveProject((current) => (current - 1 + projects.length) % projects.length)}
            >
              ‹
            </button>
            <p aria-live="polite">Project {activeProject + 1} of {projects.length}</p>
            <button
              type="button"
              className="project-carousel-arrow"
              aria-label="Next project"
              disabled={projects.length < 2}
              onClick={() => setActiveProject((current) => (current + 1) % projects.length)}
            >
              ›
            </button>
          </div>
          {projects.map((p, projectIndex) => (
          <article
            key={p.id}
            className={`project project-carousel-item${projectIndex === activeProject ? " active" : ""}`}
            aria-hidden={projectIndex !== activeProject}
          >
            <div className="project-visual">
              {p.media && p.media.length > 0 ? (
                <div className="project-gallery">
                  {p.media.slice(0, expandedMedia[p.id] ? p.media.length : 1).map((item, index) => item.type === "video" ? (
                    <button
                      type="button"
                      key={item.id}
                      className="project-media-button"
                      aria-label={`Open video ${index + 1} for ${p.title}`}
                      onClick={() => setViewer({ projectTitle: p.title, items: p.media!, index })}
                    >
                      <video src={item.url} controls={false} preload="metadata" aria-hidden="true" />
                      <span aria-hidden="true" className="video-play">▶</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      key={item.id}
                      className="project-media-button"
                      aria-label={`Open image ${index + 1} for ${p.title}`}
                      onClick={() => setViewer({ projectTitle: p.title, items: p.media!, index })}
                    >
                      <img src={item.url} alt={`${p.title} gallery ${index + 1}`} loading="lazy" />
                    </button>
                  ))}
                  {p.media.length > 1 && (
                    <button
                      type="button"
                      className="project-show-media"
                      aria-expanded={!!expandedMedia[p.id]}
                      onClick={() => setExpandedMedia((current) => ({ ...current, [p.id]: !current[p.id] }))}
                    >
                      {expandedMedia[p.id] ? "Show less" : `Show ${p.media.length - 1} more`}
                    </button>
                  )}
                </div>
              ) : p.imageUrl ? (
                <button type="button" className="project-media-button" aria-label={`Open screenshot for ${p.title}`} onClick={() => setViewer({ projectTitle: p.title, items: [{ id: 0, url: p.imageUrl!, type: "image" }], index: 0 })}>
                  <img src={p.imageUrl} alt={`Screenshot of ${p.title}`} loading="lazy" />
                </button>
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
          <div className="project-carousel-dots" aria-label="Choose a project">
            {projects.map((p, index) => (
              <button
                type="button"
                key={p.id}
                className={index === activeProject ? "active" : ""}
                aria-label={`Show project ${index + 1}: ${p.title}`}
                aria-current={index === activeProject ? "true" : undefined}
                onClick={() => setActiveProject(index)}
              />
            ))}
          </div>
        </section>
      )}

      {viewer && (
        <div className="media-lightbox" role="dialog" aria-modal="true" aria-label={`${viewer.projectTitle} media viewer`} onClick={() => setViewer(null)}>
          <button type="button" className="media-lightbox-close" aria-label="Close media viewer" onClick={() => setViewer(null)}>×</button>
          {viewer.items.length > 1 && (
            <>
              <button type="button" className="media-lightbox-prev" aria-label="Previous media" onClick={(event) => { event.stopPropagation(); setViewer({ ...viewer, index: (viewer.index - 1 + viewer.items.length) % viewer.items.length }); }}>‹</button>
              <button type="button" className="media-lightbox-next" aria-label="Next media" onClick={(event) => { event.stopPropagation(); setViewer({ ...viewer, index: (viewer.index + 1) % viewer.items.length }); }}>›</button>
            </>
          )}
          <div className="media-lightbox-content" onClick={(event) => event.stopPropagation()}>
            {viewer.items[viewer.index].type === "video" ? (
              <video key={viewer.items[viewer.index].url} src={viewer.items[viewer.index].url} controls autoPlay preload="metadata" />
            ) : (
              <img src={viewer.items[viewer.index].url} alt={`${viewer.projectTitle} media ${viewer.index + 1}`} />
            )}
            <p>{viewer.index + 1} / {viewer.items.length}</p>
          </div>
        </div>
      )}
    </div>
  );
}
