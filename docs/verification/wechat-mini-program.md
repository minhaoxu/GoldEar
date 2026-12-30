# 微信小程序等价复刻验证

**状态：** 用户于 2026-12-30 确认微信小程序 `0.1.0` 已公开发布。自动化、开发者工具和真机的既有结果保留在各自日期/候选下；发布确认不补写未记录的验收结果。`piano-demo-v2` 已包内可用，不再需要音频 download 域名。

**日期：** 2026-12-16（2026-12-30 更新公开发布确认）

**隔离分支：** `worktree-wechat-mini-parity`

**worktree：** `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity`

**PWA 行为基线：** `83108604949fcf04710bd33b8a15d7969aeefbd7`

## 2026-12-30 公开版本 `0.1.0` 确认

- 证据来源：用户在当前会话明确说明微信小程序 `0.1.0` 已公开发布，并要求提交
  worktree 中的代码、更新 `AGENTS.md`。当前产品状态因此为已公开发布。
- `2026-12-30` 是本次确认的记录日期；实际发布时间及微信后台发布构建标识未在
  本次会话提供，不推定它们与某个 Git 提交严格对应。
- 本 worktree 的现有开发历史截至 `65fd126`，包含共享 core、原生页面、包内音频、
  InnerAudio 修复、正式版导航/设置和 WeAnalysis；本轮提交仅更新开发指导与记录。
- `2026-12-21` 体验版上传及下文外部 Gate 表是历史快照。它们不再表示小程序仍未
  发布；未提供新证据的设备矩阵、听感和许可条目也不自动改写为 PASS。
- 后续维护直接面向已有公开 `0.1.0` 产品，并使用最新代码的重新验证结果。

### 本轮 Git 提交前重新验证

- `npm run check`：core `16` 文件 / `114` 测试、PWA `17` / `236`、微信
  `22` / `102`、parity `11` / `23`；合计 `66` 文件 / `475` 测试通过，
  lint、TypeScript 和 PWA/微信构建通过。
- `npm run e2e`：`13 passed / 1 skipped`；skip 为既有 WebKit 离线重启场景。
- `node scripts/verify-workspace-layout.mjs`：PASS。
- `node scripts/audit-wechat-package.mjs`：`1137094` bytes，低于 `1250000`
  bytes；七个 WAV 合计 `926408` bytes。
- 两个 checkout 的 `AGENTS.md` 本地链接、npm 命令和路径验证通过；暂存 diff
  whitespace 检查通过。初次受限沙箱运行因 Vite/report 写入 `EPERM` 失败，
  相同命令在允许写入和启动浏览器后通过。

## 实施提交

| Commit | 内容 |
| --- | --- |
| `a980343` | 微信小程序等价复刻设计和默认决策记录 |
| `aff56b1` | 10 个任务的实施计划 |
| `d584605` | npm workspace 与 PWA 目录迁移 |
| `b87a557` | 共享音乐、题型、session 和统计核心 |
| `f3141ed` | 共享 SHA-256、fingerprint 和 TrainingSessionController |
| `6bece01` | 原生微信小程序工程与生成/包体工具 |
| `aece225` | generation storage、偏好和双端 repository 合同 |
| `e108105` | 共享音频 manifest、微信缓存和 WebAudio engine |
| `7fa5e68` | App hide/show、更新协调和训练 runtime |
| `24c4482` | 六个原生页面、view-model、服务装配和完整流程 |
| `b274d24` | compiler plugin、tourist 域名、失败恢复、偏好可靠性和统计竞态 review 修复 |
| `0fecbe7` | 缓存状态、lint、触控目标、十题 native runtime 和剩余 review 修复 |
| `4ce3a71` | `piano-demo-v2` 包内音频设计和默认决策记录 |
| `770c417` | compact bundled audio 实施计划 |
| `34446e8` | 七个 1.5 秒 mono canonical 资产和确定性转换器 |
| `2b39b78` | PWA/微信构建前生成字节相同的音频副本 |
| `9682354` | manifest、fingerprint、双端 engine 和测试迁移到 v2 |
| `276f2b4` | 微信生产装配切换为包内读取，不再依赖 download 域名 |
| `d64866a` | 全文件 limiter、零饱和门槛和独立审查修复 |
| `fc2d836` | 微信 UI 布局系统设计 |
| `a7a5a9c` | 微信 UI 布局 TDD 实施计划 |
| `167d040` | 原生 button、choice、picker 和 page shell 共享布局合同 |
| `f0980b5` | 首页、配置页控件与 selected/range hooks |
| `f270353` | 训练页 header、三列答案和反馈布局 |
| `d15860a` | 统计、设置和更新提示响应式布局 |
| `68a1b66` | 真实 WXSS 编译与首页截图发现的兼容/对齐修复 |
| `cbca34f` | 多页面、多状态、多设备模拟器 UI 证据 |
| `06049b6` | 允许本地 ignored private config，同时禁止跟踪/打包 |

## 功能等价矩阵

| 功能 | PWA | 微信小程序 | 自动化证据 |
| --- | --- | --- | --- |
| 调内音级配置与校验 | React + localStorage | 原生 picker/checkbox/radio + wx storage | core config tests、page-model tests、fingerprint parity |
| 音程配置与校验 | React + localStorage | 原生 checkbox/picker + wx storage | core interval tests、page-model tests、question parity |
| shuffle bag 和问题生成 | 共享 core | 共享生成 core | `question-parity.test.ts` 固定随机序列 |
| 播放完成前隐藏答案 | React TrainingScreen | training WXML/view-model | PWA E2E、`page-models.test.ts` |
| 重播和错误反馈 | Web Audio | `wx.createInnerAudioContext({ useWebAudioImplement: true })`，每音符一个实例 | core feedback tests、InnerAudio engine tests、iPhone 预览真机确认 |
| 音频中断排除当前题 | visibility/audio state | App hide/播放 generation 取消并销毁音频实例 | 89 个 PWA session tests、training runtime test、inner-audio-engine cancellation tests |
| 写入失败阻止下一题并重试 | IndexedDB transaction | generation storage 单实体写入 | PWA E2E、repository contract、training page flow |
| 完整训练趋势 | IndexedDB raw records | wx storage raw records | recent-training tests、statistics parity |
| 题型趋势隔离 | 调内音级/音程 | 调内音级/音程 | PWA E2E、statistics page flow |
| 重置保留最后配置 | IndexedDB clear + localStorage | generation switch + 独立偏好键 | PWA E2E、storage tests、repository contract |
| 更新期间协调 | Service Worker prompt | UpdateManager coordinator | PWA App tests、update coordinator tests |
| 首次离线音频 | Service Worker 生成物 | 主包内七根音并逐文件 hash 校验 | PWA offline E2E、bundled asset/cache tests |
| 音频诊断和状态 | 设置页 | 原生设置页 | PWA settings tests、native page artifact tests |

## 自动化证据

### `npm run check`

2026-12-16 在隔离 worktree 新鲜运行，结果 PASS：

- shared core：`16` 个测试文件、`114` 项测试通过，ESLint 与 TypeScript 通过；
- React PWA：`17` 个测试文件、`236` 项测试通过；
- 原生微信小程序：`13` 个测试文件、`43` 项测试通过，ESLint 与 TypeScript 通过；
- cross-platform parity：`11` 个测试文件、`23` 项测试通过；
- 总计：`57` 个测试文件、`416` 项测试通过；
- PWA TypeScript、Vite 与 PWA `generateSW` 构建通过；
- PWA precache：`14 entries (297.37 KiB)`；
- 微信 TypeScript、共享生成和包体审计通过；
- 微信共享生成：`24` 个 JavaScript 模块及对应 declarations；
- 微信主包审计：`1100748` bytes，小于项目收紧后的 `1250000` bytes 上限；
- 微信小程序包内 WAV：`7` 个 `piano-demo-v2` mono PCM 文件，共 `926408` bytes。

### `npm run e2e`

结果：`13 passed`、`1 skipped`。跳过项仍是已批准的 macOS 14 + Playwright WebKit 离线重载限制；Chromium offline warm-reload 通过。没有新增跳过或删除浏览器测试。

### 微信模拟器 UI 布局

- WeChat Developer Tools `2.02.2612010`、wechatide skill `0.3.16`；登录、注册 AppID private config 和项目窗口均通过；
- 真实 WXSS compiler 编译通过；首次审计捕获并修复 `.choice-grid > *` 非法通配选择器；
- 模拟器覆盖 327、346、375、430 CSS px 手机和 iPad mini；327px 下 page shell 实测宽度等于 viewport；
- 页面/状态覆盖：首页；两个配置页顶部/底部/busy；训练 playing/answer/feedback/persistence-retry/completed；统计 loading/empty/error/points；设置 long-copy/busy/requested；
- 首页 module card、按钮文字、checkbox/radio、picker、动态 action、统计 header、更新提示和 560px iPad 内容上限均完成实图复核；
- 截图只保存在 `/private/tmp/goldear-wechat-ui-review/`，文字证据见 `.superpowers/sdd/wechat-ui-layout-review.md`；不提交截图或真实 AppID。

### 双端 parity

- scale-degree v2 fingerprint：`79fd39d8603489f6be0a0c019c8cfc48d2b553b00a86437efb944fdc9512da43`；
- interval v2 fingerprint：`69effc06c3d3b186df95aed79fe64ce08bd7a08fcb6cbbf79bc0437fa138106c`；
- 源码 core 与微信生成 core 的 fingerprint、固定题目、AudioPlan、reducer 和统计结果逐值相同；
- IndexedDB 与微信 generation storage 通过同一 `TrainingRepository` 合同；
- `shared-generated/manifest.json` 中每个 JavaScript 模块均完成 SHA-256 字节校验；
- Git 跟踪和微信包不含 `resource/`、真实 private config 或私钥；本地 ignored private config 允许存在以支持开发者工具；微信包只含七个批准的 v2 WAV。
- native runtime 集成完成 10 次播放/作答/持久化/NEXT，验证 `endedAt`、10 个 attempts 和一个完整趋势点；
- Settings 只把 hash 有效的缓存根音计为离线可用，并显示 asset version、根音数量和字节数；
- `npm audit --omit=dev --json`：生产依赖漏洞 `0`；
- 完整 `npm audit --json`：`13 moderate + 11 critical`，共 `24` 个开发工具依赖链报告；本分支 lockfile 只增加 workspace links，没有升级或新增第三方版本。

## 独立代码审查

独立 reviewer 只读检查 `8310860..969df34`，随后复查修复范围。发现并验证的项目均已关闭：

- 启用官方 `setting.useCompilerPlugins: ["typescript"]`；
- tourist 配置 `urlCheck: false`，真实 AppID private 示例保持 `true`；
- 增加会话创建失败的“重试开始”和初始化失败返回路径；
- durable session 创建后，偏好保存改为 best-effort；
- 统计 load/reset 使用单调 request token，过期成功和失败都不得发布；
- Settings 增加 hash 有效的音频缓存状态；
- core 与微信源码加入 ESLint Gate；
- 关键按钮恢复至少 `88rpx` 并增加 active/focus 状态；
- 增加完整 10 题 native runtime/storage/statistics 集成；
- 修正两个 PWA 文案 parity 差异和当前 CloudBase build/deploy 路径说明；
- 完整提交范围 `git diff --check 8310860..0fecbe7` 通过。

reviewer 对 `b274d24` 的微信 Gate 复查为绿色；以上剩余项目在 `0fecbe7` 关闭，并由本节记录的新鲜全仓 Gate 覆盖。

音频 v2 独立 reviewer 只读检查 `62dfa0e..276f2b4`，发现两个 Important 和三个 Minor；`d64866a` 已关闭代码侧问题：

- 初版只在稳定窗检查 peak，`tone-58` 有 `52` 个、`tone-64` 有 `3323` 个饱和样本；现改为 5 ms look-ahead / 50 ms release 的离线 limiter，并新增全文件 peak 与零饱和 RED/GREEN 回归测试；
- 三个受影响资产从 Git 中批准的 v1 bytes 重新生成；全文件峰值均不高于 `-1 dBFS`，七文件饱和样本总数为 `0`，稳定段仍为 `-20 dBFS`；
- bundle-only 模式直接读取包内路径，不再先探测 `USER_DATA_PATH`；
- 微信子项目说明改为包内音频，设置页容量统一显示 `905 KiB`；
- 本文件已用修复后的新鲜全仓输出替换旧包体、precache、hash 和人工 Gate 证据。

频率自动化证据包括七根音 YIN/CMND 实测、`tuningCents`、MIDI 48–84 全 37 音播放率矩阵和双端 engine 调用测试。实际资产的 `tuningCents` 与验收测量使用同一确定性 estimator，因此证明的是内部一致性，不冒充独立声学实验室或设备回录结论；设备回录和主观听感保持 PENDING。

reviewer 随后只读复查当前证据工作树，确认所有既有 Critical/Important/Minor 均已关闭、没有剩余 finding；自动化实现达到合并前代码审查标准，但外部 Gate 未完成前仍不视为生产或真机验收完成。

微信 UI 布局 reviewer 只读检查 `fc2d836..06049b6`，确认无 Critical/Important，代码和布局 Ready to merge。其唯一 Minor 是初版截图证据未覆盖 persistence-retry、统计 empty/loading/error、设置 busy/requested 和非首页宽屏页面；上述状态补图后经 follow-up review 全部关闭，最终无 Critical/Important/Minor。

## 2026-12-17 正式版导航、设置与 We分析

### 实施提交

| Commit | 内容 |
| --- | --- |
| `8ba180c` | 自定义导航、正式版设置与 We分析设计 |
| `004b04b` | 六任务 TDD 实施计划 |
| `72620f1` | release 环境与类型化 We分析边界 |
| `cd03941` | 训练漏斗、统计与可靠性事件 |
| `4d9a9e1` | 正式版隐藏存储诊断并保留音频状态 |
| `ab58d93` | 胶囊安全的自定义顶部导航 |
| `dae034a` | 官方 custom TabBar 与选中态同步 |
| `f867c0d` | 关闭独立审查的全部 Important/Minor |

### 功能结果

- 顶部改为第一方 custom navigation：标题 `38rpx / 700`，返回键与标题避开
  状态栏和胶囊；测量失败使用确定性 fallback；导航行保留 `88rpx` 响应式
  高度，交互区有 `44px` 真正下限。
- 底部改为官方 custom TabBar：三项维持“训练 / 统计 / 设置”；普通文字
  `28rpx / 600`，选中态 `700`；重复点击 no-op，只有 `switchTab.success`
  才提交选中态；安全区和页面底部预留生效。
- 正式版与未知环境不渲染“微信本地存储”卡片，也不为隐藏 UI 调用
  `getStorageInfoSync()`；开发版和体验版保留诊断；音频卡片在所有环境继续
  显示 `piano-demo-v2`、`7 / 7` 和约 `905 KiB`。
- We分析只在 `release` 使用 `wx.reportEvent`。九类事件覆盖活跃、模块选择、
  开始、持久化作答、完成、中途退出、统计查看、重置和可靠性失败。
- `question_index` 限定 `1..50`；完成耗时使用存储已接受的精确 `endedAt`；
  持久化重试、重复完成和 stale statistics request 不重复上报。
- `runtime_failure` 新增完成持久化闭环
  `session_finish/session_finish_failed`。update safety block 不计为失败。
- payload 不含用户/设备标识、原始答案、MIDI/音高、session ID、fingerprint、
  存储内容、自由文本、异常 message/stack、URL 或客户端时间戳。

### 新鲜自动化证据

`2026-12-17` 在 `f867c0d` 新鲜运行：

- `npm run check`: PASS；
  - shared core：`16` 个测试文件、`114` 项测试；
  - React PWA：`17` 个测试文件、`236` 项测试；
  - 原生微信：`19` 个测试文件、`86` 项测试；
  - cross-platform parity：`11` 个测试文件、`23` 项测试；
  - 合计：`63` 个测试文件、`459` 项测试；
- PWA TypeScript/Vite/PWA 构建 PASS，precache `14 entries (297.37 KiB)`；
- `npm run e2e`: `13 passed`, `1 skipped`；跳过项仍仅为批准的 WebKit
  offline reload；
- workspace/resource boundary：PASS；
- 微信主包：`1127342` bytes，小于 `1250000` bytes；WAV `7` 个、
  `926408` bytes；
- `git diff --check 8ba180c..f867c0d`：PASS。

### 真实编译与模拟器

- WeChat Developer Tools `2.02.2612010`、wechatide skill `0.3.16`，版本
  `equal`、登录有效；
- 受影响的 `8` 个 WXML 与 `3` 个 WXSS 入口逐文件真实编译全部
  `success: true`；
- 模拟器 console 对 `error|fail|exception` 的过滤结果为空；
- 首页覆盖 `327 × 327`、`346 × 781`、`375 × 812`、`430 × 932`、
  `744 × 1133`；标题均避开胶囊，Tab 保持可读且选中态明显；
- 375px 统计与设置页选中态通过；截图只位于
  `/private/tmp/goldear-wechat-ui-review/`；
- 微信自动化工具无法可靠覆盖 app 启动时缓存的 `getAccountInfoSync`：一次
  mock 返回成功但页面仍保持 develop，随后 mock 明确返回 API 不存在；API 已
  restore。因此 release 隐藏卡片有自动化行为证据，但没有有效的 release-mode
  模拟器截图，不把失败截图计为 PASS。

### 独立审查

只读 reviewer 检查 `8ba180c..dae034a`：无 Critical，发现六个 Important 与
两个 Minor。`f867c0d` 以 RED/GREEN 全部关闭：精确完成时间、44px floor、
viewport ownership、question index 上限、行为级事件测试、session finish
失败事件、reportEvent getter 隔离和测量 API throw fallback。修复后的完整
Gate 与真实编译证据见上。

文字证据：`.superpowers/sdd/wechat-release-navigation-analytics-review.md`。

## 2026-12-17 We分析后台配置与 develop 测试事件验收

原计划约束“不配置真实 We分析后台”；用户在执行过程中明确表示已开通
We分析并追加授权“帮我配置好，并验证验收”，因此本节记录经授权的外部
控制台变更。真实 AppID 只保存在 Git 忽略的
`apps/wechat-mini/project.private.config.json`，本文与 Git 跟踪文件均不记录。

### 后台 Schema（已创建）

在 We分析“上报管理”创建 `13` 个属性：

| 属性 | 类型 | 属性 | 类型 |
| --- | --- | --- | --- |
| `scene` | int | `correct_count` | int |
| `env_version` | string | `duration_ms` | int |
| `exercise_kind` | string | `answered_count` | int |
| `question_count` | int | `has_points` | int |
| `question_index` | int | `stage` | string |
| `correct` | int | `error_code` | string |
| `replayed` | int | | |

创建 `9` 个元事件并按合同绑定属性：

```text
app_active(scene, env_version)
training_module_select(exercise_kind)
training_start(exercise_kind, question_count)
training_answer(exercise_kind, question_index, correct, replayed)
training_complete(exercise_kind, question_count, correct_count, duration_ms)
training_exit(exercise_kind, answered_count, question_count)
statistics_view(exercise_kind, has_points)
statistics_reset()
runtime_failure(stage, error_code)
```

后台返回“9个事件创建成功”。配置截图与 DOM 提取证据位于
`/private/tmp/goldear-wedata-final-evidence/`（`events-created.png`、
`properties-created.png`、`wedata-acceptance-results.json`、
`acceptance-rows.json`、`collector.log`），`/private/tmp` 不进入 Git。

### develop 测试事件验收（9/9 上报正常）

为在开发者工具 develop 环境验收，新增**默认关闭**的本地验收门：仅当
`wx.getStorageSync("goldear_analytics_acceptance_v1") === true`（精确布尔，
字符串 `"true"` 与异常均视为关闭）且 `envVersion` 为 `develop`/`trial` 时
才允许 `wx.reportEvent`；`unknown` 即使开关为 `true` 也不上报；`release`
路径不读取该开关，始终按原合同上报。该门有独立行为测试，不改变正式版行为。

开发者工具项目已切换到 We分析后台对应的真实 AppID（仅私有配置），重开后
`automation_evaluate` 确认 `envVersion=develop` 且
`typeof wx.reportEvent === "function"`。在模拟器完成首页选择、一组 10 题
调内音级训练、统计查看/重置和中途退出；We分析九个“测试事件”收集页全部
显示“上报正常”：

| 事件 | 验收行（节选，后台原文） |
| --- | --- |
| `app_active` | `12-17 16:51:43 1001 develop` |
| `training_module_select` | `12-17 16:53:13 scale_degree`（退出流程另产生 `17:03:14`） |
| `training_start` | `12-17 16:53:40 scale_degree 10` |
| `training_answer` | `16:54:07..16:57:11` 共 10 行，`question_index=1..10` |
| `training_complete` | `12-17 16:57:14 scale_degree 10 0 216971` |
| `training_exit` | `12-17 17:03:55 scale_degree 0 10` |
| `statistics_view` | `12-17 16:58:54 scale_degree 1` |
| `statistics_reset` | `12-17 16:59:55` |
| `runtime_failure` | `16:54:52..17:03:43` 共 7 行 `audio_play audio_play_failed` |

快速自动答题曾触发模拟器 `audio-blocked`，其 6 次 `audio_play_failed`
同样被测试收集判为“上报正常”，失败事件通道一并得到真实验证；随后通过
模拟器可信点击恢复音频并完成 10 题。统计重置通过仅存在于当次运行时的
`wx.showModal` 自动确认完成，未写入产品代码。

边界：这是 **develop 模拟器 + We分析“测试事件”收集**验收，证明后台
Schema、属性类型和 `wx.reportEvent` 通道正确；它**不是**体验版/正式版验收，
测试收集数据也不替代正式报表。体验版真机与发布后首个正式版 DAU、留存、
训练漏斗仍为外部 PENDING Gate。

### 验收门改动后的新鲜 Gate

`2026-12-17` 在验收门代码与文档改动后新鲜运行：

- `npm run check:wechat`：PASS；ESLint 无告警，Vitest `19` 文件 /
  `91` 测试（其中 `analytics.test.ts` `17/17`，含验收门、精确布尔 storage、
  unknown 环境拒绝与 trial 透传），TypeScript PASS；
- 微信主包审计：`1128477` bytes ≤ `1250000`；WAV `7` 个、`926408` bytes；
- `npm run test:parity`：PASS，`11` 文件 / `23` 测试；
- `npm run check:core`：PASS，`16` 文件 / `114` 测试；
- `npm run check:pwa`：lint/test/typecheck 与 Vite PWA 构建均 PASS，
  precache `14 entries (297.37 KiB)`；
- `git diff --check`：PASS；
- 提交只包含 `app.ts`、`app-runtime.ts`、`analytics.ts`、
  `tests/analytics.test.ts` 与两份文档；DevTools 对 tracked
  `project.config.json` 的编辑器噪声已还原，真实 AppID 私有配置和 worktree
  根目录的游离 DevTools 文件均不提交。

## 2026-12-21 iPhone 真机无声定位与 InnerAudio 引擎切换

### 现象与定位证据

体验版/预览在 iPhone 上最初完全无声（设置诊断音也无声），缓存页显示
`7 / 7 · 约 905 KiB`，包内 WAV 读取与 SHA-256 校验在真机通过。启动增加
`wx.setInnerAudioOption({ obeyMuteSwitch: false, speakerOn: true })` 后，
现象收敛为：第一次点诊断音只响约 0.3 秒即中断，之后每次点击均无声；无红色
错误、无 `runtime_failure`。

开发/体验版设置页新增**仅本地**的音频轨迹卡片（环形缓冲，不接 WeAnalysis、
不进 release），为每个事件记录相对毫秒与上下文时钟。关键轨迹（同一台
iPhone、预览直达 `pages/settings/settings`）：

- 解码正常：`loaded` 报告 `duration: 1.5, numberOfChannels: 1,
  sampleRate: 44100`，字节数 `132344` 与 `tone-40.wav` 一致；
- 第一次 A 通道（裸 `wx.createWebAudioContext()`）：
  `schedule { start: 0.194, releaseEnd: 1.134 }` 后仅 `51ms` 出现
  `source_ended { ctxTime: 0.258 }`，即 source 在起播约 `64ms` 后被结束
  （对应听到的约 0.3s）；该次 `cancel { hadActive: false }`、
  `source_ended { consumed: false, obsolete: false }`，排除应用层取消；
- 第二、三次点击：`schedule` 与 `source_ended` 的 `ctxTime` 完全相同
  （`4.098`、`8.94`），source 0ms 即死亡，WebAudio 输出链首次中断后不可自行恢复；
- 对照 B 探针 `wx.createInnerAudioContext({ useWebAudioImplement: true })`
  播放同一包内 WAV：`native_probe_create`（+40836ms）→ `canplay`（+25ms）→
  `play`（+37ms）→ `ended`（+1552ms），完整播完约 1.5s；用户现场确认
  **“B 有声且正常”**。

结论：该 iPhone 微信客户端上裸 WebAudio 的输出/会话链路存在系统级兼容缺陷；
采样资源、hash 校验、解码、调度数据与训练状态机均正常。InnerAudio 通道
（底层使用 WebAudio 实现）可正常出声。

### 修复（commit `2cadf2f`）

- 新增 `miniprogram/platform/audio/inner-audio-engine.ts`，实现同一
  `AudioPort` 合同：每个音符一个
  `wx.createInnerAudioContext({ useWebAudioImplement: true })`；按
  `startMs` 定时器起播、在 `startMs + durationMs + 40ms` 释放截止
  `stop()/destroy()`；保持 `velocity / sqrt(同组音符数)` 力度归一化与
  `playbackRateForTuning(shift, tuningCents)` 移调；generation 取消会清理
  全部定时器并停止/销毁音频实例；生命周期写入本地 `audioTrace`。
- `runtime/services.ts` 装配切换到新引擎；`audio-session.ts` 在基础库断言后
  全局设置 `obeyMuteSwitch:false, speakerOn:true`（失败只记录状态，不阻断）。
- 设置页保留 develop/trial 专属“音频自检轨迹”卡片（800ms 刷新、可长按复制，
  纯本地）；定位用的临时 B 探针与旧 `web-audio-engine.ts` 及其测试已删除。
- `assertWebAudioCompatibility("2.19.0")` 保留：该版本同时是
  `createInnerAudioContext({ useWebAudioImplement })` 选项的基础库下限；
  其行为测试迁移到独立的 `tests/compatibility.test.ts`。

### 验收

- TDD：新增 `tests/inner-audio-engine.test.ts` 6 个用例（正常完成与力度/
  移调/src 归一化、延迟事件与释放截止、取消清理、新播放取消旧播放、原生
  `onError` 拒绝并销毁全部实例、手势后状态与订阅）；`audio-trace.test.ts`
  4 个、`audio-session.test.ts` 3 个、`compatibility.test.ts` 1 个。
- 2026-12-21 清理后新鲜 `npm run check:wechat`：PASS；微信子项目
  `22` 个测试文件 / `102` 项测试，ESLint 与 TypeScript 通过；主包
  `1137094 / 1250000` bytes，WAV `7` 个 / `926408` bytes；
  `pages/settings/settings.wxml/.wxss` 经微信开发者工具真实编译器均
  `success: true`；清理版 auto_preview 整包编译推送成功（total
  `1068113` bytes）。
- 真机：在切换到 InnerAudio 引擎的预览构建（auto_preview total
  `1069786` bytes）上，用户确认设置诊断音 A 每次可听、真实训练（单音、
  和声与答题反馈）播放正常。提交 `2cadf2f` 相对该构建仅删除临时 B 探针与
  死代码；清理后的最终提交未再做一次真机听感复核。
- 未记录该 iPhone 型号、iOS 与微信版本；本次只覆盖播放主路径，**不**据此
  宣称完成下列十项真机清单或耳机/外放听感矩阵。

### 体验候选版 `0.1.0` 上传记录（2026-12-21）

- 经用户在会话中明确选择「立即上传 `0.1.0` 体验版（推荐）」并确认七个 demo
  WAV 可用于**小范围体验成员测试**后，执行
  `wechatide -c wechatide upload --upload-version 0.1.0`；异步确认任务
  `confirmation_upload_88f74cf0-f797-44d1-a943-19ed2993d404` 最终
  `status: success / detail: execution_success`（2026-12-21 16:34 CST），
  上传包 `total 1071219 bytes`，对应代码 `d652d45`（音频修复代码为
  `2cadf2f`，文档提交不进入小程序包）。
- 该授权**仅覆盖微信后台体验版与被添加的体验成员小范围测试**；不构成
  Human Gate 2 的公开/生产再分发授权，正式提审与公开发布前仍必须取得钢琴
  样本再分发许可或替换为已批准资产（见 `docs/assets/sample-baseline.md`）。
- 上传后仍需在 `mp.weixin.qq.com` 后台完成（CLI 不提供提审/发布能力）：
  管理 → 版本管理 → 开发版本，找到 `0.1.0` 并「选为体验版」；管理 → 成员管理
  → 体验成员添加测试微信号；体验版入口路径留空（默认 `pages/home/home`）
  或显式填 `pages/home/home`，不要使用微信示例的 `page/index/index`。
- 体验版（`envVersion=trial`）继续显示本地存储诊断卡与音频轨迹卡；WeAnalysis
  在体验版默认不上报，如需在体验版验证测试事件，须在调试控制台写入精确布尔
  `wx.setStorageSync("goldear_analytics_acceptance_v1", true)`；正式 release
  不读该开关并按合同默认上报。
- 本次上传不等于提交审核或发布。正式发布剩余门槛：样本授权（Human Gate 2）、
  MIDI 48–84 设备回录 ≤ `0.5 cents`、十项真机清单余下项、耳机/外放听感矩阵、
  小程序 ICP 备案、后台隐私保护指引与服务类目/主体范围核对、release 实包
  设置页截图与发布后正式版报表观察。

## 七个音频文件

| 文件 | SHA-256 |
| --- | --- |
| `tone-28.wav` | `e012d4e4db34d8b616afde8d4ce11813b69d55eaa6b59835d8a40ec6b85858dc` |
| `tone-34.wav` | `283ff09066ff6fa14d526259c410e08c24bcd078267fa5d92acba5233dfab811` |
| `tone-40.wav` | `1fb470cc5e20ea3c83c517b2949466a7308e1336d521b3236b66c8ebcb7cd530` |
| `tone-46.wav` | `25cbc80d92834a0fcac304119c3669ce316199f31391eccd80de00cd1f7eacd8` |
| `tone-52.wav` | `86dc623823b33cd91cbab8afe3d969ac06b9f43cc98685f9734966a286a0362d` |
| `tone-58.wav` | `e2966ec0179db5aee740f7586cee1c9532e7fd407f5aa6b60bacb46178db750d` |
| `tone-64.wav` | `9d2ff88415b814f44e873e2acf36e9a78d5ec59712e798da1252c299ee418667` |

## 外部 Gate 历史快照（2026-12-21）

以下是公开发布确认前的证据状态。当前发布状态见上方 2026-12-30 记录；本表
继续保留当时记录，便于后续按实际证据更新具体条目。

| Gate | 当前状态 | 完成条件 |
| --- | --- | --- |
| 微信开发者工具打开项目 | PASS | 已安装并导入 `apps/wechat-mini/`；真实 WXML/WXSS 编译、运行时和截图矩阵通过 |
| 注册小程序 AppID | PASS（仅本地） | 真实 AppID 位于 Git 忽略的 private config；Git 跟踪/包体均不包含 |
| We分析后台配置 | PARTIAL | 九事件/十三属性已在后台创建，develop 模拟器九类事件测试收集全部“上报正常”（2026-12-17）；体验版真机验收与发布后首个正式版 DAU、留存、训练漏斗仍待完成 |
| release 设置页实包截图 | PENDING | 在真实 release 构建确认只显示音频卡片，不显示微信本地存储卡片 |
| 样本公开再分发授权 | PENDING | 取得清晰授权或替换为已批准资产后才能公开生产发布 |
| iPhone 微信真机 | PARTIAL | 2026-12-21 一台 iPhone 预览确认设置诊断音与真实训练播放可听（InnerAudio 通道，`2cadf2f`）；仍需记录型号/iOS/微信版本，并完成下列十项清单（断网启动、后台/锁屏中断、统计趋势、重置保留配置等） |
| iPhone PWA/微信设备回录频率 | PENDING | 对 MIDI 48–84 做独立分析工具或音频接口回录，目标误差 ≤ `0.5 cents` |
| iPhone PWA/微信主观听感 | PENDING | 完成耳机/外放四组合听感矩阵，不能用自动 DSP 代替 |

## iPhone 微信真机清单

1. 首次在线进入并完成一组 10 题音程训练；
2. 验证可听播放、播放后显示答案、重播和反馈音频；
3. 统计中出现一个音程趋势点；
4. 第二组只答三题后退出，不新增趋势点；
5. 完成一组 10 题调内音级，趋势只出现在调内音级；
6. 重置后两种趋势清空，最后配置保留；
7. 首次安装后直接断网启动，七个包内根音仍可训练和保存；
8. 设置页显示 `piano-demo-v2`、`7 / 7` 根音和约 `905 KiB`；
9. 训练时切后台或锁屏，当前题排除，回前台后必须点按恢复；
10. 音频诊断、版本提示与安全更新时机正确。

## 音频 v2 真机听感矩阵

| 播放端 | 输出 | 状态 | 必测内容 |
| --- | --- | --- | --- |
| iPhone 微信小程序 | 耳机 | PENDING | 七根音 attack、1 秒 tail、±3 半音 tail、旋律/和声音程、mono 相位/空洞、limiter pumping |
| iPhone 微信小程序 | 外放 | PENDING | 同上，并检查小音量辨识与根音间异常响度 |
| iPhone PWA | 耳机 | PENDING | 与微信逐根音 A/B，比对音高、音色、瞬态和尾部 |
| iPhone PWA | 外放 | PENDING | 与微信逐根音 A/B，比对音高、音色、瞬态和尾部 |

每次听测记录 iPhone 型号、iOS、微信或 Safari/PWA 版本、输出设备、七根音和 ±3 半音结果。任一组合未完成时，不宣称“听感正常”；自动化只证明字节、DSP 阈值、播放率公式和行为契约。

外部 Gate 未完成前，不把微信真机验收、公开发布或整个目标标记为完成。其余不依赖外部输入的实现、自动化、目录整理和证据继续推进。
