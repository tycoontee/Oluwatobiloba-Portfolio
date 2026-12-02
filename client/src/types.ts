export interface Skill {
  id: number;
  name: string;
  category: string;
  level: number;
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
  skillCount: number;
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
  liveUrl?: string | null;
  repoUrl?: string | null;
  createdAt: string;
  skills: { id: number; name: string; icon?: string | null }[];
}
