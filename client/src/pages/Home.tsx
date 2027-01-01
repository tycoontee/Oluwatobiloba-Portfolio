import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { config } from "../config";
import type { Skill } from "../types";
import SkillTree from "../components/SkillTree";
import SkillPanel from "../components/SkillPanel";
import Timeline from "../components/Timeline";
import CompanyTree from "../components/CompanyTree";
import type { Company, Industry } from "../types";

export default function Home() {
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [categories, setCategories] = useState<string[] | null>(null);
  const [industries, setIndustries] = useState<Industry[] | null>(null);
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [activeRole, setActiveRole] = useState(0);
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (config.roles.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveRole((current) => (current + 1) % config.roles.length);
    }, 2600);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    const loadPortfolio = () => {
      setError("");
      const skillRequest = api.get<Skill[]>("/skills");
      const categoryRequest = api.get<{ name: string }[]>("/categories");
      const industryRequest = api.get<Industry[]>("/industries");
      const companyRequest = api.get<Company[]>("/companies");
      Promise.allSettled([skillRequest, categoryRequest, industryRequest, companyRequest] as const).then(([skillsResult, categoriesResult, industriesResult, companiesResult]) => {
        if (!active) return;
        if (skillsResult.status === "fulfilled") setSkills(skillsResult.value);
        if (categoriesResult.status === "fulfilled") setCategories(categoriesResult.value.map((category) => category.name));
        if (industriesResult.status === "fulfilled") setIndustries(industriesResult.value);
        if (companiesResult.status === "fulfilled") setCompanies(companiesResult.value);

        const coreFailed = skillsResult.status === "rejected" || categoriesResult.status === "rejected";
        setError(coreFailed
          ? (skillsResult.status === "rejected"
            ? (skillsResult.reason instanceof Error ? skillsResult.reason.message : "Skills could not be loaded")
            : categoriesResult.status === "rejected" && categoriesResult.reason instanceof Error
              ? categoriesResult.reason.message
              : "Categories could not be loaded")
          : "");

        if (skillsResult.status === "fulfilled") {
          setSelected((current) => current !== null && skillsResult.value.some((skill) => skill.id === current) ? current : null);
        }
      });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadPortfolio();
    };

    loadPortfolio();
    window.addEventListener("focus", loadPortfolio);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", loadPortfolio);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  function select(id: number) {
    setSelected(id);
    // On small screens the panel sits below the map, so bring it into view.
    if (window.innerWidth < 1000) setTimeout(() => asideRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  const learning = skills?.filter((s) => s.isLearning) ?? [];

  return (
    <div className="page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> IT SUPPORT · CUSTOMER SUPPORT · CRM</p>
          <h1>{config.headline}</h1>
          <p className="hero-roles">
            I am
            <span className="hero-role-cycle" aria-hidden="true">
              {config.roles.map((role, index) => (
                <span className={`hero-role${index === activeRole ? " active" : ""}`} key={role}>{role}</span>
              ))}
            </span>
            <span className="sr-only">{config.roles.join(", ")}.</span>
          </p>
          <p className="hero-description">{config.intro}</p>
          <div className="hero-actions">
            <a className="btn" href="#skills">Explore my skills <span aria-hidden="true">↓</span></a>
            <Link className="btn btn-ghost" to="/projects">See my projects <span aria-hidden="true">↗</span></Link>
          </div>
          <a className="hero-email" href={`mailto:${config.email}`}>{config.email} <span aria-hidden="true">↗</span></a>
        </div>

        <div className="hero-art" aria-label={`${config.name}, portfolio introduction`}>
          <div className="hero-art-grid" />
          <div className="hero-orbit orbit-outer" />
          <div className="hero-orbit orbit-inner" />
          <div className="hero-glow" />
          <div className="hero-monogram">
            {config.profileImage ? <img src={config.profileImage} alt={`${config.name} portrait`} /> : config.initials}
          </div>
          <div className="floating-card floating-card-top">
            <span className="sparkle" aria-hidden="true">✳</span>
            <span>Ideas into<br /><strong>experiences</strong></span>
          </div>
          <div className="floating-card floating-card-bottom">
            <span className="status-dot" />
            <span>Always learning<br /><strong>Always building</strong></span>
          </div>
          <span className="hero-art-label">DESIGN · DEVELOP · GROW</span>
        </div>

        <div className="hero-scroll" aria-hidden="true"><span /> SCROLL TO EXPLORE</div>
      </section>

      {error && <p className="error page-message">{error}</p>}
      {!skills && !error && <p className="muted page-message">Loading My skill atlas…</p>}

      {skills && categories && (
        <div className="stats-strip" aria-label="Portfolio overview">
          <div><strong>{String(skills.length).padStart(2, "0")}</strong><span>skills explored</span></div>
          <span className="stats-divider" />
          <div><strong>{String(categories.length).padStart(2, "0")}</strong><span>areas of practice</span></div>
          <span className="stats-divider" />
          <div><strong>{String(learning.length).padStart(2, "0")}</strong><span>currently learning</span></div>
        </div>
      )}

      {skills && categories && (
        <section className="section skills-section" id="skills">
          <div className="section-heading">
            <p className="eyebrow">MY LIVING SKILL ATLAS</p>
            <h2>Every skill has a story.</h2>
            <p className="muted">Explore what I know, what I’m learning, and the work that puts each skill into practice.</p>
          </div>
          <div className="hero skill-hero">
            <div className="skill-map-wrap">
              <SkillTree skills={skills} categories={categories} selectedId={selected} onSelect={select} />
              <p className="map-hint"><span className="hint-dot" /> Select a skill to explore its journey</p>
            </div>

            <aside ref={asideRef} className="aside" aria-live="polite">
              {selected ? (
                <SkillPanel skillId={selected} onClose={() => setSelected(null)} />
              ) : (
                <div className="skill-intro stack">
                  <span className="skill-count">{String(skills.length).padStart(2, "0")} <span>skills &amp; tools</span></span>
                  <p className="lead">A growing toolkit, shaped by curiosity and real projects.</p>
                  {learning.length > 0 && (
                    <div>
                      <h3 className="small-h">On my learning list</h3>
                      <div className="chips">
                        {learning.map((s) => (
                          <button key={s.id} className="chip learning" onClick={() => select(s.id)}>
                            {s.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="muted skill-hint">Circle size represents my self-assessed level. A glowing ring means I’m currently learning it.</p>
                </div>
              )}
            </aside>
          </div>
        </section>
      )}

      {skills && skills.length > 0 && (
        <section className="section timeline-section">
          <div className="timeline-intro">
            <div>
              <p className="eyebrow">STILL BECOMING</p>
              <h2>A little progress, every day.</h2>
            </div>
            <p className="muted">A timeline of the skills I’ve added to my toolkit. Click any one to see the full story.</p>
          </div>
          <Timeline skills={skills} onSelect={select} />
          <Link className="text-link" to="/projects">See these skills in my projects <span aria-hidden="true">↗</span></Link>
        </section>
      )}

      {industries && companies && (
        <section className="section company-tree-section">
          <div className="section-heading">
            <p className="eyebrow">MY EXPERIENCE</p>
            <h2>Industries and companies I’ve worked with.</h2>
            <p className="muted">A growing map of the teams and industries behind my work.</p>
          </div>
          <CompanyTree industries={industries} companies={companies} />
        </section>
      )}
    </div>
  );
}
