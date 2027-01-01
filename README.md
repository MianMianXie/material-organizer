# 素材整理

适用于 Windows 64 位的本地照片、视频筛选与片段整理工具。

## 下载使用

在 [Releases 下载页](https://github.com/MianMianXie/material-organizer/releases) 下载 Windows 分享版 ZIP，完整解压后运行 `MaterialOrganizer.exe`。请保留解压目录中的全部文件，无需安装 Node.js。

## 功能

- 按文件夹浏览和搜索照片、视频，支持批量选择。
- 快速筛选：Q / 左键保留，W / 右键待删，空格播放 / 暂停，滚轮切换。
- 待删素材独立暂存，支持恢复、软件内移除和撤销。
- 快速筛选记住静音和音量设置。
- 视频播放与裁切共用时间轴，可拖动播放头定位、拖动空白区域选段。
- 裁切片段按自身时长显示，自动播放并在片段终点停止。
- 在素材库创建虚拟片段，确认导出时才生成新文件。

排除、待删和软件内移除均保留磁盘原文件；导出生成独立副本。整理记录保存在当前电脑的用户数据目录。

## 开发

需要 Node.js 和 npm。

```powershell
npm ci
npm start
npm test
```

源码位于 `src/`，Electron 主进程及集成检查位于 `electron/`，基础测试位于 `tests/`。

## 打包

```powershell
npm run package
```

当前打包脚本需要事先在 `downloads/LosslessCut/resources/` 准备 `ffmpeg.exe`、`ffprobe.exe` 及其配套 DLL。下载的第三方二进制不纳入源码仓库；请使用与目标 Windows 架构匹配的版本。

默认生成 `软件/MaterialOrganizer-win32-x64/`。打包前关闭该目录中正在运行的程序，或用 `MATERIAL_RELEASE_DIR` 环境变量指定其他输出目录。

## 当前状态

当前版本为 0.9.0，本机开发构建。格式支持及大型视频的播放性能取决于系统解码能力和素材本身。
