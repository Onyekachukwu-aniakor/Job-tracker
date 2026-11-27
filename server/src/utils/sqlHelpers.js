// Builds "col1 = $3, col2 = $4" from a validated object. Column names come
// from zod-validated keys only (never raw user input), so they are safe to
// interpolate; values are always passed as parameters.
export function buildSetClause(fields, startIndex = 1) {
  const columns = Object.keys(fields);
  const setClause = columns.map((col, i) => `${col} = $${startIndex + i}`).join(', ');
  return { setClause, values: columns.map((col) => fields[col]) };
}

// Builds "(col1, col2) VALUES ($1, $2)" for an INSERT.
export function buildInsert(fields) {
  const columns = Object.keys(fields);
  const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
  return { columns: columns.join(', '), placeholders, values: columns.map((col) => fields[col]) };
}

// Escapes %, _ and \ so user search text is matched literally by ILIKE.
export const likePattern = (text) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
