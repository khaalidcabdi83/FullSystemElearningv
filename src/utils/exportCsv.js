/**
 * Exports an array of objects to a downloadable CSV file.
 */
export function exportToCsv(filename, rows, columns = []) {
  if (!Array.isArray(rows) || rows.length === 0) return false;

  const cols =
    columns.length > 0
      ? columns
      : Object.keys(rows[0]).map((key) => ({ key, header: key }));

  const escapeCell = (val) => {
    if (val === null || val === undefined) return '""';
    const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const headerLine = cols.map((c) => escapeCell(c.header || c.label || c.key)).join(',');
  const dataLines = rows.map((row) =>
    cols
      .map((c) => {
        const value = typeof c.exportValue === 'function' ? c.exportValue(row) : row[c.key];
        return escapeCell(value);
      })
      .join(',')
  );

  const csvContent = [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}
