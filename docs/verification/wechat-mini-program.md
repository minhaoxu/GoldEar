# 微信小程序等价复刻验证

**状态：** 自动化 PASS；微信开发者工具、注册 AppID、合法 download 域名、iPhone 微信真机和样本公开分发授权 PENDING。

**日期：** 2026-12-14

**隔离分支：** `worktree-wechat-mini-parity`

**worktree：** `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity`

**PWA 行为基线：** `83108604949fcf04710bd33b8a15d7969aeefbd7`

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

## 功能等价矩阵

| 功能 | PWA | 微信小程序 | 自动化证据 |
| --- | --- | --- | --- |
| 调内音级配置与校验 | React + localStorage | 原生 picker/checkbox/radio + wx storage | core config tests、page-model tests、fingerprint parity |
| 音程配置与校验 | React + localStorage | 原生 checkbox/picker + wx storage | core interval tests、page-model tests、question parity |
| shuffle bag 和问题生成 | 共享 core | 共享生成 core | `question-parity.test.ts` 固定随机序列 |
| 播放完成前隐藏答案 | React TrainingScreen | training WXML/view-model | PWA E2E、`page-models.test.ts` |
| 重播和错误反馈 | Web Audio | `wx.createWebAudioContext` | core feedback tests、WebAudio engine tests |
| 音频中断排除当前题 | visibility/audio state | App hide/WebAudio state | 89 个 PWA session tests、training runtime test |
| 写入失败阻止下一题并重试 | IndexedDB transaction | generation storage 单实体写入 | PWA E2E、repository contract、training page flow |
| 完整训练趋势 | IndexedDB raw records | wx storage raw records | recent-training tests、statistics parity |
| 题型趋势隔离 | 调内音级/音程 | 调内音级/音程 | PWA E2E、statistics page flow |
| 重置保留最后配置 | IndexedDB clear + localStorage | generation switch + 独立偏好键 | PWA E2E、storage tests、repository contract |
| 更新期间协调 | Service Worker prompt | UpdateManager coordinator | PWA App tests、update coordinator tests |
| 在线使用后离线音频 | Service Worker runtime cache | hash 校验后的用户文件缓存 | PWA offline E2E、sample cache tests |
| 音频诊断和状态 | 设置页 | 原生设置页 | PWA settings tests、native page artifact tests |

## 自动化证据

### `npm run check`

2026-12-14 在隔离 worktree 新鲜运行，结果 PASS：

- shared core：`16` 个测试文件、`113` 项测试通过，ESLint 与 TypeScript 通过；
- React PWA：`17` 个测试文件、`236` 项测试通过；
- 原生微信小程序：`12` 个测试文件、`34` 项测试通过，ESLint 与 TypeScript 通过；
- cross-platform parity：`9` 个测试文件、`15` 项测试通过；
- 总计：`54` 个测试文件、`398` 项测试通过；
- PWA TypeScript、Vite 与 PWA `generateSW` 构建通过；
- PWA precache：`14 entries (297.05 KiB)`；
- 微信 TypeScript、共享生成和包体审计通过；
- 微信共享生成：`24` 个 JavaScript 模块及对应 declarations；
- 微信主包审计：`169307` bytes，小于 `2097152` bytes；
- 微信小程序包内 WAV：`0`。

### `npm run e2e`

结果：`13 passed`、`1 skipped`。跳过项仍是已批准的 macOS 14 + Playwright WebKit 离线重载限制；Chromium offline warm-reload 通过。没有新增跳过或删除浏览器测试。

### 双端 parity

- scale-degree fingerprint：`393e6d4d947089bea8f243428c10389c21ccf53cd78817019af1d61f806d39c5`；
- interval fingerprint：`6bc89e2442838d3d015fcaf6cbff00c532ea74b9eb5a37f569b7d36e1f7ce5db`；
- 源码 core 与微信生成 core 的 fingerprint、固定题目、AudioPlan、reducer 和统计结果逐值相同；
- IndexedDB 与微信 generation storage 通过同一 `TrainingRepository` 合同；
- `shared-generated/manifest.json` 中每个 JavaScript 模块均完成 SHA-256 字节校验；
- 应用目录不含 `resource/`、真实 private config、私钥或 WAV。
- native runtime 集成完成 10 次播放/作答/持久化/NEXT，验证 `endedAt`、10 个 attempts 和一个完整趋势点；
- Settings 只把 hash 有效的缓存根音计为离线可用，并显示 asset version、根音数量和字节数；
- `npm audit --omit=dev --json`：生产依赖漏洞 `0`；
- 完整 `npm audit --json`：`13 moderate + 1 critical`，均在开发工具依赖链；本分支 lockfile 只增加 workspace links，没有升级或新增第三方版本。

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

## 七个音频文件

| 文件 | SHA-256 |
| --- | --- |
| `tone-28.wav` | `2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538` |
| `tone-34.wav` | `14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34` |
| `tone-40.wav` | `a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d` |
| `tone-46.wav` | `e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c` |
| `tone-52.wav` | `fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f` |
| `tone-58.wav` | `1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694` |
| `tone-64.wav` | `189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb` |

## 外部 Gate

| Gate | 当前状态 | 完成条件 |
| --- | --- | --- |
| 微信开发者工具打开项目 | PENDING：本机 `/Applications` 未找到微信开发者工具 | 安装工具，导入 `apps/wechat-mini/`，构建/预览无错误 |
| 注册小程序 AppID | PENDING | 将真实 AppID 写入 Git 忽略的 `project.private.config.json` |
| 合法 download 域名 | PENDING | 在微信后台配置音频 HTTPS host，真机下载成功 |
| 样本公开再分发授权 | PENDING | 取得清晰授权或替换为已批准资产后才能公开生产发布 |
| iPhone 微信真机 | PENDING | 完成下列十项人工清单并记录设备、iOS、微信版本和证据 |

## iPhone 微信真机清单

1. 首次在线进入并完成一组 10 题音程训练；
2. 验证可听播放、播放后显示答案、重播和反馈音频；
3. 统计中出现一个音程趋势点；
4. 第二组只答三题后退出，不新增趋势点；
5. 完成一组 10 题调内音级，趋势只出现在调内音级；
6. 重置后两种趋势清空，最后配置保留；
7. 在线使用目标样本后断网重启，缓存样本仍可训练和保存；
8. 未缓存样本在离线时明确失败，不静音通过；
9. 训练时切后台或锁屏，当前题排除，回前台后必须点按恢复；
10. 音频诊断、版本提示与安全更新时机正确。

外部 Gate 未完成前，不把微信真机验收、公开发布或整个目标标记为完成。其余不依赖外部输入的实现、自动化、目录整理和证据继续推进。
