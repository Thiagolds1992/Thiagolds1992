import { useMemo, useState } from 'react';
import { ArrowLeft, ClipboardPaste, ShieldCheck, Trash2, X } from 'lucide-react';
import { brl, normalizePhone, parseSupplierList } from '../parser.js';
import { uid } from '../lib.js';

const EXAMPLE = `*LISTA ATUALIZADA* 🍎
*IPHONE 17 PRO MAX 256GB*
⚫ Titânio Preto 8.690
🟠 Laranja 8.790
512GB
🔵 Azul profundo 10.190

17 pro 256 prata/laranja 7550
iPhone 16e 128gb branco R$ 3.550,00
AirPods Pro 3 1.820
Fonte 20W 105`;

export default function ImportModal({ suppliers, onClose, onImport }) {
  const [step, setStep] = useState('paste');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || 'new');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [text, setText] = useState('');
  const [replace, setReplace] = useState(true);
  const [rows, setRows] = useState([]);
  const [skipped, setSkipped] = useState([]);
  const [error, setError] = useState('');

  const isNew = supplierId === 'new';

  async function pasteFromClipboard() {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      setError('Seu navegador bloqueou a leitura. Toque na caixa e use "Colar".');
    }
  }

  function parse() {
    setError('');
    if (isNew && !newName.trim()) return setError('Informe o nome do fornecedor.');
    if (!text.trim()) return setError('Cole a lista recebida do fornecedor.');
    const { items, skipped } = parseSupplierList(text);
    if (!items.length) return setError('Não encontrei nenhum aparelho com preço nesse texto.');
    setRows(items.map((it) => ({ ...it, key: uid(), include: true })));
    setSkipped(skipped);
    setStep('review');
  }

  function update(key, patch) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const selected = useMemo(() => rows.filter((r) => r.include && r.model && r.price > 0), [rows]);

  function confirm() {
    const supplier = isNew
      ? { id: uid(), name: newName.trim().toUpperCase(), phone: normalizePhone(newPhone) }
      : suppliers.find((s) => s.id === supplierId);
    const now = Date.now();
    const offers = selected.map((r, i) => ({
      id: uid(),
      supplierId: supplier.id,
      model: r.model.trim(),
      capacity: r.capacity?.trim() || null,
      color: r.color?.trim() || null,
      condition: r.condition || null,
      price: Number(r.price),
      postedAt: now - i, // mantém a ordem da lista em "Mais recente"
    }));
    onImport({ supplier, isNew, offers, replace });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          {step === 'review' && (
            <button onClick={() => setStep('paste')} className="-ml-2 rounded-lg p-1.5 hover:bg-slate-100" aria-label="Voltar">
              <ArrowLeft size={20} />
            </button>
          )}
          <h2 className="flex-1 text-lg font-bold text-navy-900">
            {step === 'paste' ? 'Importar lista do WhatsApp' : `Conferir ${rows.length} itens encontrados`}
          </h2>
          <button onClick={onClose} className="-mr-2 rounded-lg p-1.5 hover:bg-slate-100" aria-label="Fechar">
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === 'paste' ? (
            <div className="space-y-4">
              <p className="flex gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                <span>
                  Seguro para seu WhatsApp: você copia a mensagem no grupo e cola aqui. O app não se conecta ao seu
                  número, não lê grupos e não envia nada sozinho.
                </span>
              </p>

              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Fornecedor</span>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="new">+ Novo fornecedor…</option>
                </select>
              </label>

              {isNew && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nome (ex: MICKEY 2809)"
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-navy-700 focus:outline-none"
                  />
                  <input
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    inputMode="tel"
                    placeholder="WhatsApp (ex: 11 98765-4321)"
                    className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-navy-700 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-700">Texto da lista</span>
                  <div className="flex gap-3 text-xs font-semibold">
                    <button onClick={() => setText(EXAMPLE)} className="text-slate-500 hover:underline">
                      Usar exemplo
                    </button>
                    <button onClick={pasteFromClipboard} className="inline-flex items-center gap-1 text-navy-700 hover:underline">
                      <ClipboardPaste size={14} /> Colar
                    </button>
                  </div>
                </div>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={10}
                  placeholder={'Cole aqui a lista do fornecedor, do jeito que veio.\n\nEx:\n*IPHONE 17 PRO MAX 256GB*\nPreto 8.750\nLaranja 8.890'}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="h-4 w-4 accent-navy-800" />
                Substituir a lista anterior deste fornecedor
              </label>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Confira e corrija o que precisar antes de adicionar.</p>
              {rows.map((r) => (
                <div
                  key={r.key}
                  className={`rounded-xl border p-2.5 ${r.include ? 'border-slate-200' : 'border-dashed border-slate-200 opacity-50'}`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={r.include}
                      onChange={(e) => update(r.key, { include: e.target.checked })}
                      className="h-4 w-4 shrink-0 accent-navy-800"
                    />
                    <input
                      value={r.model}
                      onChange={(e) => update(r.key, { model: e.target.value })}
                      className="min-w-0 flex-1 rounded-lg border border-transparent px-1.5 py-1 text-sm font-bold uppercase hover:border-slate-200 focus:border-navy-700 focus:outline-none"
                    />
                    <div className="flex items-center rounded-lg border border-slate-200 px-1.5">
                      <span className="text-xs text-slate-400">R$</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={r.price}
                        onChange={(e) => update(r.key, { price: e.target.value })}
                        className="w-20 px-1 py-1 text-right text-sm font-bold text-navy-900 focus:outline-none"
                      />
                    </div>
                    <button
                      onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                      className="rounded-md p-1 text-slate-300 hover:text-rose-600"
                      aria-label="Remover item"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="mt-1.5 flex gap-2 pl-6">
                    <input
                      value={r.capacity || ''}
                      onChange={(e) => update(r.key, { capacity: e.target.value })}
                      placeholder="Capacidade"
                      className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs focus:border-navy-700 focus:outline-none"
                    />
                    <input
                      value={r.color || ''}
                      onChange={(e) => update(r.key, { color: e.target.value })}
                      placeholder="Cor"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs focus:border-navy-700 focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 truncate pl-6 font-mono text-[11px] text-slate-400" title={r.line}>
                    “{r.line}”
                  </p>
                </div>
              ))}
              {skipped.length > 0 && (
                <details className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                  <summary className="cursor-pointer font-semibold">{skipped.length} linhas ignoradas (sem produto ou preço)</summary>
                  <ul className="mt-2 space-y-0.5 font-mono">
                    {skipped.map((s, i) => (
                      <li key={i} className="truncate">{s}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        </div>

        <footer className="border-t border-slate-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {step === 'paste' ? (
            <button onClick={parse} className="w-full rounded-xl bg-navy-800 py-3 font-semibold text-white hover:bg-navy-700">
              Ler lista
            </button>
          ) : (
            <button
              onClick={confirm}
              disabled={!selected.length}
              className="w-full rounded-xl bg-navy-800 py-3 font-semibold text-white hover:bg-navy-700 disabled:opacity-40"
            >
              Adicionar {selected.length} {selected.length === 1 ? 'oferta' : 'ofertas'}
              {selected.length > 0 && ` · a partir de ${brl(Math.min(...selected.map((r) => Number(r.price))))}`}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
