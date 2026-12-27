# 小小军团 · 三国志 — 架构设计文档 (v1.1.0)

本文档记录 **v1.1.0** 建立的现代化游戏架构边界、核心模块职责、扩展指南以及面向国际顶尖水准的演进路线图。

---

## 1. 分层架构总览

```text
src/
├── config/                  # 统一配置中心（版本、特性开关、平衡常量、装备/羁绊/掉落/养成）
│   ├── appConfig.ts         # APP_VERSION, SAVE_KEYS, FEATURE_FLAGS, 全局数值常量
│   ├── equipment.ts         # 装备品质、套装加成、打造/升星/分解配置
│   ├── bonds.ts             # 武将羁绊配置
│   ├── lootTable.ts         # 掉落表与护符词条配置
│   └── upgradeCost.ts       # 升星/技能/扩编/保底配置
├── core/                    # 基础设施层（零业务逻辑、可复用于任何子系统）
│   ├── eventBus.ts          # 强类型同步事件总线 TypedEventBus<Events>
│   └── SaveManager.ts       # 版本化迁移链、FNV-1a 校验、损坏备份与多端存储适配
├── state/                   # 全局状态层
│   ├── gameState.ts         # PlayerState 初始化、时钟刷新、战力/属性公式、状态规范化
│   └── GameStore.tsx        # React Context Store (GameProvider / useGameStore) + appEventBus
├── systems/                 # 纯函数领域系统层（无 React 依赖、支持确定性单测）
│   ├── battleSettlement.ts  # 战斗结算、经验升级、城池攻占、掉落合并、战报生成
│   ├── heroActions.ts       # 武将升级、技能、升星、橙将觉醒、装备/兵种/护符操作
│   ├── campaignActions.ts   # 战役扫荡与星级宝箱领取
│   ├── formationActions.ts  # 阵型编排与一键布阵
│   └── worldActions.ts      # 世界地图拜访赠礼与好感招募
├── engine/                  # 战斗引擎与渲染管线（支持 Headless 无头确定性模拟）
│   ├── battle/
│   │   ├── rng.ts           # Mulberry32 确定性伪随机数（simRng 与 visualRng 分离）
│   │   ├── events.ts        # BattleEventMap / BattleEventBus
│   │   ├── clock.ts         # 固定步长累积器 FixedTimestepClock (60Hz) 与帧率无关阻尼
│   │   └── registries.ts    # 可插拔注册表：TroopPassive / SkillHandler / StratagemHandler
│   ├── render/
│   │   ├── cameraController.ts  # BattleCamera（缩放/边界夹紧/坐标转换/震屏/顿帧）
│   │   ├── IBattleRenderer.ts   # 渲染后端抽象接口（为 WebGL / PixiJS 替换铺路）
│   │   └── canvas2dRenderer.ts  # Canvas2D 渲染实现（零 GC 复用 scratch 对象）
│   ├── battleEngine.ts      # BattleEngine 门面（协调模拟、事件、相机与渲染器）
│   ├── dragonBonesRuntime.ts# DragonBones 骨骼编译与零分配采样运行时
│   ├── spriteRenderer.ts    # 英雄/小兵绘制与热更新自动失效的 LOD 缓存
│   ├── battleTerrain.ts     # 战场离线地形渲染
│   └── spatialHashGrid.ts   # 零 GC 空间哈希网格
├── audio/                   # 音频层
│   ├── soundEngine.ts       # 多总线 Web Audio 合成器（master/sfx/ui/bgm、复音上限、立体声像）
│   └── battleAudioBridge.ts # 订阅 BattleEventBus 的音频桥接器（彻底解耦引擎与音效）
├── data/                    # 静态内容表（武将、兵种、战役、建筑、计谋、世界地图）
└── components/              # 薄视图层（React UI 与手势交互，不再承载核心数值公式）
```

---

## 2. v1.1.0 核心架构升级亮点

1. **确定性 & 无头战斗模拟 (`Headless + Deterministic`)**
   - `BattleEngine` 支持 `new BattleEngine({ headless: true, seed: 12345 })`，不依赖 DOM/Canvas/Audio 即可在 Node / Vitest / Web Worker 中运行完整战局。
   - 模拟随机流 `simRng` 与视觉随机流 `visualRng` 隔离，保证相同种子 + 相同操作产生完全一致的战斗结果，为回放、服务端校验和自动数值平衡奠定基础。
2. **固定步长物理与帧率无关运动 (`60Hz Fixed Timestep`)**
   - 通过 `FixedTimestepClock` 解耦渲染帧率与逻辑帧率；击退与控制态阻尼全部使用 `dampVelocity()` 指数衰减，消除不同刷新率设备上的手感与胜负差异。
3. **事件驱动与音频/表现彻底解耦**
   - 战斗模拟只向 `BattleEventBus` 发布领域事件（攻击、伤害、击杀、技能、计谋、溃败、胜负）；音效由 `battleAudioBridge` 订阅并根据世界 X 坐标自动计算立体声像。
   - 应用层通过 `appEventBus` 发布存档迁移、存档校验异常、战斗结算、武将养成、战役扫荡等事件，便于后续无侵入接入成就、任务、埋点与新手引导。
4. **可替换渲染后端 (`IBattleRenderer`) 与零 GC 热路径优化**
   - `BattleEngine` 不再直接绘制 Canvas2D，而是向 `IBattleRenderer` 传递只读 `BattleRenderState`。
   - `dragonBonesRuntime.ts` 预编译骨骼时间轴索引并复用采样输出对象；`Canvas2DBattleRenderer` 复用单元动画参数与状态标志对象，大幅降低百人同屏团战的 GC 抖动。
5. **版本化存档迁移链与安全防护**
   - `SaveManager` 支持按版本号顺序执行的 `MigrationRegistry`（`v1 -> v2 -> v3...`），并在 JSON 解析失败或 FNV-1a 签名校验不通过时自动将原始数据备份至 `mini_warriors_3k_save_backup`，避免玩家存档静默丢失。
6. **纯函数领域系统 + 自动化单元测试 (`Vitest`)**
   - 战斗结算、武将养成、战役扫荡、阵型编排、大地图赠礼均抽离至 `src/systems/`，与 React UI 彻底解耦，并由 `npm test` (Vitest) + `npm run test:mobile` (Playwright) 双层守护。

---

## 3. 扩展开发指南

- **新增兵种被动 / 英雄技能 / 计谋**：在 `src/engine/battle/registries.ts` 注册处理器，避免继续在 `battleEngine.ts` 中堆叠 `if/else` 分支。
- **新增存档字段或升级存档版本**：递增 `CURRENT_SAVE_SCHEMA_VERSION`，通过 `gameSaveManager.registerMigration(oldVer, fn)` 注册迁移函数，并在 `normalizePlayerState()` 补齐默认值。
- **新增业务操作（如联盟、竞技场、任务）**：先在 `src/systems/` 编写纯函数与对应单元测试，再在组件中通过 `useGameStore()` 调用并发布 `appEventBus` 事件。
- **接入新渲染后端（如 PixiJS / WebGL）**：实现 `src/engine/render/IBattleRenderer.ts`，在构造 `BattleEngine` 时注入 `{ renderer: new PixiBattleRenderer() }`，无需修改模拟逻辑。

---

## 4. 迈向国际顶尖水准的后续版本路线图

| 版本 | 主题 | 核心目标 |
| :--- | :--- | :--- |
| **v1.1** (当前) | 架构基建 | 确定性无头引擎、固定步长、事件总线、渲染抽象、纯函数系统、存档迁移链、Vitest 单测 |
| **v1.2** | 战斗表现与打击感 | 接入 PixiJS/WebGL 批处理渲染器、多主题地形（雪原/大漠/夜袭/攻城）、对象池 VFX、镜头追踪与慢动作特写 |
| **v1.3** | 战斗深度与数据驱动 | 将全部 16+ 兵种被动、英雄技能、Buff/Debuff 状态机完全迁入注册表与 JSON 配置，支持技能连携与克制反馈 |
| **v1.4** | AI 与策略体验 | 阵型克制预演、战前敌情侦察、多策略小队 AI（包抄/死守/集火/护卫）、确定性战报回放系统 |
| **v1.5** | 元游戏与在线化 | 任务/成就事件驱动系统、云端存档与异步 PVP 竞技场（基于 `server/worker.ts`）、Web Worker 后台模拟与自动压测 |
