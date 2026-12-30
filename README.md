# GoldEar / 金耳朵

GoldEar 同时维护 React PWA 与原生微信小程序。两端共享同一套 TypeScript 音乐领域、题目生成、训练状态、fingerprint 和统计逻辑；平台 UI、音频、存储、生命周期与更新分别适配。

## 当前发布状态

用户于 `2026-12-30` 确认微信小程序 `0.1.0` 已公开发布。此日期为确认记录日期，
不是推定的发布时间。本分支 `worktree-wechat-mini-parity` 保存已开发的小程序与
共享 workspace；开发指导见 `AGENTS.md`。早期 `2026-12-21` 体验版上传记录保留
为历史证据，当前状态以用户的公开发布确认为准。

## 目录

```text
apps/pwa/              React 19 + Vite PWA、浏览器适配器与 Playwright
apps/wechat-mini/      原生 WXML/WXSS/TypeScript 微信小程序
packages/core/         两端共享且不依赖 React、DOM、IndexedDB 或 wx 的业务核心
packages/parity-tests/ 固定向量、双端合同和构建边界测试
scripts/               workspace、共享生成物、音频 manifest 与包体审计
docs/                  设计、计划、部署记录与验收证据
resource/              用户素材区；不提交、不构建、不上传
```

## 常用命令

```bash
npm ci --cache /private/tmp/goldear-npm-cache
npm run check
npm run e2e
npm run dev
npm run build:pwa
npm run build:wechat
npm run check:wechat
npm run test:parity
```

PWA 构建输出位于 `apps/pwa/dist/`。现有 CloudBase 线上版本没有在本轮被重新部署。

## 打开微信小程序

1. 运行 `npm run build:wechat`，生成 Git 忽略的 `apps/wechat-mini/miniprogram/shared-generated/`；
2. 在微信开发者工具导入 `apps/wechat-mini/`；
3. 默认提交配置使用 `touristappid` 并仅在本地开发时关闭合法域名校验；
4. 真机验收时，把 `project.private.config.json.example` 复制为 Git 忽略的 `project.private.config.json` 并填入已注册 AppID；
5. 运行 `npm run build:wechat` 后，七个 `piano-demo-v2` WAV 已直接包含在主包，不需要音频 download 域名；
6. 按 `docs/verification/wechat-mini-program.md` 执行真机听感清单。

真实 AppID、AppSecret、上传私钥、CloudBase 凭证与用户音频缓存不得提交。

## 微信正式版与 We分析

- 正式版通过 `wx.getAccountInfoSync().miniProgram.envVersion === "release"`
  隐藏“微信本地存储”技术卡片；音频卡片始终保留
  `piano-demo-v2`、缓存根音数、缓存字节数和诊断播放。
- 开发版和体验版保留本地存储容量与训练记录说明，便于本地诊断。
- We分析默认只在正式版（`envVersion === "release"`）调用 `wx.reportEvent`；
  未知环境、缺失 API、非法 payload 和上报异常全部静默降级。
- 开发版/体验版验收使用**默认关闭**的本地门：在开发者工具 Storage 写入
  精确布尔 `goldear_analytics_acceptance_v1 = true`（字符串 `"true"` 无效，
  仅 develop/trial 生效）并重启，才向 We分析“测试事件”收集上报；验收后删除
  该键。正式版不读取此开关，上报行为不受影响。
- 上报字段只允许固定枚举、`0 | 1` 和有界非负整数；不得加入用户标识、
  原始答案、MIDI/音高、session ID、fingerprint、存储内容、异常文本或 URL。

下列九类事件与十三个属性已于 `2026-12-17` 在 We分析后台创建并绑定；
develop 模拟器对九类事件的“测试事件”收集均显示“上报正常”。事件合同：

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

`runtime_failure.stage` 的封闭值为 `session_create`、`session_finish`、
`audio_prepare`、`audio_play`、`attempt_save`、`statistics_load`、
`statistics_reset`、`update_apply`；`error_code` 必须是对应的
`<stage>_failed`。后台 Schema 与 develop 测试事件验收已完成（证据见
`docs/verification/wechat-mini-program.md` 的 2026-12-17 小节）；体验版真机
验收与发布后首个正式版 DAU、留存、训练漏斗观察仍为外部 Gate。

### 如何触发 release 编译与正式上报

1. 用微信开发者工具打开 `apps/wechat-mini/`，确认 AppID 为已开通 We分析的
   小程序（真实 AppID 只放在 Git 忽略的 `project.private.config.json`），
   先跑通 `npm run check:wechat` 与主包体积审计；
2. 点击开发者工具右上角 **上传**，填写版本号与备注：上传产物是开发版本，
   运行时 `envVersion=develop`，默认不产生正式上报；
3. 登录微信公众平台 `mp.weixin.qq.com` → **管理 → 版本管理**，在“开发版本”
   中找到刚上传的版本，可先设为体验版做真机验收（trial 需打开上面的本地
   验收门才能在“测试事件”中看数据）；
4. 体验验收通过后在同一开发版本上 **提交审核**，按后台要求补全类目与隐私
   指引；审核通过后回到 **版本管理** 手动 **发布**；
5. 发布后正式版本 `envVersion=release`，无需任何开关即通过
   `wx.reportEvent` 上报九类事件，在 We分析后台观察正式 DAU、留存与训练漏斗。

本仓库工作流不自动上传、提交审核或发布；这些步骤需要账号权限与人工确认。

## 验收口径

- PWA 保留原有功能、中文文案、IndexedDB 数据契约、Service Worker 和浏览器 E2E；
- 微信生产音频使用 `wx.createInnerAudioContext({ useWebAudioImplement: true })`、包内 hash 校验 WAV、generation storage、App hide/show 和 UpdateManager；
- 自动化比较源码 core 与微信生成 core 的 fingerprint、题目、AudioPlan、reducer、统计和 repository 行为；
- 微信开发者工具及 iPhone 微信听感/后台验收属于外部人工 Gate，未执行时只能标记 `PENDING`；音频包内可用不再依赖域名或首次联网。
