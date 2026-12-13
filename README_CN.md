# OpenDirector

> 开源 AI 视频工作室 — 9 个 AI agent 协作，从一句话生成完整视频（含研究、分镜、配音、配乐）。

[English](./README.md) | [中文](./README_CN.md)

🌐 **官网地址**: [https://od.pynoai.com](https://od.pynoai.com)

---

## 什么是 OpenDirector？

OpenDirector 是一个 **Docker 优先、可自托管** 的 AI 视频制作工作室。用一句话描述你的想法，9 个专业 AI agent 会协作生成完整视频 — 包含可选网页研究、分镜脚本、角色设计、配音、背景音乐和渲染输出。

只需 `docker compose up` 即可开始创作。

---

## 界面预览

| AI 导演对话 | 批量生产 |
|:---:|:---:|
| ![AI 导演](assets/web.jpg) | ![批量](assets/web2.jpg) |
| **创作编辑器** | **分镜预览** |
| ![创作编辑器](assets/web3.jpg) | ![分镜预览](assets/web4.jpg) |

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

## 工作原理

```
你的想法
   |
   v
[研究agent] --> [脚本agent] --> [美术风格agent] --> [分镜agent]
                                                |
                                                v
[角色agent] --> [场景agent] --> [配音agent] --> [配乐agent]
                                                |
                                                v
                                          [媒体agent]
                                                |
                                                v
                                      [渲染 Worker] --> 最终视频
```

9 个专业agent组成流水线：

1. **研究agent** — 在需要时使用 OpenAI `web_search_preview` 检索已知故事、事实引用、品牌、产品和公开资料
2. **脚本agent** — 生成故事大纲和叙事结构，并在有研究笔记时参考使用
3. **美术风格agent** — 从 34 种内置风格中选择（如 Futuristic Neon Noir、Dreamscape Watercolor Anime、Documentary Realism 等）
4. **分镜agent** — 将故事拆分为场景，生成镜头描述和台词
5. **角色agent** — 设计角色形象，生成视觉提示词，分配配音
6. **场景agent** — 为每个场景创建环境概念图
7. **配音agent** — 根据角色性格和性别匹配 TTS 语音
8. **配乐agent** — 根据故事氛围生成背景音乐
9. **媒体agent** — 编排图片/配音/音乐生成最终素材

每个agent都是一个 LangGraph 节点，实时流式输出 — 你可以看着方案一步步构建完成。
共享图状态现在包含 `research` 字段，用于保存研究笔记、注意事项和来源；脚本agent 会消费这些笔记，但不会复制来源文本。

---

## 功能特性

### 创意模式（AI 导演全流程）

- 输入一句话，AI 导演自动生成完整方案：策划、故事、分镜、配音、配图、BGM
- 针对已知故事、事实引用、品牌、产品和公开信息，支持可选网页研究
- **34 种内置美术风格**，涵盖 9 大类：电影感、商业、未来感、复古、动漫、3D、插画、写实、实验性
- **AI 自动生成故事脚本**，支持手动编辑调整
- **AI 配音**，多种音色可选，支持实时试听
- **AI 背景音乐**，根据故事氛围自动生成
- **分镜预览**，图片 + 配音 + BGM 同步播放
- 支持 **16:9 / 9:16 / 1:1** 画面比例
- 支持 **480p / 720p / 1080p** 导出

### 批量模式（短视频批量生产）

- 输入主题，**AI 自动生成多个脚本**，批量生产短视频
- 支持 **视频片段时长设置**（2-10秒），灵活控制素材切换节奏
- 支持 **中文和英文** 视频文案
- 通过 PynoAI 提供 **多种配音音色**
- 支持 **字幕生成**，可调整字体、大小、颜色、位置、描边
- 支持 **背景音乐**，随机或指定本地音乐文件，可设置音量
- 视频素材来源 **高清无版权**（Pexels / Pixabay），也支持本地素材
- 一次生成 **多个输出变体**，选最满意的导出

### 通用特性

- **PynoAI 统一接入**，覆盖文案、联网研究、图片和语音
- **Docker 一键部署**，`docker compose up` 即可运行
- **完整自托管**，数据在你自己的服务器上
- 支持 **中英文界面**


---

## 快速开始

### 环境要求

- Docker & Docker Compose
- （可选）Node.js 20+ 用于本地开发

### 一键启动

```bash
git clone https://github.com/seme-org/open-director.git
cd open-director
cp .env.example .env.prod
# 在 .env.prod 中设置 PYNOAI_API_KEY
docker compose up --build
```

然后打开 **http://localhost:3000**。

### 默认服务

| 服务 | 地址 | 凭据 |
|------|------|------|
| 应用 | http://localhost:3000 | — |
| MinIO 控制台 | http://localhost:9001 | `opendirector` / `opendirector-secret` |
| MySQL | localhost:3307 | 见 `.env.prod` |
| Redis | localhost:6379 | — |

---

## PynoAI 网关接入

PynoAI 和 Open Director 由同一团队开发。PynoAI 通过统一的 OpenAI 兼容网关提供多种模型，一个 API Key 即可调用，余额和用量可在控制台查看。Open Director 用它生成导演方案、剧本、关键词、分镜图和配音，也会在需要查证素材时请求联网研究。

官网为 [www.pynoai.com](https://www.pynoai.com/zh-CN)，Open Director 默认使用的 API 地址为 `https://gt.pynoai.com/v1`。[模型目录](https://www.pynoai.com/zh-CN/models) · [API 快速入门](https://www.pynoai.com/zh-CN/docs/quick-start)

### 注册并创建 API Key

1. 打开 PynoAI 的登录页。可以用 Google 登录，也可以填写邮箱、同意服务条款和隐私政策，点击「发送验证码」，输入邮件里的 6 位验证码。[注册 / 登录 PynoAI](https://www.pynoai.com/zh-CN/login)
2. 首次登录时按页面提示完善资料。选择个人或企业账户并填写姓名。企业账户还需填写公司名称。
3. 登录后打开「API 密钥」，点击「创建 API 密钥」，填入便于识别的名称，例如 `Open Director`，然后复制并妥善保存完整密钥。[API 密钥控制台](https://www.pynoai.com/zh-CN/keys)
4. 把密钥填入下方的 `PYNOAI_API_KEY`。Docker Compose 部署用 `.env.prod`，本地开发用 `apps/web/.env`。保存后启动或重启 Open Director。模型调用消耗账户额度，余额不足时可在 PynoAI 控制台充值。

```env
PYNOAI_API_KEY="your-pynoai-key"
```

导演和文案默认使用 `kimi-k3`，配音使用 `speech-2.8-turbo`。联网研究只在需要查证时运行，默认使用 `gpt-5.4-mini`，所选路由需支持 Responses API 的 `web_search` 工具。

角色图和场景图使用 `/images/generations`。带参考图的分镜会把图片文件上传到 `/images/edits`。两者默认使用 Nano Banana 2。若修改 `PYNOAI_IMAGE_EDIT_MODEL`，请选择 PynoAI 模型目录里支持图片编辑的模型。

导演和批量模式都通过 PynoAI 调用 MiniMax 语音。旧版 Edge 音色 ID 会映射到可用的 PynoAI 音色。批量字幕的分句时间根据生成的 WAV 时长估算。背景音乐使用 `assets/bgm/default/` 中的本地曲目。Pexels 和 Pixabay 的 Key 仅用于可选的视频素材搜索。

---

## 本地开发

```bash
pnpm install
pnpm db:generate
pnpm dev
```

这会在 http://localhost:3000 启动 Next.js 开发服务器。

### 环境变量文件

| 文件 | 用途 |
|------|------|
| `.env.example` | 所有变量的文档模板 |
| `.env` | 本地机器覆盖配置（已 git 忽略） |
| `.env.prod` | Docker Compose 生产环境默认配置 |

---

## 架构

```
┌─────────────────────────────────────────────────┐
│                   Next.js 应用                   │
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

### Monorepo 结构

```
open-director/
├── apps/
│   ├── web/          # Next.js 前端 + API 路由 + 9 个 AI agent
│   └── render/       # BullMQ 渲染 Worker (FFCreator)
├── assets/
│   └── fonts/        # 字幕渲染字体
├── prisma/
│   └── schema.prisma # 数据库 Schema（含 voices、art_styles、bgms 等）
├── docker-compose.yml
└── package.json
```

### 媒体提供商架构

```
apps/web/src/server/agent/
├── media-provider.ts          # 类型 + 工厂 + 编排器
├── schemas/
│   └── research.ts            # 研究笔记、注意事项和来源 Schema
├── voices.ts                  # PynoAI 音色目录
├── art-styles.ts              # 美术风格目录（从数据库加载）
├── providers/
│   ├── pynoai.ts              # PynoAI 图片与语音接入
│   ├── local-bgm.ts           # 本地 BGM（从数据库随机选取）
│   └── pynoai.test.ts         # 提供商测试
└── graph/nodes/recipe/        # 9 个 LangGraph agent 节点
```

### 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| AI | LangChain + LangGraph |
| 数据库 | Prisma + MySQL 8.4 |
| 队列 | BullMQ + Redis |
| 存储 | MinIO（兼容 S3） |
| 渲染 | FFCreator（基于 FFmpeg） |
| 认证 | 自定义凭据（Prisma 支持） |
| 国际化 | next-intl（英文 + 中文） |

---

## 路由

### 页面

| 路由 | 描述 |
|------|------|
| `/` | 落地页 |
| `/chat` | AI 导演工作室 |
| `/chat/[id]` | 已有对话 |
| `/creation/[id]` | 创作编辑器（分镜预览 + 导出） |
| `/space` | 用户工作区 |
| `/batch` | 批量视频生产 |
| `/signin`、`/signup` | 登录注册 |

### API 端点

| 端点 | 描述 |
|------|------|
| `/api/agent-chat` | AI 导演对话（流式） |
| `/api/threads` | 会话 CRUD |
| `/api/messages` | 消息 CRUD |
| `/api/assets` | 素材管理 |
| `/api/recipes/thread/[id]` | Recipe 操作 |
| `/api/uploads/init`、`/complete` | 文件上传 |
| `/api/render/quick-concat` | 视频渲染 |
| `/api/jobs/[id]` | 任务状态 |

---

## 配置

### 必需

| 变量 | 默认值 | 描述 |
|------|--------|------|
| `DATABASE_URL` | 在 `.env.prod` 中设置 | MySQL 连接字符串 |
| `REDIS_HOST` | `redis` | Redis 主机 |
| `REDIS_PORT` | `6379` | Redis 端口 |
| `S3_ENDPOINT` | `http://minio:9000` | S3 兼容存储端点 |
| `S3_ACCESS_KEY_ID` | `opendirector` | S3 访问密钥 |
| `S3_SECRET_ACCESS_KEY` | `opendirector-secret` | S3 密钥 |
| `S3_BUCKET` | `open-director` | S3 存储桶名称 |

### PynoAI 网关

官网为 [www.pynoai.com](https://www.pynoai.com/zh-CN)。注册步骤与配置示例见 [PynoAI 网关接入](#pynoai-网关接入)。

| 变量 | 默认值 | 说明 |
|----------|---------|-------------|
| `PYNOAI_API_KEY` | — | 服务端使用的 PynoAI API Key |
| `PYNOAI_BASE_URL` | `https://gt.pynoai.com/v1` | PynoAI 网关地址，包含 `/v1` |
| `PYNOAI_MODEL` | `kimi-k3` | 导演、方案和批量文案模型 |
| `PYNOAI_RESEARCH_MODEL` | `gpt-5.4-mini` | 联网研究模型，需支持 Responses 网页搜索 |
| `PYNOAI_IMAGE_MODEL` | `nano-banana-2` | 文生图模型 |
| `PYNOAI_IMAGE_EDIT_MODEL` | `nano-banana-2` | 参考图编辑模型 |
| `PYNOAI_TTS_MODEL` | `speech-2.8-turbo` | 语音模型，也可用 `speech-2.8-hd` |
| `PYNOAI_TTS_VOICE` | `female-shaonv` | 未指定音色时使用的默认音色 |
| `MEDIA_RUNNER_CONCURRENCY` | `4` | 单个方案的媒体任务并发数 |

### 批量模式

| 变量 | 默认值 | 描述 |
|------|--------|------|
| `PEXELS_API_KEY` | — | Pexels API 密钥（库存视频） |
| `BATCH_DRAFT_MODEL` | `PYNOAI_MODEL` | 可选的批量文案和关键词模型 |
| `PIXABAY_API_KEY` | — | Pixabay API 密钥（库存视频） |

---

## 部署

### Docker Compose（推荐）

```bash
docker compose up -d --build
```

这会启动所有服务：MySQL、Redis、MinIO、Web 应用和渲染 Worker。

### 手动部署

```bash
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm build
pnpm start
```

---

## 贡献

1. Fork 本仓库
2. 创建功能分支：`git checkout -b feature/my-feature`
3. 提交更改：`git commit -m "feat: add my feature"`
4. 推送分支：`git push origin feature/my-feature`
5. 提交 Pull Request

### 开发规范

- 提交前运行 `pnpm typecheck`
- 运行 `pnpm lint` 检查代码风格
- 使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范提交信息

---

## 后续计划

- [ ] AI 数字人 — 支持数字人形象，口播视频自动生成
- [ ] 漫剧增强 — 支持漫画分格动画、角色表情切换、镜头特效
- [ ] 多语言配音 — 扩展 TTS 语音库，支持更多语言
- [ ] AI 数字人增强 — 支持自定义形象、表情驱动、实时口播
