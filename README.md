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
2. Open `/admin`, delete the sample skill, project and review, and add your own. Use the **Categories** tab to add, hide, show or remove categories; hiding a category also hides its skills from public pages, without deleting them. Use **Hide/Show** beside a skill to control its visibility independently. Removing a category still deletes its skills, skill reviews and milestones, and project links to those skills; projects themselves remain.
3. Use the **Company tree** tab to add and edit industries and companies. Upload a company logo, add an optional role, dates, website and notes, and mark current work so it appears separately from past experience on the home page.
4. When you learn something new, add it under **Skills and tools** and tick "I am learning this right now". It gets a glowing ring on the map and appears in the timeline.
5. Add a **Learning story** and dated **Growth milestones** to show how you learned a skill and what you have built with it. Upload a JPG, PNG, WebP or GIF logo (up to 3 MB) in the skill editor; logos are scaled to fit fully inside the skill-map circles. You can also use a short text/emoji icon. Link the skill to projects in the Projects tab to show evidence of using it.
6. Use **Admin, CV** to upload or replace your PDF CV (up to 10 MB). The About page displays a download link when a CV is available.

## How reviews work

Visitors rate and comment on a skill (click it on the map) or a project. A skill detail shows its learning story, milestones, linked projects, and approved reviews together. Reviews stay hidden until you approve them in **Admin, Reviews**. A hidden form field and a rate limit block most spam.

## Folder structure

```
portfolio/
├── package.json              runs server and client together
├── server/
│   ├── .env.example          copy to .env
│   ├── prisma/
│   │   ├── schema.sqlite.prisma  local development schema
│   │   ├── schema.prisma     PostgreSQL production schema
│   │   └── seed.ts           sample data
│   ├── uploads/              project screenshots, skill logos and company logos land here
│   └── src/
│       ├── index.ts          app setup
│       ├── db.ts, utils.ts
│       ├── middleware/auth.ts    admin check (JWT)
│       └── routes/           auth, categories, skills, industries, companies, resume, projects, reviews, upload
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
| GET | `/api/skills`, `/api/skills/:id` | public (visible skills only) |
| GET | `/api/skills/admin`, `/api/skills/admin/:id` | admin |
| POST, PUT, DELETE | `/api/skills`, `/api/skills/:id` | admin |
| PATCH | `/api/skills/:id/visibility` | admin |
| GET | `/api/categories` | public (visible categories only) |
| GET | `/api/categories/admin` | admin |
| POST, DELETE | `/api/categories`, `/api/categories/:id` | admin |
| PATCH | `/api/categories/:id/visibility` | admin |
| GET | `/api/industries`, `/api/companies` | public |
| GET | `/api/industries/admin`, `/api/companies/admin` | admin |
| POST, PUT, DELETE | `/api/industries`, `/api/industries/:id` | admin |
| POST, PUT, DELETE | `/api/companies`, `/api/companies/:id` | admin |
| GET | `/api/resume` | public |
| POST, DELETE | `/api/resume` | admin |
| GET | `/api/projects`, `/api/projects/:id` | public (visible skills only) |
| GET | `/api/projects/admin` | admin |
| POST, PUT, DELETE | `/api/projects`, `/api/projects/:id` | admin |
| POST | `/api/reviews` | public (held for approval) |
| GET | `/api/reviews/admin` | admin |
| PATCH | `/api/reviews/:id/approve` | admin |
| DELETE | `/api/reviews/:id` | admin |
| POST | `/api/upload` | admin (image, max 3 MB) |
| POST | `/api/auth/login` | public |

## Going live

### Deploy to Render

The checked-in [`render.yaml`](render.yaml) provisions the web service and PostgreSQL database. It runs the API and built website in one web service; local development continues to use SQLite.

1. Push the project to GitHub.
2. In Render, choose **New > Blueprint**, connect the repository, and apply the blueprint.
3. When prompted, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to your admin sign-in credentials.
4. Set `CLIENT_ORIGIN` to the public URL Render assigns, for example `https://portfolio.onrender.com`. The URL can be entered after the first deploy, and the service can then be redeployed.

If the frontend is deployed as a separate Render Static Site, set `VITE_API_URL` to the backend Web Service URL (for example `https://oluwatobiloba-portfolio.onrender.com`) in the frontend service's Environment settings, then clear the build cache and redeploy. The repository's `client/.env.production` also contains this portfolio's backend URL.

The blueprint's free PostgreSQL database is temporary and expires. For a permanent portfolio, upgrade the database or use a persistent PostgreSQL provider.

### Manual Render setup

Use this setup if you are not using the Blueprint.

1. Push the project to a GitHub repository. In Render, create a **PostgreSQL** database and a **Web Service** from that repository. Put both in the same region.
2. Set the Web Service's **Root Directory** to the repository root. Use these commands:

   **Build command**
   ```bash
   npm install --include=dev --prefix server && npm install --include=dev --prefix client && npm --prefix server run db:generate:render && npm --prefix client run build
   ```

   **Start command**
   ```bash
   npm --prefix server run db:verify:render && npm --prefix server run start:render
   ```

   Set the health check path to `/api/health`.
3. Add these environment variables to the Web Service:

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | The database's **Internal Database URL** from Render |
   | `JWT_SECRET` | A new, long random secret; generate locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `ADMIN_EMAIL` | The email address you will use to sign in at `/admin` |
   | `ADMIN_PASSWORD` | A unique, strong password for the admin account |
   | `CLIENT_ORIGIN` | Your deployed service URL, e.g. `https://your-service.onrender.com` |
   | `UPLOAD_DIR` | `/var/data/uploads` when using a disk; otherwise `uploads` (uploads will not persist without a disk) |
4. The free Blueprint does not include persistent storage. To retain uploads across deploys/restarts, upgrade the Web Service to a paid instance, add a Render disk mounted at `/var/data`, and set `UPLOAD_DIR=/var/data/uploads`. Without a disk, uploaded files can disappear whenever the service restarts or deploys.

For permanent media storage without a Render disk, create a Cloudinary account and set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend Environment variables. Skill logos, company logos, project images and project videos are then stored on Cloudinary. Existing local files continue to work, but previously deleted Render uploads must be re-uploaded.
5. Deploy. The start command creates/updates the PostgreSQL tables before starting the server. Open the service URL, check `/api/health`, then sign in at `/admin`.

Render's free PostgreSQL databases are temporary and expire; choose a durable database plan or a PostgreSQL provider with suitable persistence for a live portfolio. The existing local SQLite database is not automatically copied to PostgreSQL. If it contains content you want to keep, export/migrate it before switching visitors to the deployed site. The production database schema is `server/prisma/schema.prisma`; local setup uses `server/prisma/schema.sqlite.prisma`.

Never put production credentials in `.env.example` or commit them to Git. If any real credentials were previously committed or shared, rotate them before deploying.
