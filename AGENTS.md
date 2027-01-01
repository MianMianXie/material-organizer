# 素材整理 · 开发交接

2027-01-01 交接时的代码基线为 `main` 上的 `54fd18e`，版本 0.9.0。后续接手时先检查最新提交和工作区改动，再读 README.md 与 DESIGN.md。默认用中文交流。

## 当前优先事项

用户希望在两台 Windows 电脑之间接力开发。先跑通当前版本，确认本次任务后再修改。首页视觉方向尚未定稿。仓库里是深色、橙色按钮、空库山景的试作，用户明确不满意。用户后来说明“恢复深色绿调”是误选，尚未重新确认。继续做 UI 时先确认方向，建议先展示一版小范围预览。不要把任何一版当成已验收设计。

## 换机与构建

1. 首次可用 `git clone https://github.com/MianMianXie/material-organizer.git`，进入仓库目录。已有工作区先看 `git status -sb`，再执行 `git fetch origin` 并比较本地与远端。工作区干净且可快进时用 `git pull --ff-only origin main`。
2. 本机用过 Windows x64、Node.js 22.18.0、npm 11.7.0。运行 `npm ci`、`npm test`、`npm start`。项目使用 Electron 和原生 JS/CSS，开发时直接启动。
3. 视频探测、转码及打包需要 `downloads/LosslessCut/resources/` 下的 ffmpeg.exe、ffprobe.exe 和同一套配套 DLL。它们不在 Git 里，npm ci 也不会补齐。可从原电脑复制该目录中的这组工具。检查两个程序能运行 -version 后再用 `npm run package`。输出见 README.md。
4. 换机前核对 diff，只提交程序相关变动。仓库公开，勿上传私人素材、项目渲染目录、用户记录、凭据或依赖包。推送后比对远端 main 提交号，告知用户同步结果和未验证事项。
5. 特别注意原电脑的工作区。基线 54fd18e 通过 GitHub 连接器上传，原电脑本地 HEAD 当时仍是 951f7cc，已有修改及未跟踪文件。返回时先备份，再对照 54fd18e 核实哪些已上传。若有冲突，优先在新目录克隆并合并本地独有改动。不要强推、硬重置或直接清理未跟踪文件。

## 功能与边界

- 首页和照片墙见 src/home.js、src/home.css。筛选与截取可用，调色、剪辑仅有占位界面。照片墙从已导入的图片中选图，鼠标移开即开始换图。此前加入的相似度筛选已按要求撤回。
- 素材库见 electron/main.cjs、electron/catalog.cjs、src/app.js。启动时递归更新已导入目录中的新图片、视频及子目录。不要扩展到未导入的父目录或同级目录。单独导入文件只追踪该文件。已移除的文件夹应跳过，用户明确重新导入时可以恢复。
- 曾出现清空素材库后首页只剩定位项目画面。原因是已移除目录仍被扫描，后来生成的动画帧 JPG 被当作独立图片导入。恢复扫描已修复。验证时用临时目录和测试素材，不要把开发目录导入真实素材库。
- 筛选、待删、移除和撤销只改软件记录，保留磁盘原件。虚拟片段在导出前不生成视频文件。session.json、records-v1.json 和缩略图缓存在各电脑的 Electron 用户数据目录，各机独立。
- 快速筛选、抽屉、时间轴分别见 src/quick-review.js、src/drawer.js、src/timeline.js 和 src/review-player.js。保留绿色向右、待删红色向左，保留撤销和防误触。播放器控件不触发筛选。具体交互见 DESIGN.md。

## 验证情况

交接时 28 项单元测试通过，Windows x64 副本打包成功。桌面自动预览未成功启动，未完成新版首页的目视验收。另一台机器建议检查空库、少量和大量照片、快速划过换图、移除后重启、重新导入、快速筛选与视频裁切。已有 Electron 首页检查可在 Windows 运行 `.\node_modules\.bin\electron.cmd . --smoke-test --home-only`。
