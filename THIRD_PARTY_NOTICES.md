# 第三方依赖

- Three.js 0.187.0 — MIT，https://github.com/mrdoob/three.js
  用于 3D 场景。带运行依赖的发行包保留 node_modules/three/LICENSE。
- @electric-sql/pglite 0.5.13 — Apache-2.0，https://github.com/electric-sql/pglite
  仅用于开发测试，具体第三方组件许可见其发行包。
- fflate — MIT，https://github.com/101arrowz/fflate
  用于在本地浏览器解包 DOCX，以及团队服务的项目 ZIP 导出。团队包内附 0.8.3 的 ESM 源码与 MIT 许可，位于 src/team/team-vendor；安装版本记录于 package-lock.json。
- @xmldom/xmldom — MIT，https://github.com/xmldom/xmldom
  仅用于 Node 测试读取 Word XML；浏览器运行使用原生 DOMParser。

各依赖的版权与许可归其作者所有。本文件不替项目自身授予开源许可；项目尚未指定许可证。

- fake-indexeddb 6.2.7 — Apache-2.0，https://github.com/dumbmatter/fakeIndexedDB
  仅用于开发测试事务取消和独立连接的版本冲突，不随静态 demo 分发。
