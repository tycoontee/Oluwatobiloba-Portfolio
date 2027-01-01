import { useEffect, useRef, useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { config } from "./config";
import Home from "./pages/Home";
import About from "./pages/About";
import Projects from "./pages/Projects";
import Admin from "./pages/Admin";
import { api } from "./api";

const themes = [
  { id: "light", label: "Light", icon: "☀" },
  { id: "dark", label: "Dark", icon: "☾" },
  { id: "forest", label: "Forest", icon: "♣" },
  { id: "ocean", label: "Ocean", icon: "≈" },
] as const;

type Theme = (typeof themes)[number]["id"];

function getInitialTheme(): Theme {
  const saved = localStorage.getItem("portfolio-theme");
  return themes.some((theme) => theme.id === saved) ? (saved as Theme) : "light";
}

function NewYearDecor() {
  const confetti = Array.from({ length: 22 }, (_, index) => ({
    left: `${(index * 47) % 101}%`,
    delay: `${-(index % 9) * 0.7}s`,
    duration: `${7 + (index % 5)}s`,
    color: ["#ffb84d", "#ff6b81", "#7866ed", "#65d6ad", "#f7e7a9"][index % 5],
  }));

  return (
    <div className="new-year-decor" aria-hidden="true">
      <div className="year-message">
        <span>Happy New Year</span>
        <strong>2027</strong>
      </div>
      <div className="new-year-stars">
        <span>✦</span>
        <span>✧</span>
        <span>✦</span>
        <span>✧</span>
      </div>
      <div className="firework firework-one" />
      <div className="firework firework-two" />
      {confetti.map((piece, index) => (
        <span
          key={index}
          className="new-year-confetti"
          style={{
            left: piece.left,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
            backgroundColor: piece.color,
          }}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [themesOpen, setThemesOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let sessionKey = sessionStorage.getItem("portfolio_visit_session");
    if (!sessionKey) {
      sessionKey = crypto.randomUUID();
      sessionStorage.setItem("portfolio_visit_session", sessionKey);
    }
    void api.post("/analytics/visit", { sessionKey }).catch(() => undefined);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("portfolio-theme", theme);
  }, [theme]);

  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if (!themeMenuRef.current?.contains(event.target as Node)) setThemesOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setThemesOpen(false);
    };
    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <>
      <NewYearDecor />
      <header className="site-header">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            {config.profileImage ? <img src={config.profileImage} alt="" /> : config.initials}
          </span>
          <span className="brand-name">
            <strong>{config.name}</strong>
            <small>Portfolio</small>
          </span>
        </NavLink>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/projects">Projects</NavLink>
          <a className="nav-contact" href={config.whatsapp} target="_blank" rel="noreferrer">Let’s talk <span aria-hidden="true">↗</span></a>
          <div className="theme-menu" ref={themeMenuRef}>
            <button
              className="theme-trigger"
              type="button"
              aria-label="Choose website theme"
              aria-haspopup="menu"
              aria-expanded={themesOpen}
              onClick={() => setThemesOpen((open) => !open)}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <span aria-hidden="true">◐</span>
            </button>
            {themesOpen && (
              <div className="theme-popover" role="menu" aria-label="Website themes">
                <span className="theme-popover-title">Themes</span>
                {themes.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={theme === option.id}
                    className={theme === option.id ? "theme-option active" : "theme-option"}
                    onClick={() => {
                      setTheme(option.id);
                      setThemesOpen(false);
                    }}
                  >
                    <span aria-hidden="true">{option.icon}</span>
                    {option.label}
                    {theme === option.id && <span aria-hidden="true" className="theme-check">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<p className="page narrow">That page does not exist.</p>} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="footer-identity">
          <span className="brand-mark" aria-hidden="true">
            {config.profileImage ? <img src={config.profileImage} alt="" /> : config.initials}
          </span>
          <span>Built with curiosity by <strong>{config.name}</strong>.</span>
        </div>
        <div className="footer-links">
          <a href={`mailto:${config.email}`}>{config.email}</a>
          {config.github && <a href={config.github} target="_blank" rel="noreferrer">GitHub ↗</a>}
          {config.linkedin && <a href={config.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>}
          <NavLink to="/admin" className="admin-link">Admin</NavLink>
        </div>
      </footer>
    </>
  );
}
