# Portfolio: the Living Skill Tree

A dynamic portfolio. Visitors explore your skills as a growing map, read your projects, and leave reviews of the tools you use. You manage everything from a private admin page.

**Stack:** React + TypeScript + Vite (client), Node + Express + Prisma (server), SQLite for local development (switch to PostgreSQL for production).

## Run it

You need Node.js 18 or newer.

```bash
# 1. Create the server settings file
cp server/.env.example server/.env
#    Open server/.env and set JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD

# 2. Install, create the database, add sample data
npm install            # installs the helper that runs both apps together
npm run setup

# 3. Start both apps
npm run dev
```

- Site: http://localhost:5173
- Admin: http://localhost:5173/admin (sign in with the email and password from `server/.env`)
- API: http://localhost:4000/api/health

On Windows, run `copy server\.env.example server\.env` instead of `cp`.

## Make it yours

1. Edit `client/src/config.ts` (name, initials, profile image, headline, intro, email and social links) and the `<title>` in `client/index.html`. Replace `client/public/profile.jpg` with your own portrait, keeping the same filename or updating `profileImage` in the config.
2. Open `/admin`, delete the sample skill, project and review, and add your own. Use the **Categories** tab to add or remove categories. Removing a category also deletes its skills, skill reviews and milestones, and project links to those skills; projects themselves remain.
3. When you learn something new, add it under **Skills and tools** and tick "I am learning this right now". It gets a glowing ring on the map and appears in the timeline.
4. Add a **Learning story** and dated **Growth milestones** to show how you learned a skill and what you have built with it. Upload a JPG, PNG, WebP or GIF logo (up to 3 MB) in the skill editor; logos are scaled to fit fully inside the skill-map circles. You can also use a short text/emoji icon. Link the skill to projects in the Projects tab to show evidence of using it.

## How reviews work

Visitors rate and comment on a skill (click it on the map) or a project. A skill detail shows its learning story, milestones, linked projects, and approved reviews together. Reviews stay hidden until you approve them in **Admin, Reviews**. A hidden form field and a rate limit block most spam.

## Folder structure

```
portfolio/
├── package.json              runs server and client together
├── server/
│   ├── .env.example          copy to .env
│   ├── prisma/
│   │   ├── schema.prisma     Category, Skill, SkillMilestone, Project, Review
│   │   └── seed.ts           sample data
│   ├── uploads/              project screenshots and skill logos land here
│   └── src/
│       ├── index.ts          app setup
│       ├── db.ts, utils.ts
│       ├── middleware/auth.ts    admin check (JWT)
│       └── routes/           auth, categories, skills, projects, reviews, upload
└── client/
    ├── vite.config.ts        forwards /api and /uploads to the server
    └── src/
        ├── config.ts         your name and links
        ├── api.ts, types.ts
        ├── styles.css
        ├── components/       SkillTree, SkillPanel, Timeline, ReviewForm, ReviewList, Stars
        └── pages/            Home, Projects, Admin
```

## API

| Method | Path | Who |
| --- | --- | --- |
| GET | `/api/skills`, `/api/skills/:id` | public |
| POST, PUT, DELETE | `/api/skills`, `/api/skills/:id` | admin |
| GET | `/api/categories` | public |
| POST, DELETE | `/api/categories`, `/api/categories/:id` | admin |
| GET | `/api/projects`, `/api/projects/:id` | public |
| POST, PUT, DELETE | `/api/projects`, `/api/projects/:id` | admin |
| POST | `/api/reviews` | public (held for approval) |
| GET | `/api/reviews/admin` | admin |
| PATCH | `/api/reviews/:id/approve` | admin |
| DELETE | `/api/reviews/:id` | admin |
| POST | `/api/upload` | admin (image, max 3 MB) |
| POST | `/api/auth/login` | public |

## Going live

- **Database:** in `server/prisma/schema.prisma` change `provider` to `"postgresql"` and set `DATABASE_URL` to your hosted database (Neon, Supabase, Railway). Run `npx prisma db push` again.
- **Server:** deploy `server/` to Render or Railway. Set the same variables as `.env`, with `CLIENT_ORIGIN` set to your site's URL. Start command: `npm start`.
- **Client:** deploy `client/` to Vercel or Netlify (build command `npm run build`, output `dist`). Because the client calls `/api` on its own domain, add a rewrite from `/api/*` and `/uploads/*` to your server's URL.
- **Uploads:** most hosts wipe the server's disk on redeploy. For production, attach a persistent disk or switch the upload route to Cloudinary.
- Use a long random `JWT_SECRET` and a strong `ADMIN_PASSWORD`.
