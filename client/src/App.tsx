import { NavLink, Route, Routes } from "react-router-dom";
import { config } from "./config";
import Home from "./pages/Home";
import About from "./pages/About";
import Projects from "./pages/Projects";
import Admin from "./pages/Admin";

export default function App() {
  return (
    <>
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
          <a className="nav-contact" href={`mailto:${config.email}`}>Let’s talk <span aria-hidden="true">↗</span></a>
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
