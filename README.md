# GoldEar / 金耳朵

GoldEar 同时维护 React PWA 与原生微信小程序。两端共享同一套 TypeScript 音乐领域、题目生成、训练状态、fingerprint 和统计逻辑；平台 UI、音频、存储、生命周期与更新分别适配。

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

## 验收口径

- PWA 保留原有功能、中文文案、IndexedDB 数据契约、Service Worker 和浏览器 E2E；
- 微信端使用 `wx.createWebAudioContext`、包内 hash 校验 WAV、generation storage、App hide/show 和 UpdateManager；
- 自动化比较源码 core 与微信生成 core 的 fingerprint、题目、AudioPlan、reducer、统计和 repository 行为；
- 微信开发者工具及 iPhone 微信听感/后台验收属于外部人工 Gate，未执行时只能标记 `PENDING`；音频包内可用不再依赖域名或首次联网。
