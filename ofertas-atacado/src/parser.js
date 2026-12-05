// Interpretador de listas de fornecedores coladas do WhatsApp.
//
// Funciona 100% no navegador, sobre o texto que você copia e cola.
// Nada se conecta ao WhatsApp: sem robô, sem API não-oficial, sem risco de banimento.
//
// Formatos aceitos (exemplos):
//   📱 IPHONE 17 PRO MAX 256GB TITÂNIO PRETO R$ 8.750,00
//   17 pro max 256 preto/branco 8750
//   *iPhone 16 Pro 128GB*        <- linha de "título" (define o contexto)
//   ⚫ Preto 6.100                <- herda modelo/capacidade do título
//   🔵 Azul - 6.150
//   256GB                         <- muda só a capacidade do contexto
//   Branco 6.900

// ---------- utilidades ----------

export function stripAccents(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function clean(line) {
  return stripAccents(line)
    .toLowerCase()
    .replace(/[*_~`]/g, ' ') // formatação do WhatsApp
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{20E3}]/gu, ' ') // emojis
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- cores ----------
// [padrões (sem acento, minúsculo), nome exibido]. Os mais longos/específicos primeiro.
const COLORS = [
  [['titanio preto', 'black titanium', 'titanium black', 'tit preto'], 'Titânio Preto'],
  [['titanio branco', 'white titanium', 'titanium white', 'tit branco'], 'Titânio Branco'],
  [['titanio natural', 'natural titanium', 'titanium natural', 'tit natural', 'natural'], 'Titânio Natural'],
  [['titanio deserto', 'desert titanium', 'titanium desert', 'tit deserto', 'deserto', 'desert'], 'Titânio Deserto'],
  [['laranja cosmico', 'cosmic orange', 'laranja'], 'Laranja Cósmico'],
  [['azul profundo', 'deep blue', 'azul escuro'], 'Azul Profundo'],
  [['azul nevoa', 'mist blue', 'azul claro'], 'Azul Névoa'],
  [['azul celeste', 'sky blue', 'celeste'], 'Azul Celeste'],
  [['dourado claro', 'light gold'], 'Dourado Claro'],
  [['branco nuvem', 'cloud white'], 'Branco Nuvem'],
  [['preto espacial', 'space black', 'cinza espacial', 'space gray', 'space grey'], 'Preto Espacial'],
  [['meia-noite', 'meia noite', 'midnight'], 'Meia-noite'],
  [['estelar', 'starlight'], 'Estelar'],
  [['ultramarino', 'ultramarine'], 'Ultramarino'],
  [['verde-azulado', 'verde azulado', 'teal'], 'Verde-azulado'],
  [['lavanda', 'lavender'], 'Lavanda'],
  [['salvia', 'sage'], 'Sálvia'],
  [['preto', 'black', 'preta'], 'Preto'],
  [['branco', 'white', 'branca'], 'Branco'],
  [['azul', 'blue'], 'Azul'],
  [['rosa', 'pink'], 'Rosa'],
  [['verde', 'green'], 'Verde'],
  [['amarelo', 'yellow'], 'Amarelo'],
  [['roxo', 'purple', 'lilas'], 'Roxo'],
  [['vermelho', 'red', 'product red'], 'Vermelho'],
  [['dourado', 'gold'], 'Dourado'],
  [['prata', 'silver', 'prateado'], 'Prata'],
  [['grafite', 'graphite'], 'Grafite'],
  [['cinza', 'gray', 'grey'], 'Cinza'],
];

const COLOR_PATTERNS = COLORS.flatMap(([pats, name]) => pats.map((p) => [p, name])).sort(
  (a, b) => b[0].length - a[0].length,
);

function findColors(text) {
  const found = [];
  let rest = ` ${text} `;
  for (const [pat, name] of COLOR_PATTERNS) {
    const re = new RegExp(`(^|[^a-z])${pat.replace(/[-\s]/g, '[-\\s]?')}(?=[^a-z]|$)`);
    const m = rest.match(re);
    if (m) {
      if (!found.some((f) => f.name === name)) found.push({ name, index: m.index });
      rest = rest.replace(re, '$1' + ' '.repeat(pat.length)); // evita casar "azul" dentro de "azul profundo"
    }
  }
  return found.sort((a, b) => a.index - b.index).map((f) => f.name);
}

// ---------- capacidade ----------
const CAPACITY_RE = /\b(64|128|256|512|1|2)\s*(gb|g|tb|t)\b/;
const BARE_CAPACITY_RE = /(?:^|\s)(64|128|256|512)(?=\s|$)/;

function findCapacity(text) {
  const m = text.match(CAPACITY_RE);
  if (m) {
    const n = Number(m[1]);
    const isTB = m[2].startsWith('t') || n <= 2;
    return { label: isTB ? `${n} TB` : `${n} GB`, raw: m[0] };
  }
  return null;
}

// ---------- modelos ----------
const VARIANT = '(pro\\s*max|promax|pro|plus|max|mini|air)';

function titleIphone(num, variant) {
  const v = (variant || '').replace(/\s+/g, ' ').replace('promax', 'pro max').trim();
  return ['iPhone', /^\d+e$/.test(num) ? num : num.toUpperCase(), v.replace(/\b\w/g, (c) => c.toUpperCase())].filter(Boolean).join(' ');
}

const ACCESSORIES = [
  [/airpods?\s*pro\s*3/, 'AirPods Pro 3'],
  [/airpods?\s*pro\s*2|airpods?\s*pro/, 'AirPods Pro 2'],
  [/airpods?\s*max/, 'AirPods Max'],
  [/airpods?\s*4\s*(anc|com cancelamento|cancelamento)/, 'AirPods 4 ANC'],
  [/airpods?\s*4/, 'AirPods 4'],
  [/airpods?/, 'AirPods'],
  [/(apple\s*)?watch\s*ultra\s*3/, 'Apple Watch Ultra 3'],
  [/(apple\s*)?watch\s*ultra\s*2/, 'Apple Watch Ultra 2'],
  [/(apple\s*)?watch\s*(series\s*|s)?11/, 'Apple Watch Series 11'],
  [/(apple\s*)?watch\s*(series\s*|s)?10/, 'Apple Watch Series 10'],
  [/(apple\s*)?watch\s*se\s*3/, 'Apple Watch SE 3'],
  [/(apple\s*)?watch\s*se/, 'Apple Watch SE'],
  [/ipad\s*pro/, 'iPad Pro'],
  [/ipad\s*air/, 'iPad Air'],
  [/ipad\s*mini/, 'iPad mini'],
  [/ipad/, 'iPad'],
  [/macbook\s*air/, 'MacBook Air'],
  [/macbook\s*pro/, 'MacBook Pro'],
  [/airtag/, 'AirTag'],
  [/(fonte|carregador)\s*(apple\s*)?(\d{2})\s*w/, (m) => `Carregador Apple ${m[3]}W`],
  [/(fonte|carregador)/, 'Carregador Apple'],
  [/cabo\s*(usb[-\s]?c|tipo[-\s]?c)\s*(x|p\/|para)?\s*lightning/, 'Cabo USB-C/Lightning'],
  [/cabo\s*(usb[-\s]?c|tipo[-\s]?c)/, 'Cabo USB-C'],
  [/magsafe/, 'Carregador MagSafe'],
  [/pencil/, 'Apple Pencil'],
];

function findModel(text) {
  // "iphone 17 pro max", "iph 16e", "ip 15 pro"
  let m = text.match(new RegExp(`\\b(?:iphone|iph|ip)\\s*(1[1-9]e?|se|xr|xs)\\b\\s*${VARIANT}?`));
  if (m) return { name: titleIphone(m[1], m[2]), raw: m[0] };
  // "iphone air"
  m = text.match(/\b(?:iphone|iph)\s*air\b/);
  if (m) return { name: 'iPhone Air', raw: m[0] };
  // sem a palavra "iphone": "17 pro max 256", "16e 128", "15 128gb"
  m = text.match(new RegExp(`(?:^|\\s)(1[1-9]e?)\\s*${VARIANT}?(?=\\s+(?:\\d{2,3}\\s*(?:gb|g)?|1\\s*tb|${VARIANT})\\b)`));
  if (m) return { name: titleIphone(m[1], m[2]), raw: m[0] };
  m = text.match(new RegExp(`(?:^|\\s)(1[1-9])\\s*${VARIANT}\\b`));
  if (m) return { name: titleIphone(m[1], m[2]), raw: m[0] };
  for (const [re, label] of ACCESSORIES) {
    const am = text.match(re);
    if (am) return { name: typeof label === 'function' ? label(am) : label, raw: am[0], accessory: true };
  }
  return null;
}

// ---------- preço ----------
function toNumber(raw) {
  let s = raw.replace(/\s/g, '');
  let k = false;
  if (/k$/.test(s)) { k = true; s = s.slice(0, -1); }
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 8.750,00
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, ''); // 8,750.00
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); // 8750,00
  else if (k && /^\d+[.,]\d+$/.test(s)) s = s.replace(',', '.'); // 8.7k
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return k ? n * 1000 : n;
}

const PRICE_RE = /(r\$\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d+)?\s*k\b|\d{3,6}(?:,\d{1,2})?)/g;

function findPrice(text, consumed) {
  let t = text;
  for (const c of consumed) if (c) t = t.replace(c, ' ');
  const candidates = [];
  for (const m of t.matchAll(PRICE_RE)) {
    const n = toNumber(m[2]);
    if (n == null) continue;
    candidates.push({ value: n, explicit: Boolean(m[1]) });
  }
  const plausible = candidates.filter((c) => c.value >= 50 && c.value <= 60000);
  if (!plausible.length) return null;
  // Preferir o que vem com "R$"; senão, o último número da linha.
  return (plausible.find((c) => c.explicit) || plausible[plausible.length - 1]).value;
}

// ---------- condição ----------
function findCondition(text) {
  if (/\b(seminovo|semi novo|usado|swap)\b/.test(text)) return 'Seminovo';
  if (/\b(vitrine|open ?box)\b/.test(text)) return 'Vitrine';
  if (/\bcpo\b/.test(text)) return 'CPO';
  if (/\b(lacrado|novo|new)\b/.test(text)) return 'Lacrado';
  return null;
}

// ---------- principal ----------
/**
 * @param {string} text texto colado
 * @returns {{ items: Array<{model,capacity,color,price,condition,line,accessory}>, skipped: string[] }}
 */
export function parseSupplierList(text) {
  const items = [];
  const skipped = [];
  const ctx = { model: null, capacity: null, accessory: false, condition: null };

  for (const original of text.split(/\r?\n/)) {
    const line = clean(original);
    if (!line) continue;
    // Linhas de cabeçalho de mensagem copiada do WhatsApp: "[10:32, 05/12/2026] Fulano: ..."
    const body = line.replace(/^\[?\d{1,2}[:h]\d{2}(?:,\s*\d{1,2}\/\d{1,2}\/\d{2,4})?\]?\s*[^:]{0,40}:\s*/, '');

    const model = findModel(body);
    const capacity = findCapacity(body);
    const condition = findCondition(body);

    if (model) {
      ctx.model = model.name;
      ctx.accessory = !!model.accessory;
      ctx.capacity = null; // novo modelo, capacidade reinicia
    }
    let cap = capacity;
    if (!cap && ctx.model && !ctx.accessory) {
      const bare = body.replace(model?.raw || '', ' ').match(BARE_CAPACITY_RE);
      if (bare) cap = { label: `${bare[1]} GB`, raw: bare[0] };
    }
    if (cap) ctx.capacity = cap.label;
    if (condition && model) ctx.condition = condition;

    const price = findPrice(body, [model?.raw, cap?.raw]);

    if (price == null) {
      if (!model && !cap) skipped.push(original.trim());
      continue;
    }
    if (!ctx.model) {
      skipped.push(original.trim());
      continue;
    }

    const colors = findColors(body);
    const base = {
      model: ctx.model,
      capacity: ctx.accessory ? (cap?.label ?? null) : ctx.capacity,
      price,
      condition: condition || ctx.condition,
      accessory: ctx.accessory,
      line: original.trim(),
    };
    if (colors.length === 0) items.push({ ...base, color: null });
    else for (const color of colors) items.push({ ...base, color });
  }

  return { items, skipped };
}

// ---------- formatação ----------
export const brl = (n) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).replace(/\s/g, ' ');

/** Normaliza telefone BR para o formato do wa.me (só dígitos, com 55). */
export function normalizePhone(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d;
}
