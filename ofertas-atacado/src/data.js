// Dados fictícios para teste. Telefones são inventados.
export const DEMO_SUPPLIERS = [
  { id: 's1', name: 'MICKEY 2809', phone: '5511900000001' },
  { id: 's2', name: 'CENTER CELL SP', phone: '5511900000002' },
  { id: 's3', name: 'TOP APPLE RJ', phone: '5521900000003' },
  { id: 's4', name: 'IMPORTS 25 DE MARÇO', phone: '5511900000004' },
];

// [fornecedor, modelo, capacidade, cor, preço, minutos atrás, condição]
const rows = [
  ['s1', 'iPhone 17 Pro Max', '256 GB', 'Titânio Preto', 8750, 2, 'Lacrado'],
  ['s2', 'iPhone 17 Pro Max', '256 GB', 'Laranja Cósmico', 8890, 7, 'Lacrado'],
  ['s3', 'iPhone 17 Pro Max', '256 GB', 'Azul Profundo', 8820, 15, 'Lacrado'],
  ['s4', 'iPhone 17 Pro Max', '256 GB', 'Prata', 8790, 41, 'Lacrado'],
  ['s1', 'iPhone 17 Pro Max', '512 GB', 'Laranja Cósmico', 10350, 2, 'Lacrado'],
  ['s3', 'iPhone 17 Pro Max', '512 GB', 'Azul Profundo', 10290, 15, 'Lacrado'],
  ['s2', 'iPhone 17 Pro Max', '1 TB', 'Prata', 12150, 7, 'Lacrado'],
  ['s2', 'iPhone 17 Pro', '256 GB', 'Laranja Cósmico', 7650, 7, 'Lacrado'],
  ['s4', 'iPhone 17 Pro', '256 GB', 'Prata', 7590, 41, 'Lacrado'],
  ['s1', 'iPhone 17 Pro', '256 GB', 'Azul Profundo', 7620, 2, 'Lacrado'],
  ['s3', 'iPhone 17', '256 GB', 'Preto', 5390, 15, 'Lacrado'],
  ['s1', 'iPhone 17', '256 GB', 'Lavanda', 5350, 2, 'Lacrado'],
  ['s2', 'iPhone 17', '256 GB', 'Sálvia', 5420, 7, 'Lacrado'],
  ['s4', 'iPhone Air', '256 GB', 'Azul Celeste', 6290, 41, 'Lacrado'],
  ['s3', 'iPhone Air', '256 GB', 'Preto Espacial', 6190, 15, 'Lacrado'],
  ['s1', 'iPhone 16 Pro Max', '256 GB', 'Titânio Deserto', 7350, 95, 'Lacrado'],
  ['s2', 'iPhone 16 Pro Max', '256 GB', 'Titânio Natural', 7290, 130, 'Lacrado'],
  ['s4', 'iPhone 16', '128 GB', 'Preto', 4390, 41, 'Lacrado'],
  ['s3', 'iPhone 16', '128 GB', 'Rosa', 4350, 15, 'Lacrado'],
  ['s2', 'iPhone 16e', '128 GB', 'Branco', 3590, 7, 'Lacrado'],
  ['s1', 'iPhone 15', '128 GB', 'Azul', 3790, 95, 'Lacrado'],
  ['s4', 'iPhone 15', '128 GB', 'Preto', 3740, 41, 'Seminovo'],
  ['s1', 'AirPods Pro 3', null, null, 1890, 2, 'Lacrado'],
  ['s3', 'AirPods Pro 3', null, null, 1840, 15, 'Lacrado'],
  ['s2', 'AirPods 4 ANC', null, null, 1090, 7, 'Lacrado'],
  ['s4', 'Carregador Apple 20W', null, null, 115, 41, 'Lacrado'],
  ['s3', 'Carregador Apple 20W', null, null, 109, 15, 'Lacrado'],
  ['s2', 'Apple Watch Series 11', null, 'Preto', 3290, 7, 'Lacrado'],
];

export function makeDemoOffers() {
  const now = Date.now();
  return rows.map(([supplierId, model, capacity, color, price, min, condition], i) => ({
    id: `demo-${i}`,
    supplierId,
    model,
    capacity,
    color,
    price,
    condition,
    postedAt: now - min * 60_000,
  }));
}
