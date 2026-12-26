import {zipSync} from './team-vendor/fflate.mjs';

import {workbookFiles} from '../workbook.mjs';
export {ledgerLimits} from '../workbook.mjs';

export function buildProjectLedger(workspace, projectId) {
  const project = workspace.projects.find(item => item.id === projectId);
  if (!project) throw Error('项目不存在');
  const records = workspace.cases.filter(record => record.projectId === projectId);
  const ids = new Set(records.map(record => record.id));
  const groups = new Map();
  for (const record of records) {
    if (record.relatedId && !ids.has(record.relatedId)) throw Error('单据关联超出当前项目，无法导出台账');
    const template = record.template;
    const key = JSON.stringify([template.id, template.version, template.title, template.fields]);
    if (!groups.has(key)) groups.set(key, {template, records: []});
    groups.get(key).records.push(record);
  }
  const files = workbookFiles(sheet => {
    const guide = [['项目台账', '内容'], ['项目', project.name], ['项目编号', project.id], ['导出时间 UTC', new Date().toISOString()], ['工作区修订', workspace.storageRevision ?? ''], ['单据数量', records.length], ['范围', '当前项目全部已保存单据，含草稿和已归档业务；不含本机未保存内容、账号凭据及附件二进制。'], ['使用说明', '所有单元格按文本保存，长编号和前导零不转换成数字；填写内容不作为公式执行。计算统计前请自行确认并转换需要计算的列。'], ['历史表式', '按单据保存的表式编号、版本和字段结构分组；同一版本有不同字段结构时分别列出。'], ['重复明细', '主表显示明细行数，明细表带所属单据编号、字段编号和行序号。'], ['用途', '本文件用于核对和交接，不能导回恢复系统。完整资料和附件请另行下载项目资料包。']];
    const grouped = [...groups.values()];
    for (const [index, group] of grouped.entries()) guide.push(['T' + String(index + 1).padStart(3, '0'), group.template.title + ' · 版本 ' + group.template.version + ' · ' + group.records.length + ' 份']);
    guide.push(['长文本', '超长内容可能超过 Excel 行高显示范围，请在单元格编辑栏查看完整原值。']);
    sheet('使用说明', guide, true);
    for (const [index, group] of grouped.entries()) {
      const {template, records: members} = group;
      const prefix = String(index + 1).padStart(3, '0');
      const fields = template.fields;
      const details = fields.filter(field => field.type === 'table');
      const parsed = new Map();
      for (const record of members) for (const field of details) {
        const value = Object.hasOwn(record.values, field.id) ? record.values[field.id] : '';
        const rows = value?.trim() ? JSON.parse(value) : [];
        if (!Array.isArray(rows)) throw Error('明细格式无效，无法导出台账');
        parsed.set(record.id + ':' + field.id, rows);
      }
      const metadata = record => [record.id, record.title, record.template.id, record.template.version, record.revision, record.status === 'complete' ? '已归档' : record.status === 'draft' ? '草稿' : '办理中', record.status === 'draft' ? '待填写' : record.status === 'complete' ? '已归档' : record.template.workflow[record.step]?.label ?? '', record.relatedId ?? '', record.createdAt ?? '', record.createdBy?.name ?? ''];
      sheet('T' + prefix + ' ' + template.title, (function* () {
        yield ['单据编号', '状态', '办理阶段', ...fields.map(field => field.label + ' [' + field.id + ']'), '单据名称', '表式编号', '表式版本', '单据修订', '上游单据编号', '创建时间 UTC', '创建人'];
        for (const record of members) {
          const meta = metadata(record);
          yield [meta[0], meta[5], meta[6], ...fields.map(field => field.type === 'table' ? parsed.get(record.id + ':' + field.id).length + ' 行，见明细表' : Object.hasOwn(record.values, field.id) ? record.values[field.id] : ''), ...meta.slice(1, 5), ...meta.slice(7)];
        }
      })());
      for (const [detailIndex, field] of details.entries()) sheet('D' + prefix + '_' + (detailIndex + 1) + ' ' + field.label, (function* () {
        yield ['所属单据编号', '明细字段编号', '行序号', ...field.columns.map(column => column.label + ' [' + column.id + ']')];
        for (const record of members) for (const [rowIndex, row] of parsed.get(record.id + ':' + field.id).entries()) yield [record.id, field.id, rowIndex + 1, ...field.columns.map(column => Object.hasOwn(row, column.id) ? row[column.id] : '')];
      })());
    }
  });
  return zipSync(files, {level: 0});
}
