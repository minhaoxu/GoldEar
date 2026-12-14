# GoldEar Bundled Piano Demo V2 Design

**状态：** 用户已批准继续实施；按默认策略记录决策，完成后统一 review。

**日期：** 2026-12-14

**起点提交：** `62dfa0e55297de80dd21b72ebd653997f8283e33`

## 1. 目标

将当前七个远程缓存的 `piano-demo-v1` WAV 优化为可直接放入微信小程序主包的 `piano-demo-v2`，同时让 PWA 使用完全相同的七个新字节，并保持 C3–C6 全音域、题目行为、移调规则和现有验收语义。

完成后：

- 微信小程序首次安装、未联网时也具备全部七个根音；
- 不再依赖音频 download 域名或首次在线 warm-up；
- PWA 与微信使用同一 canonical asset 源和同一 manifest；
- 微信主包继续小于 2 MiB；
- `assetVersion` 变为 `piano-demo-v2`，新训练记录与 v1 历史记录自然隔离。

## 2. 当前事实

### 2.1 音域覆盖

七个根音是 MIDI `48, 54, 60, 66, 72, 78, 84`，即 C3、F♯3、C4、F♯4、C5、F♯5、C6。目标范围为 MIDI 48–84，共三个八度、37 个半音位置。每个目标音选择最近根音并最多移调 ±3 半音，因此七个文件已完整覆盖多个八度。

### 2.2 原始文件

每个 v1 文件均为：

- 9.000 秒；
- 44.1 kHz；
- 16-bit signed PCM；
- 双声道；
- 1,587,644 bytes。

七个文件合计约 10.6 MiB。

### 2.3 实际播放需求

最长事件为 1000 ms，engine 另加 40 ms release。最大向上移调 +3 半音时 playback rate 为 `2 ** (3 / 12)`，1.04 秒墙钟时间最多消耗约 1.237 秒源数据。1.5 秒源长度提供约 263 ms 余量。

### 2.4 声道差异

左右声道相关系数实测范围为 `-0.087805` 至 `0.892794`，不是重复通道。转 mono 会移除空间信息，必须通过外放和耳机听感 Gate；不能把它描述为无差别的机械去重。

## 3. 决策记录

| ID | 决策 | 理由 |
| --- | --- | --- |
| A001 | 保留七个独立根音文件 | 已完整覆盖 C3–C6；独立解码、错误隔离和 manifest 简单 |
| A002 | 每个文件裁剪为 1.500 秒 | 覆盖最长事件、release 和 +3 半音移调所需源数据 |
| A003 | 保持 44.1 kHz、16-bit PCM WAV | 不引入 MP3/AAC 解码差异、编码延迟或有损伪影 |
| A004 | 双声道以 `(L + R) / 2` 算术平均转单声道，四舍五入并夹紧到 int16 | 标准、确定、可由 Node 内置能力重复生成；声道改变由人工听感 Gate 管理 |
| A005 | 对 0.200–1.200 秒稳定段做确定性 RMS 归一到 -20 dBFS；随后用 5 ms look-ahead、50 ms 线性 release 的离线 limiter 把全文件限制在 -1 dBFS | 单一线性增益无法同时满足稳定段响度与 attack 峰值；look-ahead limiter 只约束瞬态，避免 int16 饱和并保持稳定段响度 |
| A006 | 不合并 audio sprite | PCM 合并只节省不到 1 KiB header；会增加 segment offset、整体解码和单点失败复杂度 |
| A007 | 不使用有损编码 | 裁剪+mono 已达到约 0.88 MiB，无需用听感风险换取额外几百 KiB |
| A008 | canonical assets 存放在 `packages/audio-assets/piano-demo-v2/` | 单一提交源；PWA public 与微信 package 文件由构建脚本生成，避免提交两份二进制 |
| A009 | 生成目标目录 Git ignored | 防止相同 WAV 重复进入 Git；构建前自动从 canonical 源复制并逐文件 hash 校验 |
| A010 | v1 文件从当前树删除，但保留于 Git 历史 | 不继续打包或维护冗余 10.6 MiB；离线 authoring 脚本可从批准源重新生成 v2 |
| A011 | 微信默认只读包内资源，不再启用远程 fallback | 实现真正首次离线；移除 download 域名 Gate 和网络失败路径 |
| A012 | PWA 与微信同时切换 v2 | 保持双端音频字节、manifest、fingerprint 和验收一致 |
| A013 | manifest 为每根音记录 `tuningCents`，engine 使用 `2 ** ((shift * 100 - tuningCents) / 1200)` | 原始根音实测偏高约 +2.31 至 +7.81 cents；整数半音移调本身不能消除源采样调音误差 |
| A014 | 自动 DSP 证明频点、peak 和 RMS；真机 Gate 证明主观音色、瞬态与 mono 听感 | 数学频率准确可以量化，听感正常不能由公式或单一指标替代 |
| A015 | limiter 输出必须全文件 peak ≤ -1 dBFS 且饱和样本数为 0 | 初版只测稳定窗，导致 `tone-58` 52 个、`tone-64` 3,323 个饱和样本；全文件门槛防止确定性失真回归 |

## 4. 大小预算

单文件音频数据：

```text
1.5 seconds × 44100 frames/second × 1 channel × 2 bytes = 132300 bytes
```

加 WAV header 后约 132,344 bytes；七个约 926,408 bytes（约 0.88 MiB）。当前微信代码与生成物约 169,307 bytes，因此预计主包约 1.05 MiB，保留约 1 MiB 余量。

验收上限：

- 七个 canonical WAV 合计必须小于 950,000 bytes；
- 微信主包必须小于 1,250,000 bytes，严格低于平台 2 MiB；
- 每个文件必须恰好 mono / 44.1 kHz / 16-bit PCM / 1.500 秒；
- 每个根音原始稳定段必须在目标 MIDI ±10 cents 内；
- manifest 校正后 48–84 每个目标频率残差必须 ≤0.5 cents；
- v2 稳定段 RMS 为 -20 dBFS ±0.25 dB，跨根音差 ≤0.5 dB；
- v2 全文件 peak 必须 ≤ -1 dBFS，`-32768`/`32767` 饱和样本数必须为 0。

## 5. 目录与构建

```text
packages/audio-assets/piano-demo-v2/
├── tone-28.wav
├── tone-34.wav
├── tone-40.wav
├── tone-46.wav
├── tone-52.wav
├── tone-58.wav
└── tone-64.wav

apps/pwa/public/audio/piano-demo-v2/                 generated, ignored
apps/wechat-mini/miniprogram/assets/audio/piano-demo-v2/ generated, ignored
```

新增 `scripts/prepare-audio-assets.mjs`：

1. 读取 canonical 七文件；
2. 验证文件名、WAV header、格式、帧数和 SHA-256；
3. 只重建两个精确生成目标目录；
4. 复制后重新计算 SHA-256；
5. 输出文件数、总字节和目标路径。

根命令与 app scripts 保证以下入口都会先准备资源：

- PWA `dev`、`build`、`preview`、E2E web server；
- 微信 `build:wechat`、`check:wechat`、parity；
- manifest 生成和包体审计。

## 6. Authoring 转换

新增 `scripts/generate-piano-demo-v2.mjs`，用于一次性或审计性资产生成，不属于普通 build：

- 输入必须是批准的 v1 stereo PCM 文件；
- 验证 v1 的七个已知 SHA-256；
- 只读取前 66,150 frames；
- 每帧输出 `round((left + right) / 2)`，夹紧为 int16；
- 用 0.200–1.200 秒窗口估计 RMS，应用目标 -20 dBFS 的线性增益；
- 在量化回 int16 前应用 5 ms look-ahead、50 ms 线性 release 的离线 limiter，并以全文件 -1 dBFS ceiling 约束输出；
- 用确定性 YIN/CMND 稳定段估计根音基频并计算 `tuningCents`；
- 写标准 44-byte PCM WAV header；
- 输出到明确的临时或 canonical 目录；
- 打印 v1/v2 hash、声道、采样率、帧数、时长和字节数。

脚本不得在普通 build 中读取 `resource/`。日常 build 只消费已提交 canonical v2。

## 7. Manifest 与数据契约

共享 manifest 更新为：

- `assetVersion: "piano-demo-v2"`；
- 路径 `/audio/piano-demo-v2/tone-*.wav`；
- 七个新 SHA-256；
- 每个 root 增加实测 `tuningCents`；
- root MIDI、playable range 48–84 和 `maxShiftSemitones: 3` 不变。

两端 engine 的播放率统一为 `2 ** ((shift * 100 - tuningCents) / 1200)`。两种 config 的字面版本更新为 v2。已有 IndexedDB 和 wx storage 中的 v1 session/attempt 保持可读；最后配置若仍是 v1，会按现有校验安全回退到 v2 默认配置。新 fingerprint 包含 v2 assetVersion，因此不会与历史 v1 配置混淆。

## 8. 微信包内读取

`WechatSampleCache` 增加明确 bundled 模式：

- 通过 `FileSystemManager.readFile` 读取 `assets/audio/piano-demo-v2/<file>`；
- 每次首次 decode 前仍校验 SHA-256；
- 不复制到 `USER_DATA_PATH`；
- `status()` 把 hash 有效的包内七根音报告为离线可用；
- 当前生产装配不提供 HTTPS base URL，也不调用 `wx.downloadFile`；
- 远程 IO helper 可保留为未使用的独立能力，但不得成为默认路径或验收依赖。

设置页显示 v2、`7 / 7` 根音和包内总字节。

## 9. PWA 行为

PWA 从生成的 `/audio/piano-demo-v2/*.wav` 加载。Service Worker 与 browser tests 更新为七个 v2 路径。安装、播放、离线 warm-reload、IndexedDB 和 UI 行为不变。

由于文件变小，PWA 构建与部署 artifact 仍包含七个 WAV，但总上传体积显著下降。本轮不自动部署 CloudBase。

## 10. 测试与验收

### 自动化

- 转换器 RED/GREEN：固定 v1 输入生成固定 v2 bytes；
- pitch estimator 用固定正弦向量证明误差 ≤0.5 cents；
- WAV header：mono、44.1 kHz、16-bit、66,150 frames；
- 时长：1.500 秒；
- canonical 总字节 < 950,000；
- manifest 七个 hash 与 canonical bytes 相同；
- 七根音 raw pitch 偏差在 ±10 cents，校正后的 48–84 目标矩阵残差 ≤0.5 cents；
- 稳定段 RMS、全文件 peak 和零饱和样本满足本设计阈值；
- prepare 后 PWA/微信生成副本逐字节相同；
- PWA sample selection、audio engine、344 基线行为继续通过；
- 微信 bundled cache 在无 network dependency 时读取、hash 校验和 decode；
- 微信 package 恰含七个允许的 v2 WAV，主包 < 1,250,000 bytes；
- parity artifact test 不再要求微信 WAV 为 0，而要求恰好七个 v2 hash；
- 全仓 lint/typecheck/tests/build、PWA E2E 和完整 diff Gate 通过。

### 人工听感 Gate

至少在 iPhone 微信、iPhone PWA/耳机和外放比较 v1/v2：

1. 每个七根音的 attack 不缺失；
2. 1 秒播放无提前截断；
3. +3/-3 半音移调无尾部断裂；
4. 旋律音程与和声音程可清晰辨认；
5. mono 没有明显相位抵消、空洞、limiter pumping、attack 变钝或异常响度；
6. 两种训练完整 10 题并保存趋势。

没有真机听感证据时，音质 Gate 保持 PENDING；自动化只能证明格式、字节、范围和行为契约。

## 11. 回滚

所有变更位于隔离 worktree。若 v2 听感不通过，回滚 v2 资产提交即可恢复 v1；不得覆盖 Git 历史或修改用户 `resource/`。CloudBase 未自动部署，因此无需远端回滚。
