# English Drill Coach

A personal French → English vocabulary training app with hybrid grading (deterministic similarity + Mistral AI semantic evaluation).

## Tech Stack

- **Frontend:** Next.js 14+ (App Router), TypeScript, Tailwind CSS
- **Database:** SQLite via Prisma
- **AI Grading:** Mistral API
- **Validation:** Zod

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example env file and add your Mistral API key:

```bash
cp .env.example .env
```

Edit `.env` and set your key:

```
DATABASE_URL="file:./dev.db"
MISTRAL_API_KEY=your_actual_mistral_api_key
```

### 3. Run Database Migration

```bash
npx prisma migrate dev --name init
```

### 4. Seed the Database

```bash
npx prisma db seed
```

This populates the database with 11 sample French → English vocabulary entries.

### 5. Start the Dev Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Features

- **Library:** Full CRUD for vocabulary entries, bulk import from text, JSON export/import
- **Training:** 15-question random drill sessions with hybrid grading
- **Grading:** Deterministic string similarity + Mistral AI semantic evaluation with score fusion
- **Stats:** Session history, per-word performance, hardest/easiest words
- **Settings:** Session size, grading strictness, semantic grading toggle, model config

## Project Structure

```
app/              # Next.js App Router pages and API routes
├── api/          # REST API endpoints
├── play/         # Training game page
├── library/      # Vocabulary management
├── stats/        # Performance statistics
└── settings/     # App settings
components/       # Reusable UI components
lib/
├── db/           # Prisma client
├── grading/      # Grading engine (normalize, similarity, mistral, grader)
├── utils/        # Utility functions
└── validators.ts # Zod schemas
prisma/
├── schema.prisma # Database schema
└── seed.ts       # Seed data
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:seed` | Seed the database |
| `npm run db:reset` | Reset database (destructive) |

## Keyboard Shortcuts

- **Enter** — Submit answer
- **N** — Next question (in feedback screen)

## Notes

- The Mistral API key is read server-side only and never exposed to the browser
- If Mistral API fails, grading falls back to deterministic similarity scoring
- The app works with or without a Mistral API key configured
