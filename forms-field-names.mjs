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
        suggested:untouched(field)});
    }
  }
  return changes;
}

const untouched = f => /^填写区 \d+$/.test(f.label) && f.confirmation !== 'confirmed' &&
  !f.evidence && (!f.owner || f.owner === 'draft') && !f.type;

// Rank contiguous detail rows. Require separate, nonempty headings above
// at least two columns and stop at a change of section or a merged footer.
export function suggestDetailRange(layout, fields) {
  const ids = new Set(fields.map(f => f.id));
  const eligible = new Set(fields.filter(untouched).map(f => f.id));
  let best = null;
  for (let i = 0; i < layout.length - 2; i++) {
    const headings = layout[i].filter(({cell}) => cell.text.trim() && cell.text.trim().length <= 60 &&
      !cell.spacer && !ids.has(cell.id));
    if (headings.length < 2) continue;
    const used = new Set(), split = new Set();
    let count = 0;
    for (let j = i + 1; j < layout.length; j++) {
      const blanks = layout[j].filter(x => ids.has(x.cell.id) && !x.cell.text.trim());
      if (blanks.length < 2) break;
      const parents = blanks.map(x => headings.find(h => h.start <= x.start && h.end >= x.end));
      if (parents.includes(undefined)) break;
      if (blanks.some((x,k) => split.has(parents[k]) && x.end-x.start === parents[k].end-parents[k].start)) break;
      parents.forEach((h,k) => {
        used.add(h);
        if (blanks[k].end-blanks[k].start < h.end-h.start) split.add(h);
      });
      count += blanks.filter(x => eligible.has(x.cell.id)).length;
      if (used.size >= 2 && j > i + 1 && count >= 2 && count > (best?.count ?? 0))
        best = {header:i, last:j, count};
    }
  }
  return best;
}
