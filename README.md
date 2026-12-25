# dsh-plugin-customize

DeepSeek Harness 的自定义整合包：把原来的「Git 工作区工具箱」与「会话项目路径」合并为一个插件包，同时保留两个子插件各自独立的开关。两个子插件也能各自作为独立 bundle 单独安装。

## 包含的组件

| 组件 | 子包名 | 插件行 id | 界面标题 | 默认状态 |
| --- | --- | --- | --- | --- |
| Git 工作区工具箱 | `dsh-plugin-customize-git` | `dsh-plugin-customize-git` | Git 工作区工具箱 / Git workspace toolbox | 开启 |
| 会话项目路径 | `dsh-plugin-customize-session-path` | `dsh-plugin-customize-session-path` | 会话项目路径 / Session project path | 开启 |

## 选择开启哪个子插件

1. 打开 **插件 → 已安装**。
2. 找到 **dsh-plugin-customize**，点击进入详情。
3. 在 **「包含的组件」**（英文界面为 Components）列表里，每个子插件右侧各有一个开关，可分别开启或关闭：
   - 只开「Git 工作区工具箱」：关闭「会话项目路径」。
   - 只开「会话项目路径」：关闭「Git 工作区工具箱」。
   - 两个都要或两个都不要均可。
4. 卡片上的总开关控制整个整合包；关闭后两个子插件都不运行，重新打开时按各组件自己的开关恢复。

开关由插件管理器保存到 profile 的 `cordis.patch.yml`，无需手改配置。关闭某个子插件后，它注册的界面与 Host 路由会随该组件停用而消失，另一个子插件不受影响。

> 请勿同时启用旧的独立插件 `@local/git-workspace-toolbox` 或 `@local/session-path-sidebar`，否则同一功能会出现两份控件。

> 安装或移动本目录：`node_modules/` 是 `pnpm install` 生成的子包链接，必须保留。若把本目录拷贝到其他位置后 `node_modules/` 丢失，请先在本目录执行 `pnpm install`，再到 **插件 → 添加插件** 选择本目录安装。子插件行使用裸包名，DSH 会通过本包 `dependencies` 中声明的 `link:` 子包完成解析。

## 单独安装某个子插件（可选）

整合包根目录通过本地目录方式安装（见上方说明）；从 GitHub 安装时，请直接安装下面两个可独立安装的子包。两个子插件各自也是独立的 bundle，可只安装其中一个：

```sh
# Git 工作区工具箱
dsh plugin --profile web add github:ityinp/dsh-plugin-customize#path:/git

# 会话项目路径
dsh plugin --profile web add github:ityinp/dsh-plugin-customize#path:/session-path
```

把 `web` 换成实际使用的 profile 名称（桌面版通常是 `desktop`）。本地开发时，也可以把 `git/` 或 `session-path/` 子目录直接作为插件目录安装；子包自身没有依赖，不需要根目录的 `node_modules/`。

> **不要同时安装整合包和任一个独立子插件**：它们注册相同的插件行 id（`dsh-plugin-customize-git` / `dsh-plugin-customize-session-path`），同时启用会让同一功能出现两份控件。想同时使用两个功能时，安装整合包即可。

## 功能

### Git 工作区工具箱（`git/`）

- 在**新建会话页**工作区/模式选择行右侧（`conversation.hero.options`）显示分支切换器与「提交代码并推送」按钮。
- 在**有内容的会话**输入栏左侧、权限/模式控件之后（`conversation.input.left`）显示同样的控件。
- **切换分支**：点击分支名打开菜单，列出本地分支（当前分支带勾选并排在最前）；分支超过 6 个时提供筛选框，回车切换到筛选结果第一项。底部显示更改数、领先/落后远程状态。选择另一分支执行 `git switch --no-guess <分支>`；未提交更改与目标分支冲突时由 Git 拒绝并显示原因。
- **提交代码并推送**：只向当前会话的 AI 发送提示词「提交代码并推送」，由 AI 自行检查并执行实际的提交与推送。插件不会直接执行 `git add` / `git commit` / `git push`，也不会覆盖输入框中未发送的草稿；AI 正在运行时该提示词进入队列。
- 非 Git 工作区不显示任何控件。

### 会话项目路径（`session-path/`）

- 在左侧会话列表中，每个会话标题下方以小字显示其工作目录（项目路径）。
- 静止、悬停、键盘聚焦或菜单展开时路径均保持可见；悬停时右侧时间/置顶等操作条按宿主原有方式显示。
- 空白「新会话」行和没有目录的会话保持原单行样式。

## 边界与安全

- Git 只列出并切换**本地分支**；不创建分支，不自动拉取、合并、变基或强推。
- `git-core.js` 使用参数数组调用 `git`（不经 shell），仅提供状态、分支列表与分支切换。
- Host 路由 `/api/dsh-plugin-customize-git` 继承 DSH 的 Cookie 认证，并额外只接受本机 owner 身份、同源 JSON `POST` 请求。
- 本整合包不向模型注入隐藏提示词或工具，也不添加自定义会话事件。
- 会话项目路径只读取共享会话列表快照中的工作目录（投影的 `workingDirectory`，回退到会话的 `cwd`），不保留、不打开会话。

## 目录结构

```
dsh-plugin-customize/
├─ package.json          # 整合包清单：dsh.bundle.patch、显示文案与图标导出
├─ cordis.patch.yml      # 插入两个子插件行（裸包名）
├─ pnpm-lock.yaml        # 子包 link: 依赖的锁文件
├─ node_modules/         # pnpm 生成的子包链接（dsh-plugin-customize-git / -session-path）
├─ icon.svg              # 整合包图标（文件夹 + Git 分支）
├─ locale/{zh,en}.json   # 整合包标题与描述
├─ README.md
├─ git/                  # 子插件 1：Git 工作区工具箱（独立 package.json + Host + Client）
│  ├─ package.json       # name: dsh-plugin-customize-git，dsh.bundle + dsh.client 声明
│  ├─ cordis.patch.yml   # 独立安装时挂载自身的插件行
│  ├─ index.js           # Host：注册 /api/dsh-plugin-customize-git 路由
│  ├─ git-core.js        # 纯 Node.js Git 操作
│  ├─ client.js          # Client：分支切换器、提交提示词按钮、通知
│  ├─ locale/{zh,en}.json
│  └─ icon.svg
└─ session-path/         # 子插件 2：会话项目路径（独立 package.json + Host + Client）
   ├─ package.json       # name: dsh-plugin-customize-session-path，dsh.bundle + dsh.client 声明
   ├─ cordis.patch.yml   # 独立安装时挂载自身的插件行
   ├─ index.js           # Host：空实现，渲染由 Client 负责
   ├─ client.js          # Client：会话行路径副标题与样式
   ├─ locale/{zh,en}.json
   └─ icon.svg
```

## 实现说明

- 整合包根包本身不挂载任何插件行，只声明 `dsh.bundle.patch`、`locale` 与 `icon`；`package.json` 的 `dependencies` 用 `link:` 指向包内两个子目录（`./git`、`./session-path`）。`cordis.patch.yml` 以裸包名插入两个子插件行：
  - `dsh-plugin-customize-git`
  - `dsh-plugin-customize-session-path`
- 这两行命中的是本包 `dependencies` 声明的子包：DSH 会把 bundle 插入的插件名绑定到该 bundle 自己的依赖副本（bundle plugin），子包目录里的 `package.json` 声明了各自的 `name`、`dsh.client` 与导出，所以客户端模块按子包独立加载。
- DSH 的客户端模块按**包**加载；因此两个子功能各自是一个独立包（各有 `package.json`、`dsh.client`、`client.js`），这样关闭某个子插件行时它对应的客户端 UI 才会一并卸载，实现真正的独立开关。
- 两个子包还各自声明了 `dsh.bundle.patch`（`git/cordis.patch.yml`、`session-path/cordis.patch.yml`），因此既能由整合包统一挂载，也能各自作为独立 bundle 安装。同时使用两个功能时仍推荐只安装整合包。
- 两个子插件保留原实现与主题变量（`--dsw-alias-*`），无构建步骤，纯 JavaScript。
- 会话项目路径样式由 `:has()` 选择器限定在带 `.dsh-session-path-line` 的会话行，不影响其他侧栏行。

## 迁移

本包取代以下两个独立插件（已从 profile 卸载）：

- `@local/git-workspace-toolbox`（工作区目录 `git-workspace-toolbox/`）
- `@local/session-path-sidebar`（工作区目录 `session-path-sidebar/`）

旧源码目录保留在原处作为备份，不再由 profile 引用。
