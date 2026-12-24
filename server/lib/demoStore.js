// Single-process, disposable demo storage. No external database connections.
// This deliberately implements only the query operations used by the current demo routes.
const tables = new Map(['users', 'wardrobe_items', 'collections', 'saved_looks',
  'outfit_history', 'chat_sessions'].map(name => [name, new Map()]));

class DemoQuery {
  constructor(table) {
    this.table = table;
    this.filters = [];
    this.kind = 'select';
    this.returnsRows = true;
    this.sort = null;
    this.one = false;
  }
  select() { this.returnsRows = true; return this; }
  eq(key, value) { this.filters.push(row => row[key] === value); return this; }
  order(key, { ascending = true } = {}) { this.sort = { key, ascending }; return this; }
  single() { this.one = true; return this; }
  insert(rows) { this.kind = 'insert'; this.payload = rows; this.returnsRows = false; return this; }
  update(fields) { this.kind = 'update'; this.payload = fields; this.returnsRows = false; return this; }
  delete() { this.kind = 'delete'; this.returnsRows = false; return this; }
  execute() {
    const failed = message => ({ data: null, error: { message } });
    const matches = [...this.table.values()].filter(row => this.filters.every(fn => fn(row)));
    let rows = matches;
    if (this.kind === 'insert') {
      rows = Array.isArray(this.payload) ? this.payload : [this.payload];
      const ids = rows.map(row => row.id);
      if (ids.some(id => typeof id !== 'string' || this.table.has(id)) || new Set(ids).size !== ids.length) {
        return failed('Duplicate or invalid demo row id');
      }
      for (const row of rows) this.table.set(row.id, structuredClone(row));
    } else if (this.kind === 'update') {
      rows = matches.map(row => ({ ...row, ...this.payload, id: row.id }));
      for (const row of rows) this.table.set(row.id, structuredClone(row));
    } else if (this.kind === 'delete') {
      for (const row of rows) this.table.delete(row.id);
    }
    if (this.sort) {
      const { key, ascending } = this.sort;
      rows.sort((a, b) => (String(a[key] ?? '').localeCompare(String(b[key] ?? ''))) * (ascending ? 1 : -1));
    }
    if (!this.returnsRows) return { data: null, error: null };
    if (this.one) return rows.length === 1 ? { data: structuredClone(rows[0]), error: null } : failed('Expected one demo row');
    return { data: structuredClone(rows), error: null };
  }
  then(onFulfilled, onRejected) { return Promise.resolve().then(() => this.execute()).then(onFulfilled, onRejected); }
}

export const demoStore = {
  from(name) {
    const table = tables.get(name);
    if (!table) throw new Error('Unknown demo table');
    return new DemoQuery(table);
  },
};
