# Genesis · 河谷纪元

## 论文复现

本分支配套《递归自我改进中的策略改写与学习规则复用》。请先阅读[数据、命令与预期结果](evidence/README.md)。以下命令在仓库根目录执行，使用 Node.js 24.14.0，无需安装游戏客户端。

```sh
npm run paper
npm ci --ignore-scripts
npm run paper:all
```

第一条命令只复算记录。后两条命令安装依赖，并用原始程序和存档提案离线重放 36 局对照与独立的规则修订案例。

## 游戏简介

一款像素风文明模拟游戏，当前为 **2.1 试玩版**。你可以让雁群送粮、为麦田降雨，或把一份改过的手稿送过河。村民自己决定去哪里、相信谁、要不要学。你能回到当时，看同一群人在另一种选择下会怎样生活。

![河谷纪元实机画面](docs/valley.png)

## 在 Windows 上运行

安装 [Node.js](https://nodejs.org/)（已测试 24.14.0）和 [Godot](https://godotengine.org/download/windows/) 标准版（已测试 4.6.2）。让命令行能运行 `godot`，或把环境变量 `GENESIS_GODOT_EXE` 设为 Godot 可执行文件的完整路径。

在命令提示符中运行

```bat
git clone https://github.com/EugneLNC/Genesis.git
cd Genesis
npm ci --ignore-scripts
npm start
```

第一次启动会离线推演九个世界。在测试机上约需 4 分钟，请预留 384 MiB 空间。以后可双击 `Start-Genesis-Godot.cmd`。游戏进度保存在本机的 `data/` 下。

## 第一局可以这样玩

从标题画面进入 **河谷故事**，选一篇，再点 **从这里开始**。每次开篇都会单独存档。

- **三份口粮**　先旁观一天，再试着让雁群送粮。谁在天黑前吃上了饭？
- **雨落谁家**　把雨落在田里或人身边，看看第二天还有谁挨饿。
- **一封信，两座村**　把手稿送到芦苇村，点「新稿后来」和「跟到第三天」，回看阿棠如何收割。留意新稿改变了哪一步，收成有没有增加。

想自由推演就选 **开辟世界**。游戏内按 `F1` 看操作说明，`F8` 记试玩笔记，`F11` 切换全屏。

## 可选的 AI 共研

三个故事和本地学习都不需要 API Key。要让居民邀请 DeepSeek 共研，可将 `.env.example` 复制为 `.env`，在本机填写 `DEEPSEEK_API_KEY` 和可用的模型名 `DEEPSEEK_MODEL`。重启游戏，在「世界规则与 AI 预算」设置额度，开局选择「本地 ＋ AI 共研」。

在线功能会向模型服务发送相关的游戏经历、策略或你的指令，按用量计费。请勿提交密钥、存档或含个人信息的试玩笔记。

## 开发

- [模拟核心](core/) 负责居民决策、学习和历史记录。[Godot 客户端](client/) 负责地图和交互，两者由 [start.mjs](start.mjs) 一起启动。
- [故事素材](stories/) 保存世界种子、事件和行为脚本。`npm run stories` 在本机重建或检查故事库。
- `npm test` 运行离线测试。`npm run check:public` 检查 Git 暂存区中常见的敏感信息。

## 许可

项目采用 [MIT 许可证](LICENSE)。允许修改和商用，分发时请保留版权和许可声明。界面点击音效 [Kenney UI Audio](https://kenney.nl/assets/ui-audio) 遵循 [CC0](art/License.txt)。
