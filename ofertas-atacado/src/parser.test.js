import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSupplierList, normalizePhone } from './parser.js';

const pick = (r) => r.items.map((i) => [i.model, i.capacity, i.color, i.price]);

test('linha completa com R$', () => {
  const r = parseSupplierList('📱 IPHONE 17 PRO MAX 256GB TITÂNIO PRETO R$ 8.750,00');
  assert.deepEqual(pick(r), [['iPhone 17 Pro Max', '256 GB', 'Titânio Preto', 8750]]);
});

test('formato curto sem "iphone" e várias cores', () => {
  const r = parseSupplierList('17 pro max 256 preto/branco 8750');
  assert.deepEqual(pick(r), [
    ['iPhone 17 Pro Max', '256 GB', 'Preto', 8750],
    ['iPhone 17 Pro Max', '256 GB', 'Branco', 8750],
  ]);
});

test('título + linhas de cor herdam contexto', () => {
  const r = parseSupplierList(`*IPHONE 16 PRO 128GB*
⚫ Preto 6.100
🔵 Azul - 6.150
256GB
Branco 6.900
iPhone 16e 128gb 3.650
AirPods Pro 2 R$ 1.390
Fonte 20W 115
bom dia pessoal, lista atualizada!`);
  assert.deepEqual(pick(r), [
    ['iPhone 16 Pro', '128 GB', 'Preto', 6100],
    ['iPhone 16 Pro', '128 GB', 'Azul', 6150],
    ['iPhone 16 Pro', '256 GB', 'Branco', 6900],
    ['iPhone 16e', '128 GB', null, 3650],
    ['AirPods Pro 2', null, null, 1390],
    ['Carregador Apple 20W', null, null, 115],
  ]);
  assert.equal(r.skipped.length, 1);
});

test('cabeçalho de mensagem copiada e 1TB, laranja cósmico', () => {
  const r = parseSupplierList('[10:32, 05/12/2026] Mickey: 17 Pro Max 1TB Laranja Cósmico 11.900');
  assert.deepEqual(pick(r), [['iPhone 17 Pro Max', '1 TB', 'Laranja Cósmico', 11900]]);
});

test('telefone', () => {
  assert.equal(normalizePhone('(11) 98765-4321'), '5511987654321');
  assert.equal(normalizePhone('+55 11 98765-4321'), '5511987654321');
});
