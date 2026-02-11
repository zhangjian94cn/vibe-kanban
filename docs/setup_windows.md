# Windows 开发环境配置指南

本文档用于在 Windows 上配置并运行 `vibe-kanban` 本地开发环境。

> 建议优先使用本文档末尾提供的一键脚本：`start-dev.cmd` / `stop-dev.cmd`。

## 一分钟快速启动（已有依赖时）

如果你已经安装好 Node.js / pnpm / Rust / VS Build Tools / LLVM，可直接：

```powershell
cd <your-path>\vibe-kanban
pnpm.cmd install
.\start-dev.cmd
```

启动后访问：

- 前端：`http://localhost:3000`
- 后端健康检查：`http://127.0.0.1:3001/api/health`

停止服务：

```powershell
.\stop-dev.cmd
```

---

## 0. 前置依赖

| 依赖 | 建议版本 | 用途 |
|---|---|---|
| Node.js | >= 18 | 前端构建、脚本执行 |
| pnpm | >= 8 | 包管理 |
| Rust toolchain | 以 `rust-toolchain.toml` 为准 | 后端构建 |
| Visual Studio Build Tools | 2017+（含 C++ 工具链） | 提供 `link.exe` |
| LLVM | 最新稳定版 | 提供 `libclang.dll`（bindgen 依赖） |

---

## 1. 安装 Node.js / pnpm

```powershell
winget install OpenJS.NodeJS
npm.cmd install -g pnpm
```

可选：配置 npm/pnpm 镜像（网络较慢时建议）

```powershell
npm.cmd config set registry https://registry.npmmirror.com
pnpm.cmd config set registry https://registry.npmmirror.com
```

校验：

```powershell
node --version
pnpm.cmd --version
```

---

## 2. 安装 Rust（含 nightly）

先安装 rustup，然后按项目锁定版本安装工具链（示例）：

```powershell
rustup toolchain install nightly-2025-12-04 --profile default -c rustfmt,rust-analyzer,rust-src
rustup default nightly-2025-12-04
```

如果需要镜像（网络环境受限）：

```powershell
[System.Environment]::SetEnvironmentVariable('RUSTUP_DIST_SERVER', 'https://rsproxy.cn', 'User')
[System.Environment]::SetEnvironmentVariable('RUSTUP_UPDATE_ROOT', 'https://rsproxy.cn/rustup', 'User')
```

可选：`~/.cargo/config.toml` 配置 crates 镜像。

---

## 3. 安装 Visual Studio Build Tools（必须）

Rust 的 `x86_64-pc-windows-msvc` 目标需要 `link.exe`，请安装 C++ 工具链：

```powershell
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

---

## 4. 安装 LLVM（建议）

```powershell
winget install LLVM.LLVM
```

设置环境变量：

```powershell
[System.Environment]::SetEnvironmentVariable('LIBCLANG_PATH', 'C:\Program Files\LLVM\bin', 'User')
```

当前终端临时生效：

```powershell
$env:LIBCLANG_PATH='C:\Program Files\LLVM\bin'
```

---

## 5. 安装项目依赖

```powershell
cd <your-path>\vibe-kanban
pnpm.cmd install
```

---

## 6. 运行方式（推荐一键脚本）

仓库根目录已提供：

- `start-dev.cmd`：启动前后端
- `stop-dev.cmd`：停止前后端

直接双击或命令行运行：

```powershell
.\start-dev.cmd
```

停止：

```powershell
.\stop-dev.cmd
```

---

## 7. 手动运行（两终端）

根目录的 `pnpm run dev` 使用了 bash 风格语法，在 PowerShell 下不稳定，建议手动两终端。

### 终端 1：后端

```powershell
cd <your-path>\vibe-kanban
$env:BACKEND_PORT='3001'
$env:HOST='127.0.0.1'
$env:VK_ALLOWED_ORIGINS='http://localhost:3000,http://127.0.0.1:3000'
cargo run --bin server
```

### 终端 2：前端

```powershell
cd <your-path>\vibe-kanban\frontend
$env:BACKEND_PORT='3001'
$env:VITE_OPEN='false'
pnpm.cmd exec vite --port 3000
```

访问地址：

- 前端：`http://localhost:3000`
- 后端健康检查：`http://127.0.0.1:3001/api/health`

---

## 8. 常见问题排查

### 8.1 `error: linker 'link.exe' not found`

未安装 VS Build Tools C++ 工作负载。按第 3 节安装后重开终端。

### 8.2 `Unable to find libclang`

未安装 LLVM 或 `LIBCLANG_PATH` 未设置。按第 4 节处理。

### 8.3 前端出现 `Connection failed` / `/api/config 403`

这通常不是前端挂了，而是后端 `Origin` 校验拦截：

- 后端必须设置 `VK_ALLOWED_ORIGINS`
- 建议同时包含 `localhost` 和 `127.0.0.1`
- 前后端端口必须一致（示例都用 `3000/3001`）

推荐值：

```powershell
$env:VK_ALLOWED_ORIGINS='http://localhost:3000,http://127.0.0.1:3000'
```

### 8.4 `pnpm.ps1` / `npm.ps1` 被策略拦截

优先使用 `pnpm.cmd` / `npm.cmd`。  
或设置当前用户执行策略：

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### 8.5 `pnpm run dev` 在 PowerShell 不可用

这是脚本语法兼容问题（bash 风格 `export` / `$(...)`）。  
请使用第 6 节一键脚本或第 7 节手动两终端方案。
