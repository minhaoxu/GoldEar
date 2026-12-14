# GoldEar 微信小程序等价复刻与目录整理设计

> **Superseded audio decision:** `docs/superpowers/specs/2026-12-14-bundled-audio-v2-design.md` replaces the remote-download/cache decisions for current implementation. Historical rationale below remains unchanged.

**状态：** 按用户授权的默认策略批准，可直接进入实施计划；所有默认决策集中记录在本文，留待事后 review。

**日期：** 2026-12-14

**PWA 基线：** `83108604949fcf04710bd33b8a15d7969aeefbd7`

## 1. 目标

在保留当前 React PWA 功能和验收行为的前提下：

1. 将仓库整理为 PWA、微信小程序、共享核心三类清晰边界；
2. 复刻一套原生微信小程序实现；
3. 让题目生成、训练状态、评分、反馈和统计等行为由同一份 TypeScript 核心提供；
4. 为 Web 与微信分别实现音频、存储、生命周期和更新适配器；
5. 用共享测试向量和两端验收矩阵证明功能等价；
6. 保留现有 PWA 部署，不因目录整理改变其用户行为、数据契约或 `/` 入口。

“同当前 PWA”以基线提交中的实际代码和自动化验收为准，不把旧文档中尚未实现的完整 MVP 规划扩张为本轮需求。

## 2. 不在范围内

- 账号体系、登录、云同步和 PWA/微信之间的数据迁移；
- 新题型、新音色、导出、排行榜、社交分享或后台播放；
- 改版现有 PWA 的视觉语言或训练交互；
- 将演示钢琴样本认定为已获得公开生产分发授权；
- 未经用户单独授权重新部署或替换当前 CloudBase PWA；
- 使用 `resource/` 中的用户素材作为构建输入、提交内容或上传内容。

## 3. 默认决策记录

用户授权“使用默认策略，不用反复询问，把决策点记录在文件里事后 review”。下列决策因此视为实施授权的一部分。

| ID | 决策 | 依据与影响 |
| --- | --- | --- |
| D001 | 微信端采用原生 WXML/WXSS/TypeScript，不采用 Taro | 真机音频、文件缓存、生命周期和更新行为可直接控制，减少框架适配层 |
| D002 | 仓库使用 npm workspaces，形成 `apps/pwa`、`apps/wechat-mini`、`packages/core`、`packages/parity-tests` | 明确平台边界，业务逻辑只有一个来源 |
| D003 | 当前 PWA 文件移动到 `apps/pwa`，功能和文案不改；根脚本保留兼容入口 | 满足目录整理，同时让既有 `npm run check` / `npm run e2e` 仍可从仓库根执行 |
| D004 | 训练编排从 React hook 中抽为共享 `TrainingSessionController`，两端 UI 只订阅状态 | 音频中断、持久化重试、并发锁和退出协调不形成两份实现 |
| D005 | 微信端使用 `wx.createWebAudioContext`，最低基础库版本为 2.19.0 | 与 PWA 的 Web Audio 调度模型最接近；低版本明确不支持而不静默降级 |
| D006 | 7 个约 10.5 MiB WAV 不进入小程序代码包；从配置的 HTTPS 下载域名按需下载并保存到用户文件目录 | 单个主包/分包 2 MiB 限制不允许直接打包；按需缓存可提供“在线用过后离线可用” |
| D007 | 微信训练记录按活动 generation 分键存入 `wx` storage，偏好使用独立键 | 单键小于 1 MiB；重置只需原子切换 generation，旧数据异步清理，偏好不受影响 |
| D008 | 配置规范化和 SHA-256 测试向量共享；两端生成相同 fingerprint | 保持记录契约和统计隔离语义一致 |
| D009 | 小程序开发配置使用 `touristappid`；真实 AppID 放入 Git 忽略的私有配置 | 不阻塞本地实现；注册 AppID 与域名白名单留作外部 Gate |
| D010 | 微信端复刻当前 PWA 的中文文案、信息层级和关键状态，不追求跨渲染引擎像素级一致 | 功能和可用性等价比 DOM/WXML 像素一致更可靠 |
| D011 | 只在隔离 worktree 分支实施，完成验证后再由用户事后 review | 保护当前 `master` 和现有 PWA 工作区 |
| D012 | 遇到外部 Gate 时继续推进所有不依赖该 Gate 的任务 | AppID、合法下载域名和真机人工听感不会阻塞代码、自动化及文档完成 |
| D013 | 微信源码与生成的共享核心统一使用 ESNext 模块和 Bundler resolution | 原生 TypeScript 页面使用 ES import；同一生成物可被微信开发者工具、TypeScript 与 Vitest 静态解析，不保留 Node10 弃用豁免 |

## 4. 当前 PWA 功能基线

### 4.1 导航与首页

- 品牌“金耳朵”；
- 底部主导航：训练、统计、设置；
- 训练首页包含“调内音级”和“音程”两张训练卡；
- 活跃训练、关键写入、统计重置确认和应用更新期间，冲突导航被禁用；
- 配置页和训练页能够返回或退出到安全状态。

### 4.2 调内音级训练

- 12 个主音选择；
- 1–7 级候选，至少选择两个；
- 主音、音阶、I–V–I 三种调性提示；
- C3–C6 内的最低音和最高音；
- 10、20、50 题；
- 合法音域、提示锚点和候选音级校验；
- shuffle bag 出题，使用钢琴样本播放提示和目标音；
- 答案、重播、反馈音频、已保存题数和完成流程。

### 4.3 音程训练

- 纯一度到纯八度的 13 个候选音程，至少选择两个；
- 上行旋律、下行旋律、和声音程，至少选择一种；
- C3–C6 目标音域；
- 10、20、50 题；
- 候选音程与播放形式的合法音对校验；
- 播放完成前隐藏答案；
- 答案、重播原题、错误答案反馈、保存和完成流程。

### 4.4 训练可靠性

- 用户手势恢复音频后才创建会话并开始播放；
- 同一时刻只允许一个 UI/音频/写入推进操作；
- 音频中断时，本题以 `excluded` / `audio-interrupted` 保存，不进入有效题数；
- 保存失败时阻止下一题，支持重试且不得重复计数；
- 会话创建失败后可以安全退出并恢复导航；
- 完整训练只在最终写入成功后设置 `endedAt`；
- 退出时等待和协调正在进行的创建或写入；
- 只有已持久化的有效题目进入统计。

### 4.5 统计与偏好

- 调内音级与音程各自独立的最近完整训练趋势；
- 只纳入有 `questionCount`、已结束且有效题数完整的会话；
- 按时间顺序展示得分、题数、百分比和完成时间；
- 未完成训练和旧版缺少题数的会话不产生趋势点；
- 重置需确认，清除两种训练的原始记录和趋势；
- 重置不删除两种训练的最后一次配置；
- 统计读取、刷新和重置失败均提供可见错误或重试路径。

### 4.6 设置、更新与离线

- 音频诊断音；
- 显示音频状态；
- PWA 显示浏览器持久存储状态并允许请求持久存储；
- 有新版本时提示更新；活跃训练或确认操作期间不应用更新；
- 应用壳和在线成功使用过的目标音色可离线再次使用；
- 尚未缓存的音色离线时不能伪装成可用。

## 5. 目标目录

```text
GoldEar/
├── apps/
│   ├── pwa/
│   │   ├── e2e/
│   │   ├── public/
│   │   ├── scripts/
│   │   ├── src/
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── playwright.config.ts
│   │   ├── tsconfig.app.json
│   │   └── vite.config.ts
│   └── wechat-mini/
│       ├── miniprogram/
│       │   ├── components/
│       │   ├── pages/
│       │   │   ├── home/
│       │   │   ├── interval-config/
│       │   │   ├── scale-degree-config/
│       │   │   ├── settings/
│       │   │   ├── statistics/
│       │   │   └── training/
│       │   ├── platform/
│       │   │   ├── audio/
│       │   │   ├── lifecycle/
│       │   │   ├── storage/
│       │   │   └── updates/
│       │   ├── shared-generated/
│       │   ├── app.json
│       │   ├── app.ts
│       │   └── app.wxss
│       ├── tests/
│       ├── package.json
│       ├── project.config.json
│       ├── project.private.config.json.example
│       └── tsconfig.json
├── packages/
│   ├── core/
│   │   ├── src/
│   │   │   ├── audio/
│   │   │   ├── domain/
│   │   │   ├── features/
│   │   │   ├── session/
│   │   │   ├── statistics/
│   │   │   └── ports/
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── parity-tests/
│       ├── fixtures/
│       ├── src/
│       └── package.json
├── docs/
├── scripts/
├── eslint.config.js
├── package.json
├── package-lock.json
└── tsconfig.json
```

`apps/wechat-mini/miniprogram/shared-generated/` 是由根脚本从 `packages/core` 生成的小程序可加载模块，不作为第二份手工维护源码。生成物必须可重复构建，并由漂移检查证明与共享核心一致。

## 6. 架构与组件边界

### 6.1 共享核心

`packages/core` 不得依赖 React、DOM、Web Audio、IndexedDB、`wx` 或 Node 专用运行时。它包含：

- 音乐常量、MIDI/音级/音程运算；
- shuffle bag；
- 调内音级和音程的模型、校验、题目生成和反馈；
- `AudioPlanV1`、`FeedbackPlanV1`、`SessionV1`、`AttemptV1`；
- reducer 和 `TrainingSessionController`；
- 配置规范化、稳定序列化、SHA-256 输入和近期趋势计算；
- 平台端口类型。

核心端口至少包含：

```ts
interface AudioPort {
  resumeFromUserGesture(): Promise<void>;
  play(plan: AudioPlanV1): Promise<"completed" | "cancelled">;
  cancel(): void;
  currentState(): "running" | "suspended" | "closed" | string;
  subscribeState(listener: () => void): () => void;
}

interface TrainingRepository {
  createSession(session: SessionV1): Promise<void>;
  saveAttempt(attempt: AttemptV1): Promise<void>;
  finishSession(sessionId: string, endedAt: number): Promise<void>;
  getSession(sessionId: string): Promise<SessionV1 | undefined>;
  listSessions(exerciseKind?: ExerciseKind): Promise<SessionV1[]>;
  listAttempts(configFingerprint?: string): Promise<AttemptV1[]>;
  resetTrainingData(): Promise<void>;
  close(): void;
}

interface PreferencesPort {
  loadLastConfig(kind: ExerciseKind): unknown | null;
  saveLastConfig(kind: ExerciseKind, config: unknown): void;
}

interface LifecyclePort {
  isHidden(): boolean;
  subscribeHidden(listener: () => void): () => void;
}
```

`TrainingSessionController` 注入 `AudioPort`、`TrainingRepository`、`LifecyclePort`、exercise、时钟和 UUID，并暴露当前状态、订阅函数和 `start`、`answer`、`replayCue`、`replayPrompt`、`next`、`retryPersistence`、`resumeAudioFromUserGesture`、`exit`。React hook 与微信训练页面不得重新实现这些状态转换。

### 6.2 PWA 适配层

- React 组件保留现有结构和文案；
- `useTrainingSession` 改为创建、订阅和销毁共享 controller 的薄封装；
- 现有 Web Audio engine 实现 `AudioPort`；
- IndexedDB 实现 `TrainingRepository`；
- localStorage 实现 `PreferencesPort`；
- `document.visibilitychange` 实现 `LifecyclePort`；
- `vite-plugin-pwa` 继续负责应用壳、运行时音频缓存和延迟更新；
- PWA 构建输出移动为 `apps/pwa/dist`，对外 URL、manifest 起点和资源 URL 保持 `/`。

### 6.3 微信适配层

- 首页、统计、设置使用原生 tabBar；配置和训练使用子页面，训练页不展示 tabBar；
- `wx.createWebAudioContext` 实现 `AudioPort`；
- `App.onHide`、`App.onShow` 和音频状态变化驱动 `LifecyclePort`；
- `wx` storage generation 实现 `TrainingRepository`；
- 独立 storage key 实现 `PreferencesPort`；
- `wx.getUpdateManager()` 负责版本提示，训练和确认操作结束前不调用 `applyUpdate()`；
- 页面只做展示、输入收集和 controller 命令绑定。

## 7. 数据流

### 7.1 开始训练

1. UI 收集配置；
2. 共享校验器检查候选、播放形式、音域和音色可播放范围；
3. 共享规范化函数生成 fingerprint payload；
4. 两端用相同稳定序列化和 SHA-256 生成 fingerprint；
5. 用户点击“开始训练”后，平台 audio port 在该直接手势内恢复；
6. 音频状态确认 running 后，创建 session；
7. 保存最后配置；
8. controller 生成第一题、播放 cue 与 prompt，播放完成后才显示答案。

### 7.2 作答与反馈

1. controller 接收答案并计算正确性和响应时间；
2. 共享 exercise 生成反馈计划；
3. attempt 进入 `persisting`；
4. repository 保存成功后才增加有效题数并显示“答案已保存”；
5. 保存失败进入 `persistence-blocked`，只允许重试或安全退出；
6. 反馈音频复用相同 `AudioPlanV1`；
7. 最后一题完成后，先更新 session `endedAt`，再进入 completed。

### 7.3 统计

1. repository 读取所有 sessions 和 attempts；
2. 共享 `buildTrainingTypeStats` 分别计算两种训练；
3. 完整性规则、排序、得分和百分比完全共享；
4. UI 仅渲染共享结果；
5. 重置训练数据时不触碰偏好键。

## 8. 微信音频资源与离线策略

当前七个 WAV 分别约 1.5 MiB，总计约 10.5 MiB，不能放进任一 2 MiB 代码包。采用以下策略：

1. 共享 manifest 固定七个文件名、asset version、root MIDI 和 SHA-256；
2. PWA 继续从 `/audio/piano-demo/tone-*.wav` 读取相同文件；
3. 微信端通过可配置 HTTPS base URL 拼出相同相对路径；
4. 首次需要某个 root 时，先检查用户文件目录中的版本化缓存；
5. 未缓存时用 `wx.downloadFile` 下载，校验字节 hash 后保存；
6. 已缓存时直接读取 ArrayBuffer 并交给 `decodeAudioData`；
7. 两端都按最近 root 和相同 playback-rate 公式移调；
8. 同起始时间的并发音符仅在 audio engine 中应用 `1 / Math.sqrt(groupSize)`，不得在计划层重复归一化；
9. 离线且目标 root 未缓存时，训练开始或播放明确失败并提供重试，不生成静音成功；
10. 版本变化使用新缓存路径；确认新文件完整前不删除旧版本。

默认开发 base URL 指向当前 CloudBase HTTPS origin。真实 AppID 必须把该 host 或后续正式 host 配为合法 download 域名后才能完成真机 Gate。代码不得内置 AppSecret、私钥或上传凭证。

## 9. 微信存储设计

### 9.1 键格式

```text
golden-ear:db:active-generation
golden-ear:db:<generation>:session:<session-id>
golden-ear:db:<generation>:attempt:<attempt-id>
golden-ear:last-config:scale-degree
golden-ear:last-config:interval
golden-ear:audio-cache:v1
```

- 每条 session/attempt 独立存储并在写入前检查序列化尺寸小于 1 MiB；
- 列表操作通过 `wx.getStorageInfo` 枚举活动 generation 前缀并解析；
- `finishSession` 读取并覆盖一个 session 键；
- ID 已存在时创建和 attempt 保存必须失败，防止重复计数；
- 10 MiB 总配额耗尽时转为标准 persistence error，不能自动删除用户训练数据。

### 9.2 原子可见重置

1. 生成新的 generation；
2. 原子覆盖 `active-generation`；
3. 立即从新 generation 读取，统计表现为空；
4. 后台逐键删除旧 generation；
5. 清理失败只留下不可见孤儿键，并在下次启动继续清理；
6. 偏好键不带 generation，始终保留。

这一设计避免多键逐项删除时向 UI 暴露半清空状态。

## 10. 更新、生命周期与错误处理

### 10.1 生命周期

- PWA 页面 hidden 与微信 App/page hide 都被视为音频中断；
- controller 先退休当前播放，再取消 audio port；
- 已生成但未作答的题不保存；正在写入的排除 attempt 必须等待结果；
- 恢复后只通过用户点击“点按恢复音频”开始新题；
- 不在后台继续播放或自动作答。

### 10.2 错误原则

- 开始失败：保留配置，显示“无法开始训练”，允许重试或退出；
- 下载/校验/解码失败：不进入 awaiting-answer，显示可重试错误；
- 保存失败：不增加有效题数，不允许下一题；
- 统计读取失败：保留已有可见统计，提供重试；
- 重置失败：若 generation 未切换则旧数据完整可见；切换后清理失败不恢复旧数据；
- 更新失败：恢复可操作状态并允许再次应用；
- 所有平台异常映射为共享的稳定错误类别，UI 不展示内部路径、堆栈或凭证信息。

### 10.3 更新协调

- PWA 保留现有 Service Worker need-refresh 行为；
- 微信监听 update ready；
- `activeTraining || operationBusy || confirmationOpen` 时只显示“有新版本可用”而不应用；
- 安全状态下用户点击更新才应用；
- 本轮不加入后台强制刷新。

## 11. UI 等价规则

- 微信端保留相同页面标题、字段名称、候选顺序、错误文案和按钮语义；
- 播放中不渲染答案按钮；
- disabled/busy 状态在微信端必须可见且不可重复触发；
- 统计趋势使用原生 canvas 或等价 SVG-capable 组件呈现相同点数、顺序、得分和文本列表；若 canvas 的无障碍能力不足，文本列表仍是验收依据；
- 重置使用原生 modal，但确认与取消语义、操作锁和焦点后的可操作范围必须等价；
- 颜色、间距和排版沿用当前暖色视觉令牌，允许 WXML/WXSS 与浏览器渲染差异；
- 小程序设置页将“浏览器持久存储”映射为“微信本地存储”，显示已用/可用状态及音频缓存状态，不伪造 `navigator.storage.persist()`。

## 12. 测试与验收

### 12.1 根级命令

根 `package.json` 保留并扩展：

```text
npm run check          # core + PWA + 微信 + parity + 全部构建
npm run e2e            # 现有 PWA Playwright 套件
npm run check:pwa      # PWA lint/test/typecheck/build
npm run check:wechat   # 微信 lint/test/typecheck/core 生成/包体审计
npm run test:parity    # 共享固定向量与双端适配契约
npm run build:pwa
npm run build:wechat
```

### 12.2 PWA 回归 Gate

- 现有 30 个测试文件、344 个测试全部继续通过；
- 现有 Playwright 13 passed / 1 个已批准 WebKit offline skip 不得恶化；
- PWA manifest、Service Worker、七个 WAV、`/` 入口和离线 warm-reload 继续通过；
- 构建输出不含 `resource/`；
- IndexedDB 中的既有数据 schema 不迁移、不清空；
- 现有 CloudBase 部署不在本轮自动变更。

### 12.3 共享核心 Gate

固定随机数、时间、UUID 和配置向量，证明：

- 两端生成完全相同的 normalized config 和 SHA-256；
- 两种题型生成相同问题、音频计划、答案和反馈；
- reducer/controller 状态序列相同；
- 播放完成前无答案；
- 音频中断生成排除记录；
- 保存失败、重试和退出不重复计数；
- 完整/未完整会话的趋势纳入规则相同；
- 重置后偏好仍在。

### 12.4 微信自动化 Gate

- `wx` API mock 下覆盖 audio、storage、lifecycle、update adapters；
- 覆盖七个 manifest path、hash、cache hit、cache miss、offline miss 和版本隔离；
- 覆盖 storage generation 切换、旧 generation 清理失败恢复和 1 MiB 拒绝；
- 页面 view-model 测试覆盖首页、两种配置、十题训练、统计隔离和重置；
- 构建后主包不超过 2 MiB，所有代码包总量符合当前微信限制；
- `shared-generated` 漂移检查通过；
- `project.config.json` 可由微信开发者工具打开，仓库不含真实私钥。

### 12.5 微信人工 Gate

在注册 AppID、合法 download 域名和 iPhone 微信正式版就绪后执行：

1. 首次在线进入并完成一组 10 题音程训练；
2. 验证可听播放、播放后显示答案、重播和反馈音频；
3. 统计中出现一个音程趋势点；
4. 第二组只答三题后退出，不新增趋势点；
5. 完成一组 10 题调内音级，趋势只出现在调内音级；
6. 重置后两种趋势清空，最后配置保留；
7. 在线使用目标样本后断网重启，缓存样本仍可训练和保存；
8. 选择未缓存样本的路径时明确失败，不静音通过；
9. 训练时切后台/锁屏，当前题排除并需要点按恢复；
10. 音频诊断、版本提示与安全更新时机正确。

人工 Gate 的结果记录到 `docs/verification/wechat-mini-program.md`。没有真实设备证据时状态必须保持 PENDING，自动化不得代替真机听感和生命周期结论。

## 13. 外部 Gate 与不中断策略

以下输入不能从代码仓库推导，但只阻塞对应最后验收：

| 外部输入 | 阻塞范围 | 未就绪时继续做什么 |
| --- | --- | --- |
| 注册微信小程序 AppID | 真机预览、上传和发布 | 完成全部源码、mock 测试、包体审计和 DevTools tourist 模式 |
| 合法 download 域名配置 | 真机远程 WAV 下载 | 完成本地缓存适配器、URL/hash 测试和关闭域名校验的开发验证 |
| iPhone 微信真机 | 人工音频/后台/离线 Gate | 完成 PWA 回归、共享契约、微信自动化和验收清单 |
| 样本公开再分发授权 | 公开生产发布 | 只做本地开发/受控验收，不上传生产版本 |

## 14. 实施顺序与安全边界

1. 在隔离 worktree 中提交本文和实施计划；
2. 建立 workspace 骨架和保持兼容的根脚本；
3. 先以测试保护的方式抽取共享 core；
4. 迁移 PWA 路径并恢复全部现有 Gate；
5. 实现小程序存储、fingerprint、音频缓存和生命周期适配器；
6. 实现微信页面及训练流程；
7. 加入 parity、包体和构建审计；
8. 运行全部自动化并记录证据；
9. 对仍缺外部输入的人工项标 PENDING；
10. 保留隔离分支供用户事后 review，不主动修改或合并 `master`。

任何提交都不得包含 `resource/`、真实 AppID 私有配置、AppSecret、私钥、CloudBase 凭证、微信上传密钥或生成的本地缓存。
