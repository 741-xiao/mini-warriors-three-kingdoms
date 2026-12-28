# 三国小军团

一款离线运行的三国策略小游戏，支持 Windows、Android 和浏览器运行。

- 作者：smooth
- GitHub：<https://github.com/741-xiao>
- 当前版本：v1.3.0
- 更新源：<https://raw.githubusercontent.com/741-xiao/mini-warriors-three-kingdoms/main/release/updates/>

## 安装包

打开 [v1.3.0 Release 下载页](https://github.com/741-xiao/mini-warriors-three-kingdoms/releases/tag/v1.3.0)，在 Assets 区域可以直接下载。

- [Windows 安装包](https://github.com/741-xiao/mini-warriors-three-kingdoms/releases/download/v1.3.0/Sanguo-Xiaojuntuan-v1.3.0.exe)
- [Android 安装包](https://github.com/741-xiao/mini-warriors-three-kingdoms/releases/download/v1.3.0/Sanguo-Xiaojuntuan-v1.3.0.apk)

仓库中的 `release/` 目录也保留了对应安装包。

## 更新

桌面端和 Android 客户端会从 GitHub 更新目录读取签名清单并检查更新。资源更新会自动下载，客户端版本更新会提示安装对应安装包。

## 开发

```bash
npm install
npm run dev
npm run build
```

构建前端资源时会同步生成 `dist/assets/_host.json`。发布更新需要保留 `tools/updates.pub` 和本机签名私钥，再运行 `npm run update:pack`。
