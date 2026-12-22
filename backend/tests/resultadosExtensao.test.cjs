const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function handler(query) {
  const handlers = {};
  const client = {query, release() {}};
  const router = {post(url, fn) { handlers[url] = fn; }};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../routes/resultados-extensao.js'), 'utf8'), {
    module: {exports: {}}, console: {error() {}}, require(name) {
      if (name === 'express') return {Router: () => router};
      if (name === '../config/db') return {pool: {connect: async () => client}};
      throw Error('Dependência inesperada');
    }
  });
  return handlers['/resultados'];
}
function response() {
  return {code: 200, body: null, status(n) { this.code = n; return this; }, json(body) { this.body = body; return this; }};
}
const input = {lead_id: 4, lista_id: 3, resultado: 'mensagem_enviada', idempotency_key: '123e4567-e89b-12d3-a456-426614174000'};

test('primeira qualificação atualiza contato, histórico e rotação na mesma transação', async () => {
  const calls = [];
  const route = handler(async (sql, params) => {
    calls.push({sql, params});
    if (sql.startsWith('SELECT lead_id')) return {rows: []};
    if (sql.includes('SELECT l.id, l.status')) return {rows: [{id: 4, status: 'novo'}]};
    return {rows: []};
  });
  const res = response();
  await route({usuario: {id: 2}, body: input}, res);
  assert.equal(res.body.status, 'qualificado');
  assert.ok(calls.some(c => c.sql.includes('FOR UPDATE OF l')));
  assert.ok(calls.some(c => c.sql.includes('UPDATE abordagens_corretor')));
  assert.ok(calls.some(c => c.sql.includes('INSERT INTO historico')));
  assert.equal(calls.at(-1).sql, 'COMMIT');
});

test('contato alterado não é requalificado nem registrado', async () => {
  const calls = [];
  const route = handler(async sql => {
    calls.push(sql);
    if (sql.startsWith('SELECT lead_id')) return {rows: []};
    if (sql.includes('SELECT l.id, l.status')) return {rows: [{id: 4, status: 'qualificado'}]};
    return {rows: []};
  });
  const res = response(); await route({usuario: {id: 2}, body: input}, res);
  assert.equal(res.code, 409);
  assert.equal(calls.at(-1), 'ROLLBACK');
  assert.ok(!calls.some(sql => sql.startsWith('UPDATE leads')));
});

test('repetição da mesma chave retorna resultado sem gravar de novo', async () => {
  const calls = [];
  const route = handler(async sql => {
    calls.push(sql);
    return {rows: sql.startsWith('SELECT lead_id') ? [{lead_id: 4, lista_id: 3, resultado: 'mensagem_enviada', status_final: 'qualificado'}] : []};
  });
  const res = response(); await route({usuario: {id: 2}, body: input}, res);
  assert.equal(res.body.repeticao, true);
  assert.ok(!calls.some(sql => sql.startsWith('UPDATE leads')));
});

test('telefone inválido descarta sem avançar a saudação', async () => {
  const calls = [];
  const route = handler(async sql => {
    calls.push(sql);
    if (sql.startsWith('SELECT lead_id')) return {rows: []};
    if (sql.includes('SELECT l.id, l.status')) return {rows: [{id: 4, status: 'novo'}]};
    return {rows: []};
  });
  const res = response(); await route({usuario: {id: 2}, body: {...input, resultado: 'telefone_invalido'}}, res);
  assert.equal(res.body.status, 'descartado');
  assert.ok(!calls.some(sql => sql.includes('UPDATE abordagens_corretor')));
});

