export interface Skill {
  id: number;
  name: string;
  category: string;
  level: number;
  isVisible: boolean;
  icon?: string | null;
  description?: string | null;
  learningStory?: string | null;
  learnedAt: string;
  isLearning: boolean;
  reviewCount: number;
  avgRating: number | null;
}

export interface Category {
  id: number;
  name: string;
  isVisible: boolean;
  skillCount: number;
}

export interface Industry {
  id: number;
  name: string;
  companyCount: number;
}

export interface Company {
  id: number;
  name: string;
  role?: string | null;
  location?: string | null;
  locationType?: "On-site" | "Hybrid" | "Remote" | null;
  employmentType?: "Full-time" | "Part-time" | "Self-employed" | "Freelance" | "Contract" | "Internship" | "Apprenticeship" | "Volunteer" | "Seasonal" | null;
  description?: string | null;
  websiteUrl?: string | null;
  logoUrl?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  isCurrent: boolean;
  industryId: number;
  industry: { id: number; name: string };
}

export interface ResumeFile {
  available: boolean;
  url: string | null;
}

export interface SkillMilestone {
  id?: number;
  title: string;
  detail?: string | null;
  achievedAt: string;
}

export interface Review {
  id: number;
  name: string;
  rating: number;
  comment: string;
  createdAt: string;
  approved?: boolean;
  skill?: { name: string } | null;
  project?: { title: string } | null;
}

export interface SkillDetail extends Skill {
  milestones: SkillMilestone[];
  projects: { id: number; title: string }[];
  reviews: Review[];
}

export interface Project {
  id: number;
  title: string;
  description: string;
  imageUrl?: string | null;
  media?: { id: number; url: string; type: "image" | "video"; position?: number }[];
  liveUrl?: string | null;
  repoUrl?: string | null;
  createdAt: string;
  skills: { id: number; name: string; icon?: string | null }[];
}
