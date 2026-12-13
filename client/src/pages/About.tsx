import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { config } from "../config";
import type { ResumeFile } from "../types";

const focusAreas = [ "HR Tech", "IT Support", "CRM", "AI Automation", "Customer Experience"];

const aboutIntro =
  "I work across technology, IT support, and customer experience, with a strong interest in how digital tools can make work better for people. My tech experience includes full-stack development, CRM platforms, workflow improvement, and AI automation. I enjoy solving practical problems, building clear and reliable digital experiences, and helping people get the most from the tools they use. I’m especially interested in HR Tech: systems that support recruitment, onboarding, employee services, and people operations. I’m curious about how thoughtful software can connect teams, reduce repetitive work, and give people a smoother experience throughout their time at an organization. I continue to develop my skills through hands-on projects and learning, bringing a people-first mindset to every technical challenge.";

const strengths = [
  {
    number: "01",
    title: "Thoughtful problem-solving",
    description: "I enjoy untangling complex problems and finding practical ways to make things work better.",
  },
  {
    number: "02",
    title: "People-first technology",
    description: "I care about creating digital experiences that feel clear, useful, and easy to use.",
  },
  {
    number: "03",
    title: "Always learning",
    description: "I keep growing my toolkit and putting new ideas into practice through projects and experimentation.",
  },
];

export default function About() {
  const [resume, setResume] = useState<ResumeFile | null>(null);
  const [resumeError, setResumeError] = useState(false);

  useEffect(() => {
    api.get<ResumeFile>("/resume").then(setResume).catch(() => setResumeError(true));
  }, []);

  return (
    <div className="page about-page">
      <section className="about-hero">
        <div className="about-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> A LITTLE ABOUT ME</p>
          <h1>Curious by nature.<br /><span>Practical by design.</span></h1>
          <p className="about-bio">{aboutIntro}</p>
          <div className="hero-actions">
            <a className="btn" href={`mailto:${config.email}`}>Get in touch <span aria-hidden="true">↗</span></a>
            <Link className="btn btn-ghost about-project-link" to="/projects">Explore my projects <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="about-socials">
            {config.github && <a href={config.github} target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a>}
            {config.linkedin && <a href={config.linkedin} target="_blank" rel="noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>}
          </div>
        </div>

        <div className="about-portrait-wrap">
          <div className="about-portrait">
            {config.profileImage ? (
              <img src={config.profileImage} alt={`${config.name} portrait`} />
            ) : (
              <span aria-hidden="true">{config.initials}</span>
            )}
          </div>
          <div className="about-caption">
            <span className="status-dot" />
            <span><strong>{config.name}</strong><small>HR Tech ·  Developer · IT Support Specialist</small></span>
          </div>
          <span className="about-decoration" aria-hidden="true">✳</span>
        </div>
      </section>

      <section className="about-focus" aria-labelledby="about-focus-title">
        <div>
          <p className="eyebrow">WHERE I FOCUS</p>
          <h2 id="about-focus-title">Technology should make work feel easier.</h2>
        </div>
        <div className="chips about-chips">
          {focusAreas.map((area) => <span className="chip static" key={area}>{area}</span>)}
        </div>
      </section>

      <section className="about-strengths" aria-labelledby="about-strengths-title">
        <div className="about-section-heading">
          <p className="eyebrow">HOW I APPROACH THE WORK</p>
          <h2 id="about-strengths-title">A useful mix of curiosity and care.</h2>
        </div>
        <div className="strength-grid">
          {strengths.map((strength) => (
            <article className="strength-card" key={strength.number}>
              <span>{strength.number}</span>
              <h3>{strength.title}</h3>
              <p>{strength.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="about-cv" aria-labelledby="about-cv-title">
        <div>
          <p className="eyebrow">MY CV</p>
          <h2 id="about-cv-title">A closer look at my experience.</h2>
          <p className="muted">Download my CV for more about my background and skills.</p>
        </div>
        {resume?.available && resume.url ? (
          <a className="btn" href={resume.url} download={`${config.name}-CV.pdf`}>
            Download my CV <span aria-hidden="true">↓</span>
          </a>
        ) : resumeError ? (
          <p className="muted" role="status">CV availability could not be checked. Please try again later.</p>
        ) : (
          <p className="muted">My CV will be available here soon.</p>
        )}
      </section>

      <section className="about-cta">
        <div>
          <p className="eyebrow">LET’S CONNECT</p>
          <h2>Have an idea or a challenge to solve?</h2>
          <p>I’d be glad to hear about it.</p>
        </div>
        <a className="btn" href={`mailto:${config.email}`}>Email me <span aria-hidden="true">↗</span></a>
      </section>
    </div>
  );
}
