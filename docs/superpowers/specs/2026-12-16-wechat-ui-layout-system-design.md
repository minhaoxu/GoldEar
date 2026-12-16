# GoldEar WeChat UI Layout System Design

**状态：** 用户要求系统审计并修复微信小程序 UI；按既有默认策略记录决策后持续实施，完成后统一 review。

**日期：** 2026-12-16

**实施 worktree：** `/Users/simon/playground/GoldEar/.trae/worktrees/wechat-mini-parity`

## 1. 目标

在不改变训练行为、文案语义和暖色视觉语言的前提下，系统修复六个原生微信页面的布局问题，尤其是：

- 按钮文字水平/垂直对齐；
- busy、retry、next 等动态文案切换时的宽度稳定性；
- checkbox、radio、picker 和文字的基线对齐；
- 卡片、字段、操作区、统计 header 和训练 header 的整体布局；
- 320–430 CSS px 手机宽度和安全区下的响应式表现；
- 页面间相同控件使用同一布局合同，而不是逐页偶然修补。

PWA 保持现状；本轮只修改原生微信 WXML/WXSS、布局合同测试和验收证据。

## 2. 已确认根因

1. 微信原生 `button` 自带左右 auto margin。当前全局样式未清除 margin，也未统一 `box-sizing`、padding 和 flex 居中；在 flex/grid 中会造成按钮宽度、文字位置和等分布局漂移。
2. `.choice` 只有 padding 和最小高度，没有 `display:flex` / `align-items:center`，checkbox/radio 与中英文混排依赖默认 baseline。
3. `.choice-grid` 使用 `repeat(2, 1fr)`，但子项没有 `min-width:0`；较长动态文本和 picker 值可以撑宽列。
4. `.actions button` 和 `.pill-row button` 只有 `flex:1`，原生 auto margin 与最小内容宽度会破坏稳定等分。
5. 首页 module card 是原生 button，当前 `display:grid` 仍保留原生 margin/盒模型，卡片无法保证完整占据 grid track。
6. training header、statistics header 和 update prompt 都用单行 flex；窄屏时一侧动态文本会挤压另一侧按钮。
7. Mini Program 没有 PWA 的 `* { box-sizing:border-box }`、`max-width:560px`、`min-width:0` 和窄屏规则，导致同一视觉意图在微信端缺少结构约束。

## 3. 方案比较

| 方案 | 优点 | 缺点 | 结论 |
| --- | --- | --- | --- |
| 每页局部补丁 | 变更少、短期快 | 同类控件继续漂移，动态状态容易再次破坏 | 不采用 |
| 共享布局合同 + 页面修饰 | 一次修复按钮/网格/字段根因，页面可保留少量特例 | 需要 WXML class 和合同测试同步 | 采用 |
| 全部替换为自定义组件 | 最强一致性 | 重构范围大，容易影响事件、picker 和表单语义 | 本轮不采用 |

## 4. 决策记录

| ID | 决策 | 理由 |
| --- | --- | --- |
| U001 | 保留现有 PWA 暖色令牌与微信页面信息结构 | 本轮是布局修复，不是视觉改版 |
| U002 | 全局重置原生 button 的 margin、盒模型、最小宽度、padding 和文字居中 | 从根源关闭 flex/grid 中的原生默认样式干扰 |
| U003 | 所有可点击 button、choice、picker 最小高度为 `88rpx` | 保持 44 CSS px 触控目标 |
| U004 | page shell 使用 `width:100%`、`max-width:560px`、`margin:0 auto` 和安全区 padding | 对齐 PWA 内容宽度并支持宽屏模拟器 |
| U005 | 双列 grid 一律使用 `repeat(2, minmax(0, 1fr))`，`.choice` / `.range-field` 等已知子项显式 `min-width:0` | 防止动态文本和 picker 撑宽列；WXSS 不支持通配子选择器 |
| U006 | action/pill 使用稳定等分宽度；文字允许换行但不得改变 sibling 宽度 | busy/retry 文案切换不引发布局跳动 |
| U007 | choice 使用 flex 对齐 input 与 label，并给选中项明确背景/边框 | 解决基线错位并保持 PWA 状态可见性 |
| U008 | training answer grid 为三列 `minmax(0,1fr)`；反馈按钮保持整行 | 1–7 级和 13 个音程在手机宽度下更紧凑且等宽 |
| U009 | training/statistics header 改为 `minmax(0,1fr) auto` grid，窄屏时仅 statistics/update prompt 堆叠 | 长状态文本可换行，操作按钮不被挤压 |
| U010 | 页面特例只放在相应 page WXSS，共享控件规则只放 `app.wxss` | 避免全局选择器意外改变业务结构 |
| U011 | 根级配置视为用户状态；若开发者工具把真实 AppID 写入受跟踪的微信公开配置，则迁入已忽略的微信 private config，并只恢复公开 `appid` | 保持本地可运行状态，同时防止真实 AppID 进入 UI commit |
| U012 | 验收必须包含静态合同测试、全仓 Gate 和模拟器多页面/多宽度截图 | 源码规则与实际渲染缺一不可 |

## 5. 共享布局合同

### 5.1 页面与排版

- `.page-shell`：`box-sizing:border-box`、`width:100%`、`max-width:560px`、`margin:0 auto`。
- 标准 padding：顶部 `40rpx`、左右 `32rpx`、底部 `48rpx + safe-area`；≤350 CSS px 时左右降为 `24rpx`。
- `.title` 使用 `line-height:1.2`，允许两行；`.muted`、`.error`、`.status` 允许中文和版本字符串安全换行。
- `.card`、`.field`、`.list` 保持一致垂直 rhythm，不用负 margin 对齐。

### 5.2 Buttons

所有 button：

- `box-sizing:border-box`、`margin:0`、`min-width:0`、`min-height:88rpx`；
- `display:flex`、`align-items:center`、`justify-content:center`；
- `padding:0 28rpx`、`line-height:1.35`、`text-align:center`；
- `overflow-wrap:anywhere`，disabled/active/focus 状态继续可见；
- `.actions button`、`.pill-row button` 使用 `flex:1 1 0`；
- `.full-width` 明确 `display:flex; width:100%`；
- `.module-card` 覆盖为 grid、左对齐、整行宽度；特殊 header 小按钮覆盖为内容宽度。

### 5.3 Form controls

- `.choice-grid` 使用 `repeat(2, minmax(0,1fr))`，不得使用微信 WXSS 不支持的 `.choice-grid > *` 通配选择器。
- `.choice` 使用 flex 居中、`gap:12rpx`、`min-width:0`、`min-height:88rpx`。
- checkbox/radio 外层不得依赖 inline baseline。
- `.picker` 使用 flex 垂直居中、`width:100%`、`min-height:88rpx` 和统一 padding。
- range 两列的直接子项使用 `.range-field`，保证 `min-width:0`。

## 6. 页面规则

### 首页

- module card 必须完整占据可用宽度，四段文字左对齐。
- 卡片内部动态描述可换行，箭头 action 不受 button 默认行高影响。

### 两个配置页

- 候选项、提示、形式、题数均使用统一 choice grid。
- 最低/最高音 picker 等宽，长升降号标签不得改变列宽。
- 返回/开始按钮始终等宽；“正在准备…”不得导致按钮或整行跳动。

### 训练页

- 保存计数可换行；“退出训练”保持内容宽度且不收缩。
- answer grid 三列等宽；动态答案文本居中。
- replay/persistence action 等宽；反馈按钮整行，说明文本独立成行。
- listening、status 和 result 切换不改变 page shell 宽度。

### 统计页

- selector 两个按钮等宽。
- 标题/保存数占剩余空间，reset button 不收缩；窄屏 header 堆叠且 reset 变整行。
- score/date 可换行，不允许把 bar 或 card 撑出视口。

### 设置与更新提示

- 卡片正文为 block flow；长 asset version/storage 文本可换行。
- update prompt 宽屏为两列，窄屏堆叠且按钮整行。

## 7. 测试与验收

### 自动化合同

新增布局合同测试，至少断言：

- 全局 button 含 `margin:0`、`box-sizing:border-box`、flex 居中和 `min-height:88rpx`；
- choice/picker 均达到 `88rpx` 并使用 flex 对齐；
- grid 使用 `minmax(0,1fr)`，action 使用稳定 flex basis；
- module card、training/statistics header、answer grid 和 update prompt 具有预期页面特例；
- 所有动态按钮文案仍存在，事件绑定与业务测试不回归；
- `project.config.json`、根级 project config 和 private config 不进入 UI commit。

### 模拟器矩阵

使用微信开发者工具截图并检查：

1. 首页；
2. 调内音级配置顶部、中部、底部；
3. 音程配置顶部和底部；
4. 训练 playing、awaiting-answer、feedback、completed；
5. 统计 empty、points、loading/error；
6. 设置普通与 busy/update 状态；
7. 代表性 320、375、430 CSS px 手机宽度。

每张图检查：左右边界、文字基线、按钮中心、等宽列、动态文案换行、卡片宽度、底部安全区和横向溢出。

### 完整 Gate

- `npm run check:wechat`；
- `npm run test:parity`；
- `npm run check`；
- `git diff --check`；
- 微信主包仍小于 `1,250,000` bytes；
- 独立 review 无 Critical/Important。

## 8. 非目标

- 不改变 PWA 样式；
- 不改变题目生成、音频、持久化、统计和更新行为；
- 不新增 UI 框架或运行时依赖；
- 不上传、发布或部署小程序；
- 不提交真实 AppID、根级开发者工具配置或 `project.private.config.json`。

## 9. 回滚

所有变更继续位于 `worktree-wechat-mini-parity`。布局修复按测试/共享样式/页面特例分提交；若模拟器发现回归，可按提交回滚，不修改用户的开发者工具本地配置。
