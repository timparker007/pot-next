# Pot · Windows 精简版

基于 [pot-app/pot-desktop](https://github.com/pot-app/pot-desktop) 3.0.7 的 **Windows 专用个人构建分支**。上游仓库已归档，本分支为日常使用做了裁剪与安全加固，并新增了本地翻译模型接入能力。

- 目标平台：Windows 10 x64（需 WebView2 运行时）
- 技术栈：Tauri 1.8 (Rust) + React 18 + Vite 5
- 安装包：NSIS (`pot_3.0.7_x64-setup.exe`)

## 主要功能

| 功能 | 说明 |
| --- | --- |
| 划词翻译 | 选中文本后按快捷键呼出翻译窗口 |
| 输入翻译 | 快捷键呼出窗口，输入文本回车翻译 |
| 截图 OCR | 框选屏幕区域识别文字 |
| 截图翻译 | 框选区域识别后直接翻译 |
| 剪贴板监听 | 可在翻译面板或托盘开启，复制即翻译 |
| 多服务并行 | 多个翻译服务实例同时出结果，可拖动排序 |
| 语音朗读 | TTS 插件朗读译文 |
| 生词本 | 导出到 Anki / 欧路词典 |
| 自定义字体 | 主字体、回退字体、字号均可配置 |
| 全局快捷键 | 划词、输入、截图 OCR、截图翻译 |
| 托盘常驻 | 关闭窗口不退出，托盘菜单支持中英双语 |
| 界面语言 | 简体中文 / English |
| 插件系统 | `.potext` 插件，扩展翻译、OCR、TTS、生词本 |
| 外部调用 | 本地 HTTP 接口，可被其他软件或脚本触发 |

## 内置服务清单

相比上游的 39 个内置服务，本分支只保留：

- **翻译**：OpenAI（含流式）、ECDict、**本地翻译模型**（OpenAI 兼容）
- **文字识别**：系统 OCR（Windows.Media.OCR）、Tesseract.js（离线）
- **语音合成**：Lingva TTS
- **生词本**：Anki、欧路词典

已移除：Ollama、其它在线翻译/OCR 接口、多语言本地化、macOS/Linux 代码与打包配置。

插件目录中已安装的插件（位于 `%APPDATA%\com.pot-app.desktop\plugins\`）不受内置服务裁剪影响，可继续使用，例如 Paddle OCR、Rapid OCR、火山 TTS、ECDict 词典等。

## 本地翻译模型服务

新增的「**本地翻译模型**」服务用于连接本地部署的 OpenAI 兼容翻译模型，默认面向 `llama.cpp serve` + 腾讯混元 Hy-MT3 量化模型。

**默认配置**

| 项 | 值 |
| --- | --- |
| 请求地址 | `http://localhost:9931/v1/chat/completions` |
| Api Key | 可留空；服务端启用 `--api-key-file` 时填写 |
| 模型 | 可留空 |
| 流式输出 | 默认关闭 |
| 采样参数 | `temperature 0.7`, `top_p 0.6`, `top_k 20`, `repetition_penalty 1.05` |

**默认提示词**（Hy-MT3 官方 Default Translation 模板，单条 user 消息）：

```
将以下文本翻译为 $to，注意只需要输出翻译后的结果，不要额外解释：

$text
```

占位符由 pot 在调用时替换：

- `$to` → 目标语言全称（`中文`、`英语`、`日语`、`粤语` 等，来自 `info.ts` 的 `Language` 枚举）
- `$text` → 待翻译原文
- 另有 `$from`（源语言）、`$detect`（检测到的语言）可用

Hy-MT3 没有默认 system prompt，所有指令必须写在 user 消息里；语言名要用全称，不能用缩写。官方推荐采样参数已设为默认值，可减少重复与跑题输出。占位符采用一次性替换，原文中出现的 `$to` 等字面量不会被误改。

> 提示：修改默认模板/参数只影响**新添加**的服务实例。已有实例的配置保存在 `config.json`，需在设置界面手动修改，或删除实例后重新添加。

## 快捷键与托盘

默认快捷键可在「偏好设置 → 快捷键」中修改：划词翻译、输入翻译、截图 OCR、截图翻译。修改时会自动注销旧键，避免旧快捷键残留占用。

托盘菜单提供：输入翻译、监听剪贴板、自动复制（原文/译文/两者/关闭）、文字识别、截图翻译、偏好设置、检查更新、查看日志、重启、退出。左键点击托盘图标的行为可配置。

## 外部调用接口

本地 HTTP 服务绑定 `127.0.0.1`，默认端口 `60828`（可在设置中修改），已加入 Host/Origin 校验与 1MB 请求体限制。

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| POST | `/` 或 `/translate` | 翻译请求体中的文本 |
| GET | `/config` | 打开设置 |
| GET | `/selection_translate` | 划词翻译 |
| GET | `/input_translate` | 输入翻译 |
| GET | `/ocr_recognize` | 截图 OCR |
| GET | `/ocr_translate` | 截图翻译 |
| GET | `/ocr_recognize?screenshot=false` | 用外部截图工具的图片做 OCR |

例：`curl "127.0.0.1:60828/selection_translate"`

不使用软件内截图时，把图片保存为 `%LOCALAPPDATA%\com.pot-app.desktop\pot_screenshot_cut.png` 再调用带 `screenshot=false` 的接口即可。

## 构建

环境要求：Node.js 22、pnpm 9、Rust 1.80+（实测 1.100.1）、VS BuildTools 2022 + Windows SDK 10、WebView2。

```bash
pnpm install
pnpm tauri dev      # 开发调试
pnpm tauri build    # 生成 NSIS 安装包
```

安装包输出到 `src-tauri/target/release/bundle/nsis/`。

国内网络建议配置镜像：npm 用 `registry.npmmirror.com`，cargo 用 `rsproxy.cn` 的 sparse index。

## 安全加固

在 P0 阶段完成：

- 插件安装校验 `plugin_type`/插件 id，逐条检查 zip 条目路径（防 Zip Slip）
- `run_binary` 限制只能执行插件目录内的二进制
- 插件脚本改用受限的 `new Function` 加载，遮蔽危险全局对象，不再暴露模块作用域
- 本地 HTTP 服务加入 Host/Origin 校验、请求体上限与错误响应，移除 panic 点

P2 阶段另修复了快捷键重注册缺陷、语言检测器改为单例缓存、剪贴板轮询异步化。

## 与上游的关系

- `master`：上游归档时的原始快照（3.0.7，2026-07）
- `p1/win10-trim`：Windows 精简版 + 安全加固 + 缺陷修复
- `feature/local-llm-service`：当前分支，含本地翻译模型服务与提示词规范修正

上游已归档，不再有上游更新可合并；所有维护在本仓库内进行。
