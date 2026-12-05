/** Table coordinates include the columns occupied by vertical merges from earlier rows. */
export function tableCoordinates(table) {
  const occupiedUntil = [];
  return table.rows.map((row, index) => {
    let column = 0;
    return row.map(cell => {
      while (occupiedUntil[column] > index) column++;
      const start = column;
      column += cell.colspan;
      for (let i = start; i < column; i++) occupiedUntil[i] = index + cell.rowspan;
      return {cell, start, end:column};
    });
  });
}

export function headerNames(layout, fields, headerRow, lastRow) {
  const headers = layout.slice(0, headerRow + 1).flatMap((row, index) =>
    row.filter(({cell}) => index + cell.rowspan > headerRow && !cell.spacer && cell.text.trim()));
  const byId = new Map(fields.map(field => [field.id, field]));
  const changes = [];
  for (let row = headerRow + 1; row <= lastRow; row++) {
    for (const {cell, start, end} of layout[row]) {
      const field = byId.get(cell.id);
      if (!field || cell.spacer) continue;
      const header = headers.find(h => h.start <= start && h.end >= end);
      if (!header) continue;
      const heading = header.cell.text.trim().replace(/\s+/g,' ');
      const name = heading + ' · 第' + (row + 1) + '行第' + (start + 1) + '列';
      if (name !== field.label) changes.push({id:field.id, before:field.label, name, row:row+1, column:start+1,
        suggested:/^填写区 \d+$/.test(field.label) && field.confirmation !== 'confirmed'});
    }
  }
  return changes;
}
