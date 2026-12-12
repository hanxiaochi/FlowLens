# Development · 开发指南

Use Node.js 24 LTS from the repository root. 在仓库根目录执行命令。

| Command | Purpose |
| --- | --- |
| `npm ci` | Install locked dependencies · 安装依赖 |
| `npm start` | Start the local studio · 本地工作台 |
| `npm test` | Run all tests in `tests/` · 回归测试 |
| `npm run build:demo` | Build the static demo in `dist/` · 静态演示 |
| `npm run build:team` | Build the standalone service in `dist-team/` · 独立团队服务包 |
| `npm run start:team` | Start the team service after [setup](team-deployment.md) · 初始化后启动团队服务 |

Windows 也可双击根目录的 `启动 FlowLens.cmd`。若首次运行只安装了运行依赖，开发前请执行 `npm ci`。

## Repository map · 目录

| Path | Contents |
| --- | --- |
| [src/](../src/) | Shared forms, workflows, discovery and trial UI · 表单、跨表应用、调研和试用 |
| [src/studio/](../src/studio/) | Prototype editor, simulation and 3D deployment · 原型、推演与部署场景 |
| [src/team/](../src/team/) | Collaboration, storage and project transfer · 团队协作、存储与项目移交 |
| [tests/](../tests/) | Node test suites · 自动化测试 |
| [scripts/](../scripts/) | Build, administration and verification · 构建、管理和验收 |
| [deploy/](../deploy/) | Reverse proxy configuration · 反向代理配置 |

Keep the studio and team entry points at the repository root. Their HTTP routes differ from on-disk paths. When adding a browser module, check the static file allowlists in [browser-assets.mjs](../src/browser-assets.mjs) or [team-server.mjs](../team-server.mjs), the matching build script and [Dockerfile.team](../Dockerfile.team).

新增浏览器模块时请同步检查静态资源白名单、构建脚本和容器打包清单。发布时使用干净目录构建，保留原有数据库和备份。不要将本地配置、客户材料或凭据提交到仓库。
