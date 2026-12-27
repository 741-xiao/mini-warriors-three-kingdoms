# 3D 武将高精度模型目录 (`public/assets/models/`)

将由 **Tripo3D / Meshy / Hyper3D Rodin / Blender** 生成的 `.glb` 高精度 3D 模型按武将 ID 命名放入本目录即可自动生效（武将详情页 360° 展台 + 3D 战场同步加载）：

- 吕布：`lvbu.glb`
- 关羽：`guanyu.glb`
- 赵云：`zhaoyun.glb`
- 曹操：`caocao.glb`
- 刘备：`liubei.glb`
- 诸葛亮：`zhugeliang.glb`

## 推荐导出规范
- **格式**：`.glb`（二进制 GLTF 2.0，内嵌 PBR 贴图）
- **朝向**：人物正面朝 `+Z`（引擎会自动居中、脚底对齐 `y = 0` 并按比例缩放）
- **骨骼动画（可选）**：如带有 `idle` / `walk` / `run` / `attack` 等动画轨道，`AnimationMixer` 会自动识别并在展台与战场中播放。
- **零重启预览**：也可以直接在游戏「武将」页面把本地 `.glb` 文件**拖拽到立绘区域**或点击右下角**「导入 3D (.glb)」**实时预览并直接带入战场！
