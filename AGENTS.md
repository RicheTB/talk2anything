# AGENTS.md — Voice Talk MVP

## Project

Voice Talk MVP 是一个实时语音对话应用原型，由 Expo React Native 移动端与 Express API 后端组成。项目采用可替换的 Conversation Provider 架构，当前阶段内置 Mock Provider（纯内存模拟回复），无需外部 AI API Key 即可运行，后续可对接真实语音 AI 服务。支持中文 / 英文双语界面，覆盖文本聊天和语音对话两种交互模式。

TTS（文字转语音）能力由独立的 ChatTTS4Talk 微服务提供（`EXPO_PUBLIC_TTS_URL`），移动端通过 HTTP 调用该服务获取合成语音，并内置 expo-speech 作为离线 fallback。

技术栈：TypeScript（全栈）、Expo SDK 52 / React Native 0.76、Express 4、Node.js 原生 test runner。

目标平台：iOS / Android（Expo 托管），API 部署于 Node.js 环境。

## Commands

### 本地开发

```bash
npm install          # 安装所有工作区依赖
npm run api          # 启动 API 开发服务器（tsx watch，默认 :3001）
npm run mobile       # 启动 Expo 移动端开发服务器
npm run web          # 启动 Web 前端（npx serve，默认 :5173）
```

如需语音合成，另启 ChatTTS4Talk 服务（默认 :8000）。

### 类型检查

```bash
npm run typecheck    # 全量类型检查（api + mobile）
```

也可按工作区单独检查：

```bash
npm run typecheck -w apps/api
npm run typecheck -w apps/mobile
```

### 测试

```bash
npm run test         # 运行 API 测试（Node 原生 test runner）
```

当前仅有 `apps/api/test/mock-provider.test.mjs` 一个测试文件，验证 Mock Provider 源文件的基本完整性，不涉及运行时行为。

项目无 lint / 格式化配置。

## Structure

```text
talk2anything/
├── apps/
│   ├── api/                        # API 后端
│   │   └── src/
│   │       ├── server.ts           # 路由入口：/health, /sessions, /sessions/:id/*
│   │       └── providers/          # 业务模块 — 可替换的对话 Provider
│   │           ├── types.ts        #   接口定义（ConversationProvider / VoiceSession）
│   │           ├── index.ts        #   工厂函数，按 VOICE_PROVIDER 环境变量选择实现
│   │           └── mock-provider.ts #   Mock 实现（当前唯一 Provider）
│   ├── mobile/                     # Expo 移动端
│   │   └── src/
│   │       ├── App.tsx             #   主页面 & 通用 UI 组件（消息列表、控制栏、输入框）
│   │       ├── api.ts              #   接口请求层（createSession / sendMessage / endSession）
│   │       ├── i18n.ts             #   公共工具 — 中/英双语翻译
│   │       └── useTts.ts           #   TTS Hook — 调用 ChatTTS4Talk / expo-speech
│   └── web/                        # 原生 Web 前端（纯 HTML/CSS/JS，零依赖）
│       ├── index.html              #   页面骨架
│       ├── style.css               #   样式（与 mobile 统一配色）
│       ├── app.js                  #   交互逻辑、API 调用、Web Speech TTS
│       └── package.json            #   开发服务器（npx serve）
│           ├── App.tsx             # 主页面 & 通用 UI 组件（消息列表、控制栏、输入框）
│           ├── api.ts              # 接口请求层（createSession / sendMessage / endSession）
│           ├── i18n.ts             # 公共工具 — 中/英双语翻译
│           └── useTts.ts           # TTS Hook — 调用 ChatTTS4Talk / expo-speech
└── packages/
    └── shared/                     # 公共逻辑 & 类型
        └── src/
            └── index.ts            # MessageRole, MessageMode, ConversationMessage 等共享类型
```

### 目录职责说明

| 目录 / 文件 | 职责 |
|---|---|
| `apps/api/src/server.ts` | API 路由定义、请求校验、错误处理中间件 |
| `apps/api/src/providers/` | 业务模块 — Provider 接口与实际实现 |
| `apps/mobile/src/App.tsx` | 主页面组件，包含消息列表、状态指示、语音/文本控制栏、TTS 开关 |
| `apps/mobile/src/api.ts` | 接口请求封装，调用后端 API |
| `apps/mobile/src/i18n.ts` | 公共工具 — 双语消息字典与翻译函数 |
| `apps/mobile/src/useTts.ts` | TTS Hook — 优先调用 ChatTTS4Talk HTTP API，不可用时 fallback 到 expo-speech |
| `apps/web/index.html` | Web 前端 — 页面骨架，聊天 UI 布局 |
| `apps/web/style.css` | Web 前端 — 与 mobile 统一配色方案的样式 |
| `apps/web/app.js` | Web 前端 — 交互逻辑、API 调用、Web Speech API TTS、ChatTTS4Talk 调用 |
| `packages/shared/src/index.ts` | 公共逻辑 — 跨端共享的 TypeScript 类型定义 |

## Rules

### 1. 修改前先搜索，禁止猜测路径

修改任何逻辑前，使用 `rg` 在仓库内搜索相关代码、类型引用、调用方。不要凭记忆或假设推断文件路径或导入语句的实际位置。

### 2. 只修改与当前任务直接相关的文件

严格围绕任务范围改动，不触及无关模块或文件。如果发现邻近代码有改进空间，可在最终回复中提及，但不要顺手修改。

### 3. 禁止顺手重构无关逻辑

不要在完成任务时附带重构、格式化、重命名与任务无关的代码。保持 diff 最小化且可审查。

### 4. 新增依赖前说明必要性与替代方案

如果需要引入新的 npm 包，先回答：
- 为什么现有依赖无法满足需求？
- 考虑过哪些替代方案（内置模块、已有依赖、更轻量的包）？
- 对 bundle 体积和安装时间的影响如何？

获得确认后再 `npm install`。

### 5. 完成后说明改动验证结果与剩余风险

提交 patch 后，在最终回复中给出：
- **验证方式**：运行了哪些命令（typecheck / test / dev 启动），结果如何
- **剩余风险**：哪些边界情况未覆盖、哪些场景依赖人工验证（如移动端 UI 交互）


