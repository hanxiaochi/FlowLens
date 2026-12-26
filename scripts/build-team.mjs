import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(process.argv[2] || resolve(root, 'dist-team'));
const files = [
  'team-server.mjs',
  'src/team/team-store.mjs',
  'src/team/team-definition-diff.mjs',
  'src/team/team-csv-import.mjs',
  'src/team/team-read-model.mjs',
  'src/team/team-attachments.mjs',
  'src/team/team-project-export.mjs',
  'src/team/team-project-review.mjs',
  'src/team/team-ledger-export.mjs',
  'src/workbook.mjs',
  'src/team/team-project-check.mjs',
  'src/team/team-project-restore.mjs',
  'src/team/team-vendor/fflate.mjs',
  'src/team/team-vendor/FFLATE-LICENSE.txt',
  'src/team/team-ui.js',
  'src/team/team-http.mjs',
  'src/team/team-recovery.mjs',
  'src/team/team-drafts.mjs',
  'src/team/team-delivery.mjs',
  'src/team/team.html',
  'src/team/team.css',
  'src/forms-store.mjs',
  'src/forms-model.mjs',
  'src/forms-schema.mjs',
  'src/forms-rules.mjs',
  'src/forms-print.mjs',
  'src/forms.css',
  'src/forms-detail-ui.js',
  'src/apps-model.mjs',
  'src/apps-requirements.mjs',
  'src/apps-scenarios.mjs',
  'src/forms-acceptance.mjs',
  'scripts/team-admin.mjs',
  'docs/team-deployment.md',
  'Dockerfile.team',
  'compose.team.yaml',
  'deploy/Caddyfile',
  '.dockerignore',
];
for (const file of files) {
  await mkdir(dirname(resolve(output, file)), {recursive: true});
  await copyFile(resolve(root, file), resolve(output, file));
}
const source = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
await writeFile(resolve(output, 'package.json'), JSON.stringify({name: 'flowlens-team', version: source.version, private: true, type: 'module', engines: {node: '>=24'}, scripts: {start: 'node team-server.mjs', 'start:team': 'node team-server.mjs'}}, null, 2));
await writeFile(resolve(output, 'README.md'), '# FlowLens 团队协作\n\n安装 Node.js 24 LTS，按 docs/team-deployment.md 初始化管理员，再执行 npm start。\n\n包内只有运行源码和部署说明。账号、数据库、业务附件在部署后创建。协作运行不需要安装 npm 依赖。\n\n首次使用请从设计工作台导出应用包，再在管理后台导入并分配项目角色。\n');
console.log('Team runtime built from allowlisted files at ' + output);
