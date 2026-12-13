# OpenDirector

> An open-source AI video studio with a 9-agent director pipeline — from a one-line idea to a fully rendered video with voiceover, BGM, and storyboard.

[English](./README.md) | [中文](./README_CN.md)

🌐 **Official Website**: [https://od.pynoai.com](https://od.pynoai.com)

---

## What is OpenDirector?

OpenDirector is a **Docker-first, self-hosted** AI video production studio. Describe your idea in one sentence, and a team of 9 specialized AI agents collaborate to produce a complete video — with optional web research, a storyboard, character designs, voiceover, background music, and rendered output.

Just `docker compose up` and start creating.

---

## Screenshots

| AI Director Chat | Batch Production |
|:---:|:---:|
| ![AI Director](assets/web.jpg) | ![Batch](assets/web2.jpeg) |
| **Creation Editor** | **Storyboard Preview** |
| ![Creation Editor](assets/web3.jpg) | ![Storyboard Preview](assets/web4.jpg) |

---

## Demo Videos

<table>
  <tr>
    <td width="50%">
      <video src="https://github.com/user-attachments/assets/8cdf67d1-f1d3-460e-9c62-43d26c5ab20e" controls muted playsinline width="100%"></video>
    </td>
    <td width="50%">
      <video src="https://github.com/user-attachments/assets/0ac73afe-116a-4ba0-9f8a-769c55d78b47" controls muted playsinline width="100%"></video>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <video src="https://github.com/user-attachments/assets/2fb8f97e-e3cc-4ce7-ae4d-7dced1689197" controls muted playsinline width="100%"></video>
    </td>
    <td width="50%">
      <video src="https://github.com/user-attachments/assets/645c9f16-c64f-4e1c-a766-0b03b9837d9b" controls muted playsinline width="100%"></video>
    </td>
  </tr>
</table>


---

## How It Works

```
Your Idea
   |
   v
[Research Agent] --> [Script Agent] --> [Art Style Agent] --> [Storyboard Agent]
                                                            |
                                                            v
[Character Agent] --> [Location Agent] --> [Voice Agent] --> [BGM Agent]
                                                            |
                                                            v
                                                     [Media Agent]
                                                            |
                                                            v
                                                  [Render Worker] --> Final Video
```

9 specialized agents work in a pipeline:

1. **Research Agent** — uses OpenAI `web_search_preview` when needed to check known stories, factual references, brands, products, and source notes
2. **Script Agent** — generates the story outline and narrative structure, using research notes when available
3. **Art Style Agent** — selects from 34 built-in styles (e.g. Futuristic Neon Noir, Dreamscape Watercolor Anime, Documentary Realism)
4. **Storyboard Agent** — breaks the story into scenes with shot descriptions and dialogue
5. **Character Agent** — designs characters with visual prompts and assigns voice profiles
6. **Location Agent** — creates environment concepts for each scene
7. **Voice Agent** — assigns TTS voices matched to character personality and gender
8. **BGM Agent** — generates background music based on story atmosphere
9. **Media Agent** — orchestrates image/voice/music generation into final assets

Each agent is a LangGraph node that streams its output in real-time — you can watch the plan build step by step.
The shared graph state now includes a `research` field with notes, cautions, and sources. The Script Agent consumes those notes without copying source text.

---

## Features

### Creative Mode (AI Director Full Workflow)

- Input one sentence, AI director auto-generates complete plan: brief, story, storyboard, voiceover, images, BGM
- Optional web research for known stories, factual references, brands, products, and public information
- **34 built-in art styles** across 9 categories: Cinematic, Commercial, Futuristic, Retro, Anime, 3D, Illustration, Realistic, Experimental
- **AI-generated story scripts**, editable manually
- **AI voiceover** with multiple voice options, real-time preview
- **AI background music**, auto-generated based on story atmosphere
- **Storyboard preview** with image + voiceover + BGM synced playback
- Support **16:9 / 9:16 / 1:1** aspect ratios
- Export at **480p / 720p / 1080p**

### Batch Mode (Short Video Mass Production)

- Input topics, **AI auto-generates multiple scripts**, batch produce short videos
- **Configurable clip duration** (2-10 seconds), control material switching rhythm
- Support **Chinese and English** video scripts
- **Multiple narration voices** through PynoAI
- **Subtitle generation** with customizable font, size, color, position, stroke
- **Background music** — random or specified local files, adjustable volume
- Video materials are **HD and royalty-free** (Pexels / Pixabay), local files also supported
- Generate **multiple output variations** at once, pick the best one

### General

- **PynoAI gateway** for model access across writing, research, images, and speech
- **Docker one-click deploy** — `docker compose up` and you're ready
- **Fully self-hosted** — data stays on your server
- **Chinese and English UI**

---

## Quick Start

### Prerequisites

- Docker & Docker Compose
- (Optional) Node.js 20+ for local development

### One-command start

```bash
git clone https://github.com/seme-org/open-director.git
cd open-director
cp .env.example .env.prod
# Set PYNOAI_API_KEY in .env.prod
docker compose up --build
```

Then open **http://localhost:3000**.

### Default services

| Service | URL | Credentials |
|---------|-----|-------------|
| App | http://localhost:3000 | — |
| MinIO Console | http://localhost:9001 | `opendirector` / `opendirector-secret` |
| MySQL | localhost:3307 | See `.env.prod` |
| Redis | localhost:6379 | — |

---

## Connect to the PynoAI Gateway

PynoAI is the AI model platform built by the team behind Open Director. It gives you access to multiple models through one OpenAI-compatible gateway and one API key, with usage and balance managed in the console. Open Director uses it for director plans, scripts, keywords, storyboard images, voiceovers, and web research when needed.

The PynoAI website is [www.pynoai.com](https://www.pynoai.com/en). Open Director uses `https://gt.pynoai.com/v1` as its default API base URL. [Model catalog](https://www.pynoai.com/en/models) · [API quick start](https://www.pynoai.com/en/docs/quick-start)

### Register and create an API key

1. Open the PynoAI sign-in page. Sign in with Google, or enter your email, accept the terms and privacy policy, and request a six-digit verification code. Enter the code from your email. [Register or sign in](https://www.pynoai.com/en/login)
2. On your first sign-in, follow the prompts to complete your profile. Choose a personal or company account and enter your name. For a company account, also enter the company name.
3. Open **API keys**, click **Create API key**, and give it a recognizable name such as `Open Director`. Copy the full key and store it securely. [API key console](https://www.pynoai.com/en/keys)
4. Set `PYNOAI_API_KEY` as shown below. Use `.env.prod` for Docker Compose or `apps/web/.env` for local development, then start or restart Open Director. Model requests use account credit. You can top up in the PynoAI console.

```env
PYNOAI_API_KEY="your-pynoai-key"
```

The director and drafting workflows default to `kimi-k3`, and speech uses `speech-2.8-turbo`. Web research runs when needed and defaults to `gpt-5.4-mini`. Its route must support the Responses API's `web_search` tool.

Character and scene images use `/images/generations`. Storyboards with reference images send the original image files to `/images/edits`. Both default to Nano Banana 2. Set `PYNOAI_IMAGE_EDIT_MODEL` to a PynoAI model with image editing support if you change that default.

The director and batch workflows use MiniMax speech through PynoAI. Existing Edge voice IDs map to available PynoAI voices. The batch workflow estimates sentence-level subtitle timings from the generated WAV duration. Background music comes from `assets/bgm/default/`. Pexels and Pixabay keys are only for optional stock-video search.

---

## Local Development

```bash
pnpm install
pnpm db:generate
pnpm dev
```

This starts the Next.js dev server on http://localhost:3000.

### Environment files

| File | Purpose |
|------|---------|
| `.env.example` | Documented template for all variables |
| `.env` | Local machine overrides (git-ignored) |
| `.env.prod` | Docker Compose production defaults |

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                   Next.js App                   │
│  (App Router, React 19, TypeScript, Tailwind)   │
└────────┬──────────┬──────────┬──────────────────┘
         │          │          │
    ┌────▼───┐ ┌────▼───┐ ┌───▼────┐
    │ MySQL  │ │ Redis  │ │ MinIO  │
    │   8.4  │ │   7    │ │  S3    │
    └────────┘ └────┬───┘ └────────┘
                    │
              ┌─────▼──────┐
              │   Worker   │
              │ (FFCreator) │
              └────────────┘
```

### Monorepo structure

```
open-director/
├── apps/
│   ├── web/          # Next.js frontend + API routes + 9 AI agents
│   └── render/       # BullMQ render worker (FFCreator)
├── assets/
│   └── fonts/        # Subtitle rendering fonts
├── prisma/
│   └── schema.prisma # Database schema (voices, art_styles, bgms, etc.)
├── docker-compose.yml
└── package.json
```

### Media provider architecture

```
apps/web/src/server/agent/
├── media-provider.ts          # Types + factory + orchestrator
├── schemas/
│   └── research.ts            # Research notes, cautions, and source schema
├── voices.ts                  # PynoAI voice catalog
├── art-styles.ts              # Art style catalog (loaded from database)
├── providers/
│   ├── pynoai.ts              # PynoAI image and speech integration
│   ├── local-bgm.ts           # Local BGM (random track from database)
│   └── pynoai.test.ts         # Provider tests
└── graph/nodes/recipe/        # 9 LangGraph agent nodes
```

### Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| AI | LangChain + LangGraph |
| Database | Prisma + MySQL 8.4 |
| Queue | BullMQ + Redis |
| Storage | MinIO (S3-compatible) |
| Render | FFCreator (FFmpeg-based) |
| Auth | Custom credentials (Prisma-backed) |
| i18n | next-intl (English + Chinese) |

---

## Routes

### Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/chat` | AI director studio |
| `/chat/[id]` | Existing conversation |
| `/creation/[id]` | Creation editor (storyboard preview + export) |
| `/space` | User workspace |
| `/batch` | Batch video production |
| `/signin`, `/signup` | Authentication |

### API endpoints

| Endpoint | Description |
|----------|-------------|
| `/api/agent-chat` | AI director chat (streaming) |
| `/api/threads` | Thread CRUD |
| `/api/messages` | Message CRUD |
| `/api/assets` | Asset management |
| `/api/recipes/thread/[id]` | Recipe operations |
| `/api/uploads/init`, `/complete` | File upload |
| `/api/render/quick-concat` | Video render |
| `/api/jobs/[id]` | Job status |

---

## Configuration

### Required

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | Set in `.env.prod` | MySQL connection string |
| `REDIS_HOST` | `redis` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `S3_ENDPOINT` | `http://minio:9000` | S3-compatible storage endpoint |
| `S3_ACCESS_KEY_ID` | `opendirector` | S3 access key |
| `S3_SECRET_ACCESS_KEY` | `opendirector-secret` | S3 secret key |
| `S3_BUCKET` | `open-director` | S3 bucket name |

### PynoAI gateway

Visit [www.pynoai.com](https://www.pynoai.com/en). For sign-up and key setup, see [Connect to the PynoAI Gateway](#connect-to-the-pynoai-gateway).

| Variable | Default | Description |
|----------|---------|-------------|
| `PYNOAI_API_KEY` | — | Server-side PynoAI API key |
| `PYNOAI_BASE_URL` | `https://gt.pynoai.com/v1` | PynoAI gateway base URL, including `/v1` |
| `PYNOAI_MODEL` | `kimi-k3` | Director, recipe, and batch drafting model |
| `PYNOAI_RESEARCH_MODEL` | `gpt-5.4-mini` | Research model with Responses web search |
| `PYNOAI_IMAGE_MODEL` | `nano-banana-2` | Text-to-image model |
| `PYNOAI_IMAGE_EDIT_MODEL` | `nano-banana-2` | Reference-image editing model |
| `PYNOAI_TTS_MODEL` | `speech-2.8-turbo` | Speech model. Also supports `speech-2.8-hd`. |
| `PYNOAI_TTS_VOICE` | `female-shaonv` | Default voice for requests without a voice selection |
| `MEDIA_RUNNER_CONCURRENCY` | `4` | Concurrent media tasks per recipe |

### Batch mode

| Variable | Default | Description |
|----------|---------|-------------|
| `PEXELS_API_KEY` | — | Pexels API key for stock videos |
| `BATCH_DRAFT_MODEL` | `PYNOAI_MODEL` | Optional PynoAI model for batch scripts and keywords |
| `PIXABAY_API_KEY` | — | Pixabay API key for stock videos |

---

## Deployment

### Docker Compose (recommended)

```bash
docker compose up -d --build
```

This starts all services: MySQL, Redis, MinIO, web app, and render worker.

### Manual

```bash
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm build
pnpm start
```

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m "feat: add my feature"`
4. Push to the branch: `git push origin feature/my-feature`
5. Open a Pull Request

### Development guidelines

- Run `pnpm typecheck` before committing
- Run `pnpm lint` to check code style
- Follow [Conventional Commits](https://www.conventionalcommits.org/) for commit messages

---

## Roadmap

- [ ] AI Digital Human — talking-head video generation with digital avatars
- [ ] Manga Drama — comic panel animation with expression switching and camera effects
- [ ] Multi-language voiceover — expand TTS voice catalog with more languages
