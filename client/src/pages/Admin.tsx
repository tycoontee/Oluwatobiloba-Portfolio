import { FormEvent, useEffect, useState } from "react";
import { api, formatDate, getToken, setToken } from "../api";
import type { Category, Project, Review, Skill, SkillDetail, SkillMilestone } from "../types";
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
type Tab = "skills" | "projects" | "reviews" | "categories";

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("skills");
  return (
    <div className="page">
      <div className="admin-head">
        <h1>Admin</h1>
        <button className="link-btn" onClick={onLogout}>
          Sign out
        </button>
      </div>
      <div className="tabs" role="tablist">
        {(["skills", "projects", "reviews", "categories"] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
            {t === "skills" ? "Skills and tools" : t === "projects" ? "Projects" : t === "reviews" ? "Reviews" : "Categories"}
          </button>
        ))}
      </div>
      {tab === "skills" && <SkillsTab />}
      {tab === "projects" && <ProjectsTab />}
      {tab === "reviews" && <ReviewsTab />}
      {tab === "categories" && <CategoriesTab />}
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

  const load = () => api.get<Skill[]>("/skills").then(setSkills);
  const loadCategories = () => api.get<Category[]>("/categories").then(setCategories);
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
      const detail = await api.get<SkillDetail>(`/skills/${s.id}`);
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
              <option key={category.id} value={category.name}>{category.name}</option>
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
              <img src={form.icon} alt="Skill logo preview" />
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
        {skills.map((s) => (
          <li key={s.id}>
            <div>
              <strong>{s.name}</strong> <span className="muted">{s.category}, level {s.level}</span>
              {s.isLearning && <span className="badge">Learning now</span>}
            </div>
            <div className="row">
              <button className="link-btn" onClick={() => edit(s)}>
                Edit
              </button>
              <button className="link-btn danger" onClick={() => remove(s)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Categories ---------- */
function CategoriesTab() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const load = () => api.get<Category[]>("/categories").then(setCategories);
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

  async function remove(category: Category) {
    const skillImpact = category.skillCount > 0
      ? ` This will also delete ${category.skillCount} ${category.skillCount === 1 ? "skill" : "skills"}, their skill reviews and milestones, and those skill links from projects.`
      : "";
    if (!confirm(`Remove the ${category.name} category?${skillImpact} This cannot be undone.`)) return;
    setMessage("");
    try {
      const { deletedSkills } = await api.del<{ deletedSkills: number }>(`/categories/${category.id}`);
      setMessage(`Category removed${deletedSkills ? `; ${deletedSkills} ${deletedSkills === 1 ? "skill" : "skills"} deleted` : ""}`);
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <div className="admin-grid category-admin">
      <form onSubmit={add} className="stack">
        <h2>Manage categories</h2>
        <p className="muted">Create categories for your skills and tools. Removing a category also deletes its skills, their reviews and milestones, and skill links from projects.</p>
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
                  <strong>{category.name}</strong>
                  <span className="muted"> · {category.skillCount} {category.skillCount === 1 ? "skill" : "skills"}</span>
                  {category.skillCount > 0 && <p className="muted category-note">Removing this category deletes these skills and their skill-specific data.</p>}
                </div>
                <button className="link-btn danger" onClick={() => remove(category)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------- Projects ---------- */
const emptyProject = { title: "", description: "", imageUrl: "", liveUrl: "", repoUrl: "", skillIds: [] as number[] };

function ProjectsTab() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [form, setForm] = useState(emptyProject);
  const [editId, setEditId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");

  const load = () => api.get<Project[]>("/projects").then(setProjects);
  useEffect(() => {
    load();
    api.get<Skill[]>("/skills").then(setSkills);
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

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const orNull = (v: string) => v.trim() || null;
    const body = { ...form, imageUrl: orNull(form.imageUrl), liveUrl: orNull(form.liveUrl), repoUrl: orNull(form.repoUrl) };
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
    setForm({ title: p.title, description: p.description, imageUrl: p.imageUrl ?? "", liveUrl: p.liveUrl ?? "", repoUrl: p.repoUrl ?? "", skillIds: p.skills.map((s) => s.id) });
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
        <fieldset>
          <legend>Skills used</legend>
          <div className="chips">
            {skills.map((s) => (
              <label key={s.id} className={`chip pick${form.skillIds.includes(s.id) ? " on" : ""}`}>
                <input type="checkbox" checked={form.skillIds.includes(s.id)} onChange={() => toggle(s.id)} />
                {s.name}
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
