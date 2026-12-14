# GoldEar 微信小程序

此目录是原生 WXML/WXSS/TypeScript 微信小程序。共享业务逻辑只来自 `packages/core` 的可重复生成物，七个 `piano-demo-v2` 音频文件由 canonical assets 生成到主包并在读取时校验，不依赖远程下载。

从仓库根运行 `npm run build:wechat` 后，用微信开发者工具导入本目录。默认 `touristappid` 仅用于本地开发；真实 AppID 使用 Git 忽略的 `project.private.config.json`。
