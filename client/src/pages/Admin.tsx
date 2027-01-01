import { FormEvent, useEffect, useState } from "react";
import { api, assetUrl, formatDate, getToken, setToken } from "../api";
import type { Category, Company, Industry, Project, ResumeFile, Review, Skill, SkillDetail, SkillMilestone } from "../types";
import Stars from "../components/Stars";

export default function Admin() {
  const [authed, setAuthed] = useState(!!getToken());

  useEffect(() => {
    const out = () => setAuthed(false);
    window.addEventListener("auth-expired", out);
    return () => window.removeEventListener("auth-expired", out);
  }, []);

  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  return (
    <Dashboard
      onLogout={() => {
        setToken(null);
        setAuthed(false);
      }}
    />
  );
}

/* ---------- Login ---------- */
function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const { token } = await api.post<{ token: string }>("/auth/login", { email, password });
      setToken(token);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="page narrow">
      <h1>Admin sign in</h1>
      <form onSubmit={submit} className="stack">
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn">Sign in</button>
      </form>
    </div>
  );
}

/* ---------- Dashboard ---------- */
type Tab = "skills" | "projects" | "reviews" | "categories" | "experience" | "cv";

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("skills");
  const [pendingReviews, setPendingReviews] = useState(0);
  const [visitors, setVisitors] = useState(0);
  const [todayVisitors, setTodayVisitors] = useState(0);
  const [recentVisits, setRecentVisits] = useState<{ id: string; visitedAt: string }[]>([]);

  useEffect(() => {
    const loadStats = () => {
      Promise.all([
        api.get<{ pendingReviews: number; visitors: number; todayVisitors: number }>("/analytics/admin"),
        api.get<{ id: string; visitedAt: string }[]>("/analytics/visits"),
      ])
        .then(([stats, visits]) => {
          setPendingReviews(stats.pendingReviews);
          setVisitors(stats.visitors);
          setTodayVisitors(stats.todayVisitors);
          setRecentVisits(visits);
        })
        .catch(() => undefined);
    };
    loadStats();
    const interval = window.setInterval(loadStats, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className="page">
      <div className="admin-head">
        <h1>Admin</h1>
        <button className="link-btn" onClick={onLogout}>
          Sign out
        </button>
      </div>
      <div className="admin-stats" aria-label="Portfolio activity">
        <div><strong>{visitors}</strong><span>Total visitors</span></div>
        <div><strong>{todayVisitors}</strong><span>Visitors today</span></div>
        <div><strong>{pendingReviews}</strong><span>Pending reviews</span></div>
      </div>
      <section className="admin-recent-visitors">
        <h2>Recent anonymous visits</h2>
        <p className="muted">Browser sessions are shown without names, locations or IP addresses.</p>
        {recentVisits.length === 0 ? (
          <p className="muted">No visits recorded yet.</p>
        ) : (
          <ul className="admin-list">
            {recentVisits.map((visit) => (
              <li key={visit.id}>
                <strong>Session {visit.id}…</strong>
                <span className="muted">{formatDate(visit.visitedAt, true)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="tabs" role="tablist">
        {(["skills", "projects", "reviews", "categories", "experience", "cv"] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
            <span>{t === "skills" ? "Skills and tools" : t === "projects" ? "Projects" : t === "reviews" ? "Reviews" : t === "categories" ? "Categories" : t === "experience" ? "Company tree" : "CV"}</span>
            {t === "reviews" && pendingReviews > 0 && <span className="review-notification-badge">{pendingReviews}</span>}
          </button>
        ))}
      </div>
      {tab === "skills" && <SkillsTab />}
      {tab === "projects" && <ProjectsTab />}
      {tab === "reviews" && <ReviewsTab />}
      {tab === "categories" && <CategoriesTab />}
      {tab === "experience" && <ExperienceTab />}
      {tab === "cv" && <ResumeTab />}
    </div>
  );
}

/* ---------- Skills ---------- */
const today = () => new Date().toISOString().slice(0, 10);
interface SkillForm {
  name: string;
  category: string;
  level: number;
  icon: string;
  description: string;
  learningStory: string;
  learnedAt: string;
  isLearning: boolean;
  milestones: SkillMilestone[];
}

const emptySkill = (): SkillForm => ({
  name: "",
  category: "",
  level: 3,
  icon: "",
  description: "",
  learningStory: "",
  learnedAt: today(),
  isLearning: false,
  milestones: [],
});

function SkillsTab() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<SkillForm>(emptySkill);
  const [editId, setEditId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [uploadingIcon, setUploadingIcon] = useState(false);

  const load = () => api.get<Skill[]>("/skills/admin").then(setSkills);
  const loadCategories = () => api.get<Category[]>("/categories/admin").then(setCategories);
  useEffect(() => {
    load().catch((err: Error) => setMsg(err.message));
    loadCategories().catch((err: Error) => setMsg(err.message));
  }, []);

  async function uploadIcon(file: File | undefined) {
    if (!file) return;
    const data = new FormData();
    data.append("image", file);
    setUploadingIcon(true);
    setMsg("");
    try {
      const { url } = await api.post<{ url: string }>("/upload", data);
      setForm((current) => ({ ...current, icon: url }));
      setMsg("Logo uploaded. Save the skill to apply it.");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setUploadingIcon(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      const body = {
        ...form,
        level: Number(form.level),
        learnedAt: new Date(form.learnedAt).toISOString(),
        learningStory: form.learningStory.trim() || null,
        milestones: form.milestones.map((milestone) => ({
          ...milestone,
          achievedAt: new Date(milestone.achievedAt).toISOString(),
          detail: milestone.detail?.trim() || null,
        })),
      };
      if (editId) await api.put(`/skills/${editId}`, body);
      else await api.post("/skills", body);
      setMsg(editId ? "Skill updated" : "Skill added");
      setForm(emptySkill());
      setEditId(null);
      await load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function edit(s: Skill) {
    setMsg("");
    try {
      const detail = await api.get<SkillDetail>(`/skills/admin/${s.id}`);
      setEditId(s.id);
      setForm({
        name: detail.name,
        category: detail.category,
        level: detail.level,
        icon: detail.icon ?? "",
        description: detail.description ?? "",
        learningStory: detail.learningStory ?? "",
        learnedAt: detail.learnedAt.slice(0, 10),
        isLearning: detail.isLearning,
        milestones: detail.milestones.map((milestone) => ({
          ...milestone,
          detail: milestone.detail ?? "",
          achievedAt: milestone.achievedAt.slice(0, 10),
        })),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function remove(s: Skill) {
    if (!confirm(`Delete ${s.name}? Its reviews are deleted too.`)) return;
    await api.del(`/skills/${s.id}`);
    await load();
  }

  async function toggleVisibility(s: Skill) {
    setMsg("");
    try {
      await api.patch(`/skills/${s.id}/visibility`, { isVisible: !s.isVisible });
      const categoryHidden = categories.some((category) => category.name === s.category && !category.isVisible);
      setMsg(s.isVisible
        ? `${s.name} hidden from the public portfolio`
        : categoryHidden
          ? `${s.name} is enabled, but remains hidden while ${s.category} is hidden`
          : `${s.name} shown on the public portfolio`);
      await load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  function updateMilestone(index: number, patch: Partial<SkillMilestone>) {
    setForm((current) => ({
      ...current,
      milestones: current.milestones.map((milestone, i) => (i === index ? { ...milestone, ...patch } : milestone)),
    }));
  }

  return (
    <div className="admin-grid">
      <form onSubmit={save} className="stack">
        <h2>{editId ? "Edit skill" : "Add a skill or tool"}</h2>
        <label>
          Name
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </label>
        <label>
          Category
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required>
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.name}>{category.name}{category.isVisible ? "" : " (hidden)"}</option>
            ))}
          </select>
          {categories.length === 0 && <span className="muted">Create a category in the Categories tab first.</span>}
        </label>
        <label>
          Level: {form.level} of 5
          <input type="range" min={1} max={5} value={form.level} onChange={(e) => setForm({ ...form, level: Number(e.target.value) })} />
        </label>
        <label>
          Icon text or logo URL <span className="muted">(optional)</span>
          <input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} maxLength={300} placeholder="Emoji, short text, or image URL" />
        </label>
        <label>
          Upload a logo image <span className="muted">(JPG, PNG, WebP or GIF, up to 3 MB)</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={uploadingIcon}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              void uploadIcon(file);
            }}
          />
        </label>
        {form.icon && /^(https?:\/\/|\/)/i.test(form.icon) && (
          <div className="skill-logo-preview">
            <div className="skill-logo-preview-circle">
              <img src={assetUrl(form.icon)} alt="Skill logo preview" />
            </div>
            <button type="button" className="link-btn danger" onClick={() => setForm({ ...form, icon: "" })}>
              Remove logo
            </button>
          </div>
        )}
        <label>
          Short description
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={600} />
        </label>
        <label>
          Learning story
          <textarea
            rows={4}
            value={form.learningStory}
            onChange={(e) => setForm({ ...form, learningStory: e.target.value })}
            maxLength={1200}
            placeholder="How did you learn this, and what are you exploring now?"
          />
        </label>
        <label>
          Date learned
          <input type="date" value={form.learnedAt} onChange={(e) => setForm({ ...form, learnedAt: e.target.value })} required />
        </label>
        <fieldset className="milestone-editor">
          <legend>Growth milestones <span className="muted">(optional)</span></legend>
          <p className="muted">Add real moments in your learning journey, from first steps to project work.</p>
          {form.milestones.map((milestone, index) => (
            <div className="milestone-fields" key={milestone.id ?? index}>
              <div className="milestone-head">
                <strong>Milestone {index + 1}</strong>
                <button
                  type="button"
                  className="link-btn danger"
                  onClick={() => setForm((current) => ({ ...current, milestones: current.milestones.filter((_, i) => i !== index) }))}
                >
                  Remove
                </button>
              </div>
              <label>
                Title
                <input value={milestone.title} onChange={(e) => updateMilestone(index, { title: e.target.value })} maxLength={100} required />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={milestone.achievedAt.slice(0, 10)}
                  onChange={(e) => updateMilestone(index, { achievedAt: e.target.value })}
                  required
                />
              </label>
              <label>
                Details <span className="muted">(optional)</span>
                <textarea
                  rows={2}
                  value={milestone.detail ?? ""}
                  onChange={(e) => updateMilestone(index, { detail: e.target.value })}
                  maxLength={600}
                />
              </label>
            </div>
          ))}
          <button
            type="button"
            className="link-btn"
            disabled={form.milestones.length >= 20}
            onClick={() => setForm((current) => ({
              ...current,
              milestones: [...current.milestones, { title: "", detail: "", achievedAt: today() }],
            }))}
          >
            + Add milestone
          </button>
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={form.isLearning} onChange={(e) => setForm({ ...form, isLearning: e.target.checked })} />
          I am learning this right now
        </label>
        {msg && <p role="status">{msg}</p>}
        <div className="row">
          <button className="btn" disabled={uploadingIcon}>{editId ? "Save changes" : "Add skill"}</button>
          {editId && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setEditId(null);
                setForm(emptySkill());
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <ul className="admin-list">
        {skills.map((s) => {
          const categoryHidden = categories.some((category) => category.name === s.category && !category.isVisible);
          const publicVisible = s.isVisible && !categoryHidden;
          const status = s.isVisible ? (categoryHidden ? "Hidden by category" : "Visible") : "Hidden";
          return (
            <li key={s.id}>
              <div>
                <strong>{s.name}</strong> <span className="muted">{s.category}, level {s.level}</span>
                {s.isLearning && <span className="badge">Learning now</span>}
                <span className={`visibility-status${publicVisible ? "" : " is-hidden"}`}>{status}</span>
              </div>
              <div className="row">
                <button className="link-btn" onClick={() => toggleVisibility(s)}>
                  {s.isVisible ? "Hide" : "Show"}
                </button>
                <button className="link-btn" onClick={() => edit(s)}>
                  Edit
                </button>
                <button className="link-btn danger" onClick={() => remove(s)}>
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- Categories ---------- */
function CategoriesTab() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");

  const load = () => api.get<Category[]>("/categories/admin").then(setCategories);
  useEffect(() => {
    load().catch((err: Error) => setMessage(err.message));
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    try {
      await api.post<Category>("/categories", { name });
      setName("");
      setMessage("Category added");
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function saveEdit(category: Category) {
    const trimmedName = editCategoryName.trim();
    if (!trimmedName) {
      setMessage("Enter a category name");
      return;
    }
    setMessage("");
    try {
      await api.put(`/categories/${category.id}`, { name: trimmedName });
      setEditCategoryId(null);
      setEditCategoryName("");
      setMessage("Category updated");
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  function beginEdit(category: Category) {
    setEditCategoryId(category.id);
    setEditCategoryName(category.name);
    setMessage("");
  }

  async function remove(category: Category) {
    const skillImpact = category.skillCount > 0
      ? ` This will also delete ${category.skillCount} ${category.skillCount === 1 ? "skill" : "skills"}, their skill reviews and milestones, and those skill links from projects.`
      : "";
    if (!confirm(`Delete the ${category.name} category?${skillImpact} This cannot be undone.`)) return;
    setMessage("");
    try {
      const { deletedSkills } = await api.del<{ deletedSkills: number }>(`/categories/${category.id}`);
      setMessage(`Category removed${deletedSkills ? `; ${deletedSkills} ${deletedSkills === 1 ? "skill" : "skills"} deleted` : ""}`);
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function toggleVisibility(category: Category) {
    setMessage("");
    try {
      await api.patch(`/categories/${category.id}/visibility`, { isVisible: !category.isVisible });
      setMessage(`${category.name} ${category.isVisible ? "hidden from" : "shown on"} the public portfolio`);
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <div className="admin-grid category-admin">
      <form onSubmit={add} className="stack">
        <h2>Manage categories</h2>
        <p className="muted">Create categories for your skills and tools. Hide a category to temporarily remove it and all its skills from the public portfolio without deleting anything. Delete category only when you intentionally want to delete the category and every skill inside it.</p>
        <label>
          New category
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="e.g. Cloud & DevOps" />
        </label>
        <button className="btn">Add category</button>
        {message && <p role="status">{message}</p>}
      </form>

      <section>
        <h2>Your categories</h2>
        {!categories && <p className="muted">Loading categories…</p>}
        {categories?.length === 0 && <p className="muted">No categories yet. Add your first one.</p>}
        {categories && categories.length > 0 && (
          <ul className="admin-list category-list">
            {categories.map((category) => (
              <li key={category.id}>
                <div>
                  {editCategoryId === category.id ? (
                    <div className="category-inline-edit">
                      <input value={editCategoryName} onChange={(e) => setEditCategoryName(e.target.value)} maxLength={40} aria-label={`Edit ${category.name}`} />
                      <button type="button" className="btn small" onClick={() => void saveEdit(category)}>Save</button>
                      <button type="button" className="link-btn" onClick={() => { setEditCategoryId(null); setEditCategoryName(""); }}>Cancel</button>
                    </div>
                  ) : (
                    <>
                      <strong>{category.name}</strong>
                      <span className="muted"> · {category.skillCount} {category.skillCount === 1 ? "skill" : "skills"}</span>
                      <span className={`visibility-status${category.isVisible ? "" : " is-hidden"}`}>{category.isVisible ? "Visible" : "Hidden"}</span>
                      {!category.isVisible && <p className="muted category-note">This category and its skills are hidden from the public portfolio.</p>}
                      {category.skillCount > 0 && <p className="muted category-note">Removing this category deletes these skills and their skill-specific data.</p>}
                    </>
                  )}
                </div>
                <div className="row">
                  {editCategoryId !== category.id && (
                    <button className="link-btn" onClick={() => beginEdit(category)}>Edit</button>
                  )}
                  <button className="link-btn" onClick={() => toggleVisibility(category)}>
                    {category.isVisible ? "Hide" : "Show"}
                  </button>
                  <button className="link-btn danger" onClick={() => remove(category)}>
                    Delete category
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Company tree ---------- */
interface CompanyForm {
  name: string;
  industryId: number | "";
  role: string;
  location: string;
  locationType: "" | "On-site" | "Hybrid" | "Remote";
  employmentType: "" | "Full-time" | "Part-time" | "Self-employed" | "Freelance" | "Contract" | "Internship" | "Apprenticeship" | "Volunteer" | "Seasonal";
  description: string;
  websiteUrl: string;
  logoUrl: string;
  startedAt: string;
  endedAt: string;
  isCurrent: boolean;
}

const emptyCompany = (): CompanyForm => ({
  name: "",
  industryId: "",
  role: "",
  location: "",
  locationType: "",
  employmentType: "",
  description: "",
  websiteUrl: "",
  logoUrl: "",
  startedAt: "",
  endedAt: "",
  isCurrent: false,
});

function ExperienceTab() {
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [industryName, setIndustryName] = useState("");
  const [editIndustryId, setEditIndustryId] = useState<number | null>(null);
  const [companyForm, setCompanyForm] = useState<CompanyForm>(emptyCompany);
  const [editCompanyId, setEditCompanyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingIndustry, setSavingIndustry] = useState(false);

  async function load() {
    const [industryResult, companyResult] = await Promise.allSettled([
      api.get<Industry[]>("/industries/admin"),
      api.get<Company[]>("/companies/admin"),
    ]);
    if (industryResult.status === "fulfilled") setIndustries(industryResult.value);
    if (companyResult.status === "fulfilled") setCompanies(companyResult.value);
    if (industryResult.status === "rejected") throw industryResult.reason;
    if (companyResult.status === "rejected") throw companyResult.reason;
  }

  async function addIndustryToList(industry: Industry) {
    setIndustries((current) => {
      if (current.some((item) => item.id === industry.id)) return current;
      return [...current, industry].sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  useEffect(() => {
    load().catch((err: Error) => setMessage(err.message));
  }, []);

  async function saveIndustry(e: FormEvent) {
    e.preventDefault();
    const name = industryName.trim();
    if (!name) {
      setMessage("Enter an industry name");
      return;
    }
    setMessage("");
    try {
      setSavingIndustry(true);
      if (editIndustryId) {
        await api.put(`/industries/${editIndustryId}`, { name });
        setIndustries((current) => current.map((industry) => industry.id === editIndustryId ? { ...industry, name } : industry));
      } else {
        const created = await api.post<Industry>("/industries", { name });
        addIndustryToList(created);
      }
      setIndustryName("");
      setEditIndustryId(null);
      setMessage(editIndustryId ? "Industry updated" : "Industry added");
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSavingIndustry(false);
    }
  }

  async function removeIndustry(industry: Industry) {
    if (industry.companyCount > 0) return;
    if (!confirm(`Delete the ${industry.name} industry?`)) return;
    setMessage("");
    try {
      await api.del(`/industries/${industry.id}`);
      setMessage("Industry deleted");
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function saveCompany(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    const body = {
      ...companyForm,
      industryId: Number(companyForm.industryId),
      role: companyForm.role.trim() || null,
      location: companyForm.location.trim() || null,
      locationType: companyForm.locationType || null,
      employmentType: companyForm.employmentType || null,
      description: companyForm.description.trim() || null,
      websiteUrl: companyForm.websiteUrl.trim() || null,
      logoUrl: companyForm.logoUrl.trim() || null,
      startedAt: companyForm.startedAt ? new Date(companyForm.startedAt).toISOString() : null,
      endedAt: companyForm.endedAt ? new Date(companyForm.endedAt).toISOString() : null,
    };
    try {
      if (editCompanyId) await api.put(`/companies/${editCompanyId}`, body);
      else await api.post("/companies", body);
      setCompanyForm(emptyCompany());
      setEditCompanyId(null);
      setMessage(editCompanyId ? "Company updated" : "Company added");
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function uploadCompanyLogo(file: File | undefined) {
    if (!file) return;
    const data = new FormData();
    data.append("image", file);
    setUploadingLogo(true);
    setMessage("");
    try {
      const { url } = await api.post<{ url: string }>("/upload", data);
      setCompanyForm((current) => ({ ...current, logoUrl: url }));
      setMessage("Company logo uploaded. Save the company to apply it.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setUploadingLogo(false);
    }
  }

  function editCompany(company: Company) {
    setEditCompanyId(company.id);
    setCompanyForm({
      name: company.name,
      industryId: company.industryId,
      role: company.role ?? "",
      location: company.location ?? "",
      locationType: company.locationType ?? "",
      employmentType: company.employmentType ?? "",
      description: company.description ?? "",
      websiteUrl: company.websiteUrl ?? "",
      logoUrl: company.logoUrl ?? "",
      startedAt: company.startedAt?.slice(0, 10) ?? "",
      endedAt: company.endedAt?.slice(0, 10) ?? "",
      isCurrent: company.isCurrent,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function removeCompany(company: Company) {
    if (!confirm(`Delete ${company.name} from your company tree?`)) return;
    setMessage("");
    try {
      await api.del(`/companies/${company.id}`);
      setMessage("Company deleted");
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <div className="admin-grid experience-admin">
      <div className="experience-forms">
        <form onSubmit={saveIndustry} className="stack experience-form">
          <h2>{editIndustryId ? "Edit industry" : "Add an industry"}</h2>
          <label>
            Industry name
            <input value={industryName} onChange={(e) => setIndustryName(e.target.value)} maxLength={60} required placeholder="e.g. Information Technology" />
          </label>
          <div className="row">
            <button className="btn" disabled={savingIndustry}>{savingIndustry ? "Saving..." : editIndustryId ? "Save industry" : "Add industry"}</button>
            {editIndustryId && (
              <button type="button" className="link-btn" onClick={() => { setEditIndustryId(null); setIndustryName(""); }}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <form onSubmit={saveCompany} className="stack experience-form">
          <h2>{editCompanyId ? "Edit company" : "Add a company"}</h2>
          <label>
            Company name
            <input value={companyForm.name} onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })} maxLength={100} required />
          </label>
          <label>
            Industry
            <select value={companyForm.industryId} onChange={(e) => setCompanyForm({ ...companyForm, industryId: e.target.value ? Number(e.target.value) : "" })} required>
              <option value="">Choose an industry</option>
              {industries.map((industry) => <option key={industry.id} value={industry.id}>{industry.name}</option>)}
            </select>
          </label>
          <label>
            Role or relationship <span className="muted">(optional)</span>
            <input value={companyForm.role} onChange={(e) => setCompanyForm({ ...companyForm, role: e.target.value })} maxLength={100} placeholder="e.g. IT Support Specialist" />
          </label>
          <label>
            Location (optional)
            <input value={companyForm.location} onChange={(e) => setCompanyForm({ ...companyForm, location: e.target.value })} maxLength={150} placeholder="e.g. Lagos, Nigeria" />
          </label>
          <label>
            Location type
            <select value={companyForm.locationType} onChange={(e) => setCompanyForm({ ...companyForm, locationType: e.target.value as CompanyForm["locationType"] })}>
              <option value="">Choose location type</option>
              <option value="On-site">On-site</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
            </select>
          </label>
          <label>
            Employment type
            <select value={companyForm.employmentType} onChange={(e) => setCompanyForm({ ...companyForm, employmentType: e.target.value as CompanyForm["employmentType"] })}>
              <option value="">Choose employment type</option>
              {(["Full-time", "Part-time", "Self-employed", "Freelance", "Contract", "Internship", "Apprenticeship", "Volunteer", "Seasonal"] as const).map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </label>
          <label>
            Website <span className="muted">(optional)</span>
            <input type="url" value={companyForm.websiteUrl} onChange={(e) => setCompanyForm({ ...companyForm, websiteUrl: e.target.value })} placeholder="https://" />
          </label>
          <label>
            Company logo <span className="muted">(JPG, PNG, WebP or GIF, up to 3 MB)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={uploadingLogo}
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                void uploadCompanyLogo(file);
              }}
            />
          </label>
          {companyForm.logoUrl && (
            <div className="company-logo-preview">
              <img src={companyForm.logoUrl} alt="Company logo preview" />
              <button type="button" className="link-btn danger" onClick={() => setCompanyForm({ ...companyForm, logoUrl: "" })}>
                Remove logo
              </button>
            </div>
          )}
          <div className="experience-dates">
            <label>
              Start date <span className="muted">(optional)</span>
              <input type="date" value={companyForm.startedAt} onChange={(e) => setCompanyForm({ ...companyForm, startedAt: e.target.value })} />
            </label>
            {!companyForm.isCurrent && (
              <label>
                End date <span className="muted">(optional)</span>
                <input type="date" min={companyForm.startedAt || undefined} value={companyForm.endedAt} onChange={(e) => setCompanyForm({ ...companyForm, endedAt: e.target.value })} />
              </label>
            )}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={companyForm.isCurrent}
              onChange={(e) => setCompanyForm({ ...companyForm, isCurrent: e.target.checked, endedAt: e.target.checked ? "" : companyForm.endedAt })}
            />
            I currently work with this company
          </label>
          <label>
            Notes <span className="muted">(optional)</span>
            <textarea rows={3} value={companyForm.description} onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })} maxLength={600} />
          </label>
          {industries.length === 0 && <p className="muted">Add an industry before adding a company.</p>}
          <div className="row">
            <button className="btn" disabled={industries.length === 0 || uploadingLogo}>{editCompanyId ? "Save company" : "Add company"}</button>
            {editCompanyId && (
              <button type="button" className="link-btn" onClick={() => { setEditCompanyId(null); setCompanyForm(emptyCompany()); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
        {message && <p role="status">{message}</p>}
      </div>

      <div className="experience-lists">
        <section>
          <h2>Industries</h2>
          {industries.length === 0 && <p className="muted">No industries yet.</p>}
          <ul className="admin-list">
            {industries.map((industry) => (
              <li key={industry.id}>
                <div><strong>{industry.name}</strong><span className="muted"> · {industry.companyCount} {industry.companyCount === 1 ? "company" : "companies"}</span></div>
                <div className="row">
                  <button className="link-btn" onClick={() => { setEditIndustryId(industry.id); setIndustryName(industry.name); }}>Edit</button>
                  <button className="link-btn danger" disabled={industry.companyCount > 0} title={industry.companyCount ? "Delete or move its companies first" : undefined} onClick={() => removeIndustry(industry)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Companies</h2>
          {companies.length === 0 && <p className="muted">No companies yet.</p>}
          <ul className="admin-list">
            {companies.map((company) => (
              <li key={company.id}>
                <div>
                  <strong>{company.name}</strong>
                  <span className="muted"> · {company.industry.name}{company.role ? ` · ${company.role}` : ""}</span>
                  <span className={`company-current${company.isCurrent ? "" : " is-past"}`}>{company.isCurrent ? "Current" : "Past"}</span>
                </div>
                <div className="row">
                  <button className="link-btn" onClick={() => editCompany(company)}>Edit</button>
                  <button className="link-btn danger" onClick={() => removeCompany(company)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/* ---------- CV ---------- */
function ResumeTab() {
  const [resume, setResume] = useState<ResumeFile | null>(null);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  async function load() {
    setResume(await api.get<ResumeFile>("/resume"));
  }

  useEffect(() => {
    load().catch((err: Error) => setMessage(err.message));
  }, []);

  async function upload(file: File | undefined) {
    if (!file) return;
    const data = new FormData();
    data.append("resume", file);
    setUploading(true);
    setMessage("");
    try {
      setResume(await api.post<ResumeFile>("/resume", data));
      setMessage("CV uploaded and ready to download from the About page.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function remove() {
    if (!confirm("Remove the current CV from the About page?")) return;
    setMessage("");
    try {
      await api.del("/resume");
      setResume({ available: false, url: null });
      setMessage("CV removed");
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <section className="resume-admin stack">
      <div>
        <p className="eyebrow">ABOUT PAGE</p>
        <h2>Manage your CV</h2>
        <p className="muted">Upload a PDF CV up to 10 MB. Uploading a new file replaces the current one.</p>
      </div>
      {resume?.available && resume.url && (
        <div className="row">
          <a className="text-link" href={resume.url} target="_blank" rel="noreferrer">Open current CV <span aria-hidden="true">↗</span></a>
          <button type="button" className="link-btn danger" onClick={remove}>Remove CV</button>
        </div>
      )}
      <label>
        {resume?.available ? "Upload a replacement PDF" : "Upload a PDF CV"}
        <input
          type="file"
          accept="application/pdf,.pdf"
          disabled={uploading}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            void upload(file);
          }}
        />
      </label>
      {uploading && <p className="muted">Uploading CV…</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

/* ---------- Projects ---------- */
type ProjectMediaForm = { url: string; type: "image" | "video"; position?: number };
const emptyProject = { title: "", description: "", imageUrl: "", media: [] as ProjectMediaForm[], liveUrl: "", repoUrl: "", skillIds: [] as number[] };

function ProjectsTab() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [form, setForm] = useState(emptyProject);
  const [editId, setEditId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");

  const load = () => api.get<Project[]>("/projects/admin").then(setProjects);
  useEffect(() => {
    load();
    api.get<Skill[]>("/skills/admin").then(setSkills);
  }, []);

  async function upload(file: File | undefined) {
    if (!file) return;
    const data = new FormData();
    data.append("image", file);
    try {
      const { url } = await api.post<{ url: string }>("/upload", data);
      setForm((f) => ({ ...f, imageUrl: url }));
      setMsg("Image uploaded");
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function uploadMedia(files: FileList | null) {
    if (!files?.length) return;

    const selected = Array.from(files);
    const currentImages = form.media.filter((item) => item.type === "image").length;
    const currentVideos = form.media.filter((item) => item.type === "video").length;
    const selectedImages = selected.filter((file) => file.type.startsWith("image/"));
    const selectedVideos = selected.filter((file) => file.type.startsWith("video/"));

    if (currentVideos + selectedVideos.length > 1) {
      setMsg("A project can contain only one video.");
      return;
    }
    if (currentImages + selectedImages.length > 10) {
      setMsg("A project can contain at most 10 images.");
      return;
    }

    setMsg("Uploading project media...");
    const uploaded: ProjectMediaForm[] = [];
    for (const file of selected) {
      const data = new FormData();
      data.append("media", file);
      try {
        const { url, type } = await api.post<{ url: string; type: "image" | "video" }>("/upload/media", data);
        uploaded.push({ url, type });
      } catch (err) {
        setMsg((err as Error).message);
        return;
      }
    }
    setForm((current) => ({ ...current, media: [...current.media, ...uploaded] }));
    setMsg(`${uploaded.length} project media item${uploaded.length === 1 ? "" : "s"} added`);
  }

  function moveMedia(index: number, direction: -1 | 1) {
    setForm((current) => {
      const destination = index + direction;
      if (destination < 0 || destination >= current.media.length) return current;
      const media = [...current.media];
      [media[index], media[destination]] = [media[destination], media[index]];
      return { ...current, media };
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const orNull = (v: string) => v.trim() || null;
    const body = {
      ...form,
      media: form.media.map((item, position) => ({ ...item, position })),
      imageUrl: orNull(form.imageUrl),
      liveUrl: orNull(form.liveUrl),
      repoUrl: orNull(form.repoUrl),
    };
    try {
      if (editId) await api.put(`/projects/${editId}`, body);
      else await api.post("/projects", body);
      setMsg(editId ? "Project updated" : "Project added");
      setForm(emptyProject);
      setEditId(null);
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  function edit(p: Project) {
    setEditId(p.id);
    setForm({
      title: p.title,
      description: p.description,
      imageUrl: p.imageUrl ?? "",
      media: p.media?.map(({ url, type }) => ({ url, type })) ?? [],
      liveUrl: p.liveUrl ?? "",
      repoUrl: p.repoUrl ?? "",
      skillIds: p.skills.map((s) => s.id),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(p: Project) {
    if (!confirm(`Delete ${p.title}?`)) return;
    await api.del(`/projects/${p.id}`);
    load();
  }

  const toggle = (id: number) => setForm((f) => ({ ...f, skillIds: f.skillIds.includes(id) ? f.skillIds.filter((x) => x !== id) : [...f.skillIds, id] }));

  return (
    <div className="admin-grid">
      <form onSubmit={save} className="stack">
        <h2>{editId ? "Edit project" : "Add a project"}</h2>
        <label>
          Title
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </label>
        <label>
          Description
          <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
        </label>
        <label>
          Live link (optional)
          <input type="url" value={form.liveUrl} onChange={(e) => setForm({ ...form, liveUrl: e.target.value })} placeholder="https://" />
        </label>
        <label>
          Code link (optional)
          <input type="url" value={form.repoUrl} onChange={(e) => setForm({ ...form, repoUrl: e.target.value })} placeholder="https://github.com/" />
        </label>
        <label>
          Screenshot (JPG, PNG, WebP or GIF, up to 3 MB)
          <input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {form.imageUrl && <img className="thumb" src={form.imageUrl} alt="Uploaded screenshot preview" />}
        <label>
          Project gallery (up to 10 images and 1 video)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
            multiple
            disabled={form.media.length >= 11}
            onChange={(e) => {
              void uploadMedia(e.target.files);
              e.currentTarget.value = "";
            }}
          />
          <span className="muted">Images up to 3 MB; videos up to 20 MB. MP4 and WebM are recommended.</span>
        </label>
        {form.media.length > 0 && (
          <div className="project-media-previews">
            {form.media.map((item, index) => (
              <div className="project-media-preview" key={`${item.url}-${index}`}>
                {item.type === "video" ? (
                  <video src={item.url} controls preload="metadata" />
                ) : (
                  <img src={item.url} alt={`Project gallery item ${index + 1}`} />
                )}
                <div className="project-media-preview-actions">
                  <button type="button" className="link-btn" disabled={index === 0} onClick={() => moveMedia(index, -1)}>Move earlier</button>
                  {index === 0 && <span className="badge">Cover</span>}
                  <button type="button" className="link-btn" disabled={index === form.media.length - 1} onClick={() => moveMedia(index, 1)}>Move later</button>
                  <button type="button" className="link-btn danger" onClick={() => setForm((current) => ({ ...current, media: current.media.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <fieldset>
          <legend>Skills used</legend>
          <div className="chips">
            {skills.map((s) => (
              <label key={s.id} className={`chip pick${form.skillIds.includes(s.id) ? " on" : ""}`}>
                <input type="checkbox" checked={form.skillIds.includes(s.id)} onChange={() => toggle(s.id)} />
                {s.name}{s.isVisible ? "" : " (hidden)"}
              </label>
            ))}
          </div>
        </fieldset>
        {msg && <p role="status">{msg}</p>}
        <div className="row">
          <button className="btn">{editId ? "Save changes" : "Add project"}</button>
          {editId && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setEditId(null);
                setForm(emptyProject);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <ul className="admin-list">
        {projects.map((p) => (
          <li key={p.id}>
            <strong>{p.title}</strong>
            <div className="row">
              <button className="link-btn" onClick={() => edit(p)}>
                Edit
              </button>
              <button className="link-btn danger" onClick={() => remove(p)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Reviews ---------- */
function ReviewsTab() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const load = () => api.get<Review[]>("/reviews/admin").then(setReviews);
  useEffect(() => {
    load();
  }, []);

  const pending = reviews.filter((r) => !r.approved);
  const approved = reviews.filter((r) => r.approved);

  const item = (r: Review) => (
    <li key={r.id} className="review-admin">
      <div className="review-head">
        <strong>{r.name}</strong>
        <Stars value={r.rating} />
        <span className="muted">
          on {r.skill?.name ?? r.project?.title}, {formatDate(r.createdAt, true)}
        </span>
      </div>
      <p>{r.comment}</p>
      <div className="row">
        {!r.approved && (
          <button
            className="btn small"
            onClick={async () => {
              await api.patch(`/reviews/${r.id}/approve`);
              load();
            }}
          >
            Approve
          </button>
        )}
        <button
          className="link-btn danger"
          onClick={async () => {
            if (!confirm("Delete this review?")) return;
            await api.del(`/reviews/${r.id}`);
            load();
          }}
        >
          Delete
        </button>
      </div>
    </li>
  );

  return (
    <div className="stack">
      <h2>Waiting for approval ({pending.length})</h2>
      {pending.length === 0 ? <p className="muted">Nothing to review right now.</p> : <ul className="admin-list">{pending.map(item)}</ul>}
      <h2>Published ({approved.length})</h2>
      {approved.length === 0 ? <p className="muted">No published reviews yet.</p> : <ul className="admin-list">{approved.map(item)}</ul>}
    </div>
  );
}
