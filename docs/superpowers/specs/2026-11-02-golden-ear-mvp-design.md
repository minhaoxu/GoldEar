# 金耳朵 MVP 设计规格

- 日期：2026-11-02
- 状态：已批准
- 产品名称：金耳朵（Golden Ear）
- 目标平台：iPhone 优先的 PWA
- 最低支持：iOS 17；同时验证测试时最新正式版 iOS

## 1. 产品目标

金耳朵是个人使用的相对音高辨认训练器。首版只训练两项能力：

1. 在明确的大调语境中辨认调内音级；
2. 在无调性提示的条件下辨认一度至八度内的音程。

产品面向已经理解音级、音程和基础乐理，但听觉辨认能力不足的用户。它不是乐理课程、演奏辅助工具、自动课程系统或听力水平认证工具。

首版以用户手动选择模块和参数为原则。系统不自动安排每日课程、不锁定难度、不自动调级。每个模块记住最近一次配置，以减少重复操作，但用户进入配置页后仍可查看并修改全部选项。

## 2. 首版范围

### 2.1 包含

- 大调调内音级训练；
- 无调性提示的音程训练；
- 钢琴音色；
- 旋律上行、旋律下行与和声音程；
- 完全手动的候选集合、主音、提示方式、音域、播放形式和题数配置；
- 播放、作答、错误对比和用户主动进入下一题；
- 每道题的正确性、反应时间和重播次数记录；
- 同一配置下的练习表现趋势、混淆矩阵和单次训练明细；
- 本地存储、离线使用和版本化 JSON 导出；
- iPhone Safari 与添加到主屏幕后的 PWA 使用方式。

### 2.2 不包含

- 绝对音高训练；
- 小调、教会调式或调式辨认；
- 和弦性质、转位、和弦功能或和弦级数；
- 节奏、视唱和乐理课程；
- 哼唱、麦克风录音或音高检测；
- 自动课程、基线测评、周期测评、关卡和自动调难度；
- 排行榜、社交、多用户和账户系统；
- 云端同步、数据导入和跨设备恢复；
- 原生 App、小程序和后台播放。

## 3. 产品承诺与统计解释

首版训练的是“调内音级标签辨认”和“音程标签辨认”。产品不声称首版表现能够直接证明用户在旋律听写、和弦功能、调式辨认或真实音乐中的听觉迁移。

统计统一称为“练习表现”，不得称为“听力水平”或“听力提升”。不同配置之间不得汇总正确率或绘制统一趋势。只有规范化配置指纹完全一致的数据才允许形成趋势。

## 4. 核心用户流程

### 4.1 首页

首页采用两个并列模块卡片：

- 调内音级；
- 音程。

底部一级导航为“训练、统计、设置”。首页可以展示最近一次训练的题数和时间，但不展示跨配置汇总正确率。

### 4.2 配置页

点击模块卡片进入该模块的独立配置页。配置页预填该模块上一次成功开始训练时的配置。所有参数在首版中均可见，不设置“高级设置”折叠层。

用户必须选择至少两个候选答案。任何已选择候选在当前音域、播放形式和音色可用范围中没有合法题目时，配置页直接指出冲突并禁止开始训练。

题数选项为 10、20、50 或不限。题数不影响配置指纹。

### 4.3 单题流程

一次题目依次经历：

1. 播放；
2. 等待作答；
3. 持久化答案；
4. 显示反馈；
5. 用户主动进入下一题。

播放期间不显示答案按钮。播放完成后出现大尺寸答案按钮和重播按钮。作答后，答案区由反馈区替换。

反馈区显示用户答案、正确答案、分别播放按钮和交替播放按钮。用户可以跳过反馈音频并立即进入下一题；已经提交成功的答案仍计入练习表现。

### 4.4 会话结束

固定题数完成后显示摘要。不限题数由用户主动退出结束。

只有写入 `endedAt` 的 session 计入“完成训练次数”。异常关闭时 `endedAt` 保持为空；其中已经成功提交的有效 attempts 仍计入对应配置的练习表现。

首版不恢复未完成题目，只恢复该模块最近一次配置。

## 5. 音乐领域规范

### 5.1 音高模型

- 内部音高使用 MIDI 整数；
- A4 等于 MIDI 69 和 440 Hz；
- 使用十二平均律；
- 频率公式为 `440 * 2^((midi - 69) / 12)`；
- 音域上下界均为包含关系；
- 用户界面使用科学音高记法；黑键音名显示为等音组合，例如 `C♯/D♭4`；
- 题目判定只依据 MIDI 音高和音程类别，不依据升降号拼写。

### 5.2 大调音级

大调音级相对主音的半音偏移固定为：

| 音级 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 半音 | 0 | 2 | 4 | 5 | 7 | 9 | 11 |

主音可以是十二个音高类别中的任意一个。一组训练只使用一个主音。目标音可以位于用户题目音域内的任意合法八度。

音级候选至少选择两个。题目生成器以候选音级为 shuffle-bag 单位，每个 bag 中每个候选出现一次；跨 bag 不得连续出现相同音级。

选定音级后，生成器从题目音域中该音级所有合法 MIDI 音高里等概率选择一个。随机源必须可注入 seed，以便测试和问题复现。

### 5.3 调性提示

音级模块提供三种手动选择的提示：

#### 主音提示

- 播放一个主音；
- 时长 800 ms；
- 提示结束后静音 400 ms，再播放目标音。

#### 音阶提示

- 播放 `1–2–3–4–5–6–7–8–7–6–5–4–3–2–1`；
- 每音 250 ms，相邻音起点间隔 300 ms；
- 最后一个音结束后静音 400 ms，再播放目标音。

#### `I–V–I` 提示

- 使用根音位置的大三和弦、属三和弦、大三和弦；
- 若主音 MIDI 为 `t`，三个和弦依次为 `[t,t+4,t+7]`、`[t+7,t+11,t+14]`、`[t,t+4,t+7]`；
- 每个和弦时长 700 ms，相邻和弦起点间隔 850 ms；
- 最后一个和弦结束后静音 400 ms，再播放目标音。

提示音使用确定性锚点算法：在当前音色 `playableRange` 中找到能容纳整段提示的所有主音八度，选择主音 MIDI 与 60 距离最小者；距离相同时选择较低者。不存在合法锚点时，该音色和提示方式组合在配置页中不可用。

用户的 `questionRange` 只约束计分目标音；提示实际使用的 MIDI 音高完整保存到 Question snapshot。

### 5.4 目标音

- 目标音时长 900 ms；
- 目标音开始时刻由提示 AudioPlan 完成时刻加 400 ms 得到；
- 目标音播放结束后进入等待作答状态并开始反应时间计时。

### 5.5 音程枚举

首版固定支持以下 13 类，不支持复音程：

| ID | 中文显示 | 半音数 |
|---|---|---:|
| `P1` | 纯一度 | 0 |
| `m2` | 小二度 | 1 |
| `M2` | 大二度 | 2 |
| `m3` | 小三度 | 3 |
| `M3` | 大三度 | 4 |
| `P4` | 纯四度 | 5 |
| `TT` | 三全音（增四/减五） | 6 |
| `P5` | 纯五度 | 7 |
| `m6` | 小六度 | 8 |
| `M6` | 大六度 | 9 |
| `m7` | 小七度 | 10 |
| `M7` | 大七度 | 11 |
| `P8` | 纯八度 | 12 |

### 5.6 音程形式

用户可选择一种或多种形式：

- `melodicAscending`：先低音后高音；
- `melodicDescending`：先高音后低音；
- `harmonic`：同时播放两音。

音程模块不播放调性提示。

生成器以“候选音程 × 候选形式”的所有合法组合为 shuffle-bag。每个 bag 中每种组合出现一次；跨 bag 不得连续出现同一组合。任何已选组合在 `questionRange` 和当前音色 `playableRange` 的交集中没有合法起始音时，配置无效。

旋律音程每音时长 750 ms，第二音在第一音开始后 950 ms 播放。和声音程两音同时开始，时长 1000 ms。纯一度和声音程只调度一个音频节点，避免响度成为答案线索。

上下行使用相同音程类别；方向不是答案的一部分。两个计分音都必须位于 `questionRange` 与音色 `playableRange` 的交集中。

## 6. 题目、会话和记录契约

以下类型表达规范含义；实现可以调整字段组织，但不得改变行为或数据含义。

```ts
type ExerciseKind = "scale-degree" | "interval";
type InstrumentId = "piano";
type AttemptInclusion = "included" | "excluded";
type ExcludedReason = "audio-interrupted" | null;

type NoteEventV1 = {
  midi: number;
  startMs: number;
  durationMs: number;
  velocity: number; // 0..1
};

type AudioPlanV1 = {
  version: 1;
  instrumentId: InstrumentId;
  assetVersion: string;
  events: NoteEventV1[];
};

type QuestionV1 = {
  schemaVersion: 1;
  id: string;
  exerciseKind: ExerciseKind;
  generatorVersion: string;
  configFingerprintPayload: ConfigFingerprintPayloadV1;
  cuePlan: AudioPlanV1 | null;
  promptPlan: AudioPlanV1;
  correctAnswer: string;
  musicMetadata: Record<string, string | number | string[] | number[]>;
};

type SessionV1 = {
  schemaVersion: 1;
  id: string;
  exerciseKind: ExerciseKind;
  normalizedConfig: ConfigFingerprintPayloadV1;
  configFingerprint: string;
  startedAt: number;
  endedAt: number | null;
};

type FeedbackPlanKind =
  | "selected-answer"
  | "correct-answer"
  | "alternating"
  | "reference-and-correct"
  | "original-question";

type AttemptV1 = {
  schemaVersion: 1;
  id: string;
  sessionId: string;
  configFingerprint: string;
  question: QuestionV1;
  inclusion: AttemptInclusion;
  excludedReason: ExcludedReason;
  userAnswer: string | null;
  isCorrect: boolean | null;
  responseMs: number | null;
  cueReplayCount: number;
  promptReplayCount: number;
  answeredAt: number | null;
  feedbackPlans: Array<{
    kind: FeedbackPlanKind;
    plan: AudioPlanV1;
  }>;
};
```

有效 attempt 必须同时满足：

- `inclusion = included`；
- `excludedReason = null`；
- `userAnswer`、`isCorrect`、`responseMs` 和 `answeredAt` 均不为空；
- IndexedDB 事务已成功提交。

## 7. 配置指纹

配置指纹由规范化 payload 的稳定序列化结果计算。数据库必须同时保存可读 payload 和 hash；hash 不能成为唯一信息来源。

```ts
type ConfigFingerprintPayloadV1 = {
  version: 1;
  exerciseKind: ExerciseKind;
  candidateSet: string[];          // 按规范顺序排序
  tonicPitchClass: number | null;  // 仅音级模块使用
  hintKind: "tonic" | "scale" | "I-V-I" | null;
  intervalForms: Array<
    "melodicAscending" | "melodicDescending" | "harmonic"
  >;
  questionRange: { minMidi: number; maxMidi: number };
  instrumentId: InstrumentId;
  assetVersion: string;
  generatorVersion: string;
  scoringVersion: string;
};
```

规范化规则：

- 音级候选按 `1..7` 排序；
- 音程候选按第 5.5 节枚举顺序排序；
- 音程形式按上行、下行、和声排序；
- 对当前模块无意义的字段使用规范规定的空值，不得省略；
- 题数、session ID、开始时间和字段原始顺序不进入指纹。

以下变化必须提升相应版本，防止不同难度数据被错误合并：

- 题目分布、shuffle-bag 或提示编配变化：提升 `generatorVersion`；
- 计时、included/excluded 或正确性规则变化：提升 `scoringVersion`；
- 音色样本、根音映射、包络或增益变化：提升 `assetVersion`。

## 8. 训练状态与音频生命周期

实现使用单一 reducer 表达以下状态，不引入状态机库：

```text
configuring
  → preparing
  → playing
  → awaiting-answer
  → persisting
  → feedback
  → preparing | completed

任意需要用户恢复音频的状态 → audio-blocked
持久化失败 → persistence-blocked
```

规则如下：

- 播放完成前不能作答；
- 反应时间从目标 AudioPlan 最后一个事件结束时开始，到首次选择答案时结束；
- 重播不重置反应时间；
- 答案提交后不可修改；
- 进入下一题前必须等待 attempt 事务提交；
- 播放中重播按钮禁用，不建立播放请求队列；
- 下一题和退出始终可以取消当前音频；
- 重播操作顺序固定为：取消当前节点、检查或恢复 AudioContext、安排本次播放；
- `resume()` 必须由用户手势直接触发；恢复进行中禁用播放按钮；
- 每次调度前检查 AudioContext 当前状态，不依赖过去的状态缓存。

每次播放持有取消 token，并记录本次创建的全部 AudioNode。取消时停止并断开这些节点。过期 Promise 完成后不得再次启动旧播放。

系统切后台、锁屏、发生音频抢占，或 AudioContext 进入 `suspended`、`interrupted`、`closed` 时：

1. 立即取消当前播放并停止计时；
2. 当前 Question 写入一个 `excluded` attempt，原因是 `audio-interrupted`；
3. 界面显示“点按恢复音频”；
4. 用户点按并成功恢复后生成新 Question；
5. 已听过的旧 Question 不得重新计分。

若用户在尚未作答时主动退出，不生成 attempt。若用户已作答并成功提交，跳过反馈音频不改变其 included 状态。

## 9. 错误反馈

### 9.1 音级错误

按以下顺序提供可单独触发的播放操作：

1. 用户选择的音级；
2. 正确音级；
3. 用户选择与正确音级交替两轮；
4. 主音与正确音级。

所有对比音使用本题相同主音、相同音色和与本题目标最接近的合法八度。实际生成的对比计划保存到 Attempt 的 `feedbackPlans`。

### 9.2 音程错误

按以下顺序提供可单独触发的播放操作：

1. 原题；
2. 从原题第一个音构造的用户所选音程；
3. 正确音程；
4. 用户所选和正确音程交替两轮；
5. 原题。

若用户所选音程无法在相同方向和音域内从原起始音构造，反馈计划以距离原起始音最近的合法起始音构造，并明确显示该变化。

正确作答的 Attempt 使用空的 `feedbackPlans`。音频中断产生的 excluded Attempt 也使用空的 `feedbackPlans`。

## 10. 音频引擎与音色资产

首版使用一个基于原生 Web Audio API 的 AudioEngine。业务模块只生成 AudioPlan，不直接创建 AudioNode。

所有计分单音使用基准 `velocity = 0.8`，velocity 在线性增益域中解释。AudioEngine 在同一时刻有多个音符时额外使用 `1 / sqrt(并发音符数)` 的增益归一化，再应用统一包络，避免和声音程或和弦因节点数量产生直接的响度答案线索。纯一度和声音程仍只创建一个节点。

首版只提供钢琴采样音色。不得静默用其他音色替换加载失败的钢琴；用户可以明确重试或返回配置页。

每个采样音色必须提供版本化 manifest：

```ts
type SampleManifestV1 = {
  schemaVersion: 1;
  instrumentId: "piano";
  assetVersion: string;
  sourceName: string;
  sourceUrl: string;
  licenseId: string;
  licenseTextPath: string;
  playableRange: { minMidi: number; maxMidi: number };
  maxShiftSemitones: 3;
  samples: Array<{
    rootMidi: number;
    path: string;
    sha256: string;
  }>;
};
```

### 10.1 Demo Baseline 与 Approved Baseline（资产许可边界）

本规格支持两个阶段的资产基线：

- **Demo Baseline（本地 Demo）**：用于本地开发与真机验证（Safari / 主屏 PWA）。要求：
  - 锁定上游来源（URL + 固定 archive/commit）；
  - 记录上游 README / LICENSE 的证据与哈希；
  - 记录拟用 root 样本的精确文件名、MIDI root 映射与每个源文件 SHA-256；
  - 用户明确批准“作为本地 Demo 资产来源与子集”。
  - **许可不确定不阻塞 Demo Goal**，但必须在文档中明确标记为“未完成生产/公开分发许可审查”，且 **禁止** 基于 Demo Baseline 进行任何公开/生产分发或 CloudBase 部署。

- **Approved Baseline（公开/生产）**：用于任何公开/生产分发（包括 CloudBase 生产部署）。要求：
  - 满足 Demo Baseline 的全部来源与完整性要求；
  - **许可证必须明确允许应用内分发**，且由用户批准进入 Approved Baseline；
  - 许可审查在 **人工闸门 2** 形成可复核证据并通过。

资产自动化验收：

- 对 playableRange 中每个 MIDI 音高，最近根音的绝对移调不得超过 3 个半音；
- 对根音样本和引擎离线渲染后的每个可播放音，稳定段基频误差不得超过 5 cents；
- 使用实际 gain 和 envelope 渲染后的峰值不得高于 `-1 dBFS`；
- 统一渲染 2 秒，去除前导静音后，使用 BS.1770 integrated loudness 计算同音色样本，最大差异目标不超过 3 LU；
- 每个文件必须成功解码且 SHA-256 与 manifest 一致。

真机验收同时覆盖 iPhone 外放和耳机。

## 11. 本地存储与导出

使用 IndexedDB，数据库名称为 `golden-ear`，首版 schema 版本为 1。仅建立两个业务对象仓库：

- `sessions`：主键 `id`，索引 `startedAt`、`endedAt`、`exerciseKind`、`configFingerprint`；
- `attempts`：主键 `id`，索引 `sessionId`、`answeredAt`、`inclusion`、`configFingerprint`。

模块最近配置和纯界面偏好保存在 localStorage，不进入训练数据导出。

写入 attempt 失败时进入 `persistence-blocked`：

- 下一题按钮禁用；
- 显示明确错误和重试按钮；
- 重试成功后继续；
- 用户选择退出时，本题不计入统计，session 保持未完成；
- 不得把只存在内存中的答案显示为已经保存。

应用在设置页 feature-detect `navigator.storage.persisted()` 和 `navigator.storage.persist()`。不支持或返回 false 时只展示本地数据可能被清除的风险，不阻止训练，也不触发 Goal STOP。

### 11.1 JSON 导出

设置页提供只读导出，不提供导入。导出内容为：

```ts
type GoldenEarExportV1 = {
  exportSchemaVersion: 1;
  appVersion: string;
  exportedAt: number;
  sessions: SessionV1[];
  attempts: AttemptV1[];
};
```

文件名固定格式为 `golden-ear-export-YYYYMMDD-HHmmss.json`。字段顺序不构成格式契约。导出序列化或下载失败时必须显示错误，不得报告成功。Safari 和主屏 PWA 均需完成实际下载验收。

## 12. 练习表现与统计

统计只使用 `included` attempts。

### 12.1 全局页

全局页只展示：

- 完成训练次数；
- 已保存题目总数；
- 最近训练列表；
- 各配置指纹的入口。

不得展示跨配置汇总正确率。

### 12.2 配置趋势

相同配置指纹累计不足 20 个 included attempts 时，只展示样本数、逐题明细和“数据不足，暂不绘制趋势”。达到 20 个后才显示：

- 正确率趋势；
- 平均首次作答时间；
- 平均提示重播次数；
- 平均目标重播次数；
- 零重播题正确率；
- 有重播题正确率。

### 12.3 混淆矩阵

矩阵行表示正确答案，列表示用户答案。音级和音程分别统计。筛选条件改变时只读取匹配的 included attempts。

### 12.4 单次训练明细

显示规范化配置、开始与结束时间、included 题数、excluded 题数和逐题结果。未完成 session 清楚标记为未完成，不计入完成训练次数。

## 13. PWA 与离线契约

应用部署为 HTTPS 静态站点。首选腾讯云 CloudBase 静态托管；首版不使用后端能力。

PWA manifest 至少定义名称、短名称、主题色、背景色、standalone 显示方式和完整图标集合。Service Worker 负责应用壳和已获取音色资源的缓存。

离线验收定义为：应用已经在线成功打开，并至少成功使用过目标音色一次后，在断网条件下，Safari 和主屏 PWA 均能够：

- 启动应用；
- 进入使用该已缓存音色的训练；
- 播放题目；
- 提交答案并写入 IndexedDB；
- 重新打开并读到记录。

从未获取过的音色在离线时必须标记不可用，不得在训练中途才失败。

发现新 Service Worker 时：

- 没有活动 session 时可以提示刷新；
- 有活动 session 时延后更新提示，直到 session 结束或退出；
- 首版不模拟不存在的旧 schema 或旧 Service Worker；真实 v2 出现时再增加迁移测试。

## 14. 最小技术架构

### 14.1 生产依赖边界

- React；
- React DOM；
- TypeScript；
- Vite；
- `idb`；
- `vite-plugin-pwa`；
- 浏览器原生 Web Audio API。

不引入路由库、状态机库、音频框架、图表库、后端 SDK、同步框架或插件系统。页面导航由应用内部视图状态完成；统计图使用 SVG。

实施计划必须在 Goal 创建前解析并锁定具体依赖版本，生成 lockfile。Goal 运行期间增加或更换生产依赖属于 STOP 条件。

### 14.2 模块边界

```text
music-domain     纯音高、音级和音程规则
exercise         配置校验、shuffle-bag 和题目生成
audio            AudioPlan 创建、调度、取消和资产加载
session          单 reducer、计时和 attempt 生命周期
storage          IndexedDB 写入、查询和 JSON 导出
statistics       纯聚合函数和配置指纹
ui               页面与组件
```

未来增加小调、调式或和弦时，通过新的 ExerciseKind 或新的版本化配置联合分支扩展。首版不建设动态插件系统。

## 15. TDD 规则

任何生产行为都遵循：

1. 编写一个描述该行为的测试；
2. 运行并确认测试因行为尚未实现而失败，而非语法或环境错误；
3. 编写使该测试通过的最少生产代码；
4. 运行目标测试和完整测试集；
5. 保持全绿后再重构；
6. 缺陷修复必须先添加可复现缺陷的失败测试。

按垂直切片记录 RED 和 GREEN 命令结果；不要求为每个微小测试永久保存失败工件。可自动验证的代码行为必须执行 RED→GREEN；真实设备的响度、外放可辨性和安装体验由人工闸门留证，不伪造自动化 RED。

覆盖率只用于发现缺口，不作为 Definition of Done 的硬性百分比。完成标准是每个确认功能点都映射到行为测试或明确的真机步骤。

### 15.1 测试工具

- Vitest：领域规则、生成器、reducer、统计、指纹和存储；
- Testing Library：配置、作答、反馈、统计和错误状态；
- Playwright：Chromium 与桌面 WebKit 的完整流程、刷新持久化和离线行为；
- fake-indexeddb：IndexedDB 自动化测试；
- OfflineAudioContext 与信号分析：音色解码、频率、削波和响度检查。

### 15.2 必须覆盖的行为

| 范围 | 自动化行为契约 |
|---|---|
| 音级 | 十二主音下 1–7 级映射正确；移调等价 |
| 音程 | 13 类半音数正确；上下行互逆；和声两音均在范围内 |
| 配置 | 至少两个候选；所有候选组合可达；非法组合立即拒绝 |
| shuffle-bag | 每轮全候选可达；分布确定；跨轮不连续重复 |
| 提示 | 三种提示严格生成规范 AudioPlan；锚点算法确定 |
| session | 未播放完不能答；答案不可修改；持久化后才能下一题 |
| 计时 | 从目标结束到首次选择；重播不重置；中断题排除 |
| 取消 | 下一题、退出、中断和过期 Promise 不产生旧音频 |
| 反馈 | 用户答案、正确答案及交替播放计划正确 |
| 存储 | 建库、写入、等待事务、重开读取和写失败阻塞 |
| 指纹 | 字段顺序无关；候选集合排序；版本变化产生新指纹 |
| 统计 | 只含 included；20 题阈值；混淆矩阵方向正确 |
| 导出 | schema、文件名、内容和失败提示正确 |
| PWA | 当前版本缓存；已缓存音色离线可用；未缓存音色禁用 |
| UI | 首页、完整配置、三阶段题目流程和三层统计可操作 |

测试不得依赖随机概率来断言分布，不使用脆弱的全页截图作为核心验收，不用 mock 行为代替可直接测试的真实纯函数。

### 15.3 端到端路径

至少包含：

1. 大调音级：配置、提示、作答错误、对比反馈、保存、统计；
2. 音程：选择多个音程和形式、作答正确、保存、混淆矩阵；
3. 刷新：作答保存后刷新，记录仍存在；
4. 离线：已缓存音色下离线启动、答题、重开；
5. 故障：音色加载失败和 IndexedDB 写失败均不会产生虚假成功状态。

## 16. 人工真机矩阵

闸门中的真机验证至少覆盖最低支持的 iOS 17 和测试时最新正式版 iOS；每个版本同时覆盖 Safari 和主屏 PWA。

| 场景 | 期望行为 |
|---|---|
| 首次点击开始 | AudioContext 由用户手势成功解锁 |
| 切后台再返回 | 当前题排除；点按后恢复并生成新题 |
| 锁屏再返回 | 不残留旧音频；恢复路径明确 |
| 来电或其他音频抢占 | 停止计时和旧节点；当前题不计分 |
| 耳机插拔或蓝牙切换 | 不播放旧队列；需要时提示恢复 |
| 快速双击重播 | 按钮禁用期间不排队、不重叠 |
| 反馈播放中下一题 | 反馈立即停止，新题无残留音频 |
| Safari 离线重开 | 已缓存音色可训练并保存 |
| 主屏 PWA 离线重开 | 已缓存音色可训练并保存 |
| JSON 导出 | 两种环境都能产生可读取文件 |
| 钢琴外放 | 目标音域内音高与差异可辨 |
| 钢琴耳机 | 目标音域内音高与差异可辨 |

## 17. Goal 模式执行契约

Goal 只能在用户批准本规格和后续实施计划、并建立 Approved Baseline 后创建。Approved Baseline 包含：

- 锁定的依赖和 lockfile；
- 数据 schema 与版本；
- 音乐规则和时序；
- 资产来源、许可证、manifest、质量阈值和验收协议；
- 自动化验收矩阵；
- 真机验收设备与系统版本。

### 17.1 自动执行边界

Goal 可以自主：

- 按 TDD 编写实现和自动化测试；
- 运行类型检查、测试、构建和本地预览；
- 修复不改变已批准语义的缺陷；
- 生成待验收构建、部署说明和真机步骤；
- 在人工闸门之间持续推进。

Goal 不得自主：

- 改变音乐规则、数据含义、支持平台或产品范围；
- 新增或替换生产依赖；
- 修改已批准 schema、指纹字段或版本策略；
- 采用未经批准的音色资产；
- 降低音高、削波、响度、离线或真机验收门槛；
- 执行 CloudBase 生产部署。

### 17.2 硬 STOP 条件

发生下列任一情况，Goal 必须停止并请求用户决策：

- 需要改变 fingerprint、schema、训练语义或资产；
- **提出公开/生产分发（含 CloudBase 部署）**，但样本许可证无法明确允许应用内分发；
- 无法达到质量阈值；
- iOS 17 或最新正式版行为与本规格冲突；
- 需要缩小 playableRange 或改变训练规则才能通过真机；
- 自动化测试与人工验收矛盾；
- 本规格存在两个会产生不同用户可见行为的合理解释；
- 需要新增生产依赖或外部服务。

`navigator.storage.persist()` 不支持或返回 false 不是 STOP 条件，只需按规格展示风险。

### 17.3 人工闸门 1：最小纵切片

在实现完整音程模块和钢琴采样音色（非 smoke fixture）前，必须先通过：

- 一道大调音级题的配置、播放、作答、保存和最小统计；
- 至少一个钢琴样本资产的 fetch、decodeAudioData、AudioBufferSourceNode、Service Worker 缓存和播放 smoke test；
- iPhone Safari 与主屏 PWA 的用户手势解锁；
- 切后台或音频中断后的排除、点按恢复和新题生成；
- attempt 事务提交及重新打开读取；
- 离线重新打开。

闸门 1 未获用户批准前，Goal 不得批量扩展到完整音程。

### 17.4 人工闸门 2：生产部署

CloudBase 生产部署前必须完成：

- 全部自动化行为契约；
- 最低 iOS 17 与最新正式版真机矩阵；
- 钢琴离线渲染阈值；
- 钢琴外放与耳机可辨性步骤；
- Safari 和主屏 PWA 的离线、导出和存储错误检查；
- 样本许可证对“公开/生产应用内分发”的明确许可与可复核证据；
- Approved Baseline 无未批准漂移；
- 用户明确批准生产部署。

## 18. 后续迭代原则

首版交付后，每项新增能力先形成独立小规格，再进入实施计划和新的 Goal 迭代。优先候选顺序为：

1. 小调音级；
2. 短旋律中的音级迁移；
3. 音阶与调式辨认；
4. 三和弦性质与转位；
5. 调内和弦级数；
6. 可选哼唱和麦克风音高检测；
7. 节奏与视唱。

该顺序是路线图，不属于当前 MVP 的交付义务。
