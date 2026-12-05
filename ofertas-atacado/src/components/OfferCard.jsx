import { useState } from 'react';
import { Check, Clock, Copy, MessageCircle, Store, Trash2, Trophy } from 'lucide-react';
import { brl } from '../parser.js';
import { copyText, timeAgo, whatsappLink, writeClipboard } from '../lib.js';

export default function OfferCard({ offer, supplier, now, best, diff, onDelete, onToast }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await writeClipboard(copyText(offer));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
    onToast(ok ? 'Copiado! É só colar para o cliente.' : 'Não consegui copiar neste navegador.');
  }

  return (
    <article
      className={`relative flex flex-col rounded-2xl bg-white p-4 shadow-sm transition ${
        best ? 'border-2 border-wine-600 shadow-rose-100' : 'border border-slate-200'
      }`}
    >
      {best && (
        <span className="absolute -top-3 left-4 inline-flex items-center gap-1 rounded-full bg-wine-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white shadow">
          <Trophy size={12} /> Melhor preço
        </span>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock size={12} /> {timeAgo(offer.postedAt, now)}
        </span>
        <button
          onClick={onDelete}
          className="-m-1 rounded-md p-1 text-slate-300 hover:bg-slate-100 hover:text-slate-500"
          aria-label="Remover oferta"
          title="Remover oferta"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <h3 className="mt-1.5 text-base font-extrabold uppercase leading-tight tracking-tight text-slate-900">
        {offer.model}
      </h3>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {offer.capacity && (
          <span className="rounded-md bg-navy-900/5 px-2 py-0.5 text-xs font-semibold text-navy-800">
            {offer.capacity}
          </span>
        )}
        {offer.color && (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
            {offer.color}
          </span>
        )}
        {offer.condition && offer.condition !== 'Lacrado' && (
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
            {offer.condition}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="text-2xl font-black tracking-tight text-navy-900">{brl(offer.price)}</p>
        {!best && diff > 0 && <span className="pb-1 text-xs font-medium text-slate-400">+{brl(diff)} vs melhor</span>}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
          <Store size={14} className="shrink-0" />
          <span className="truncate">{supplier?.name || 'Fornecedor'}</span>
        </span>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95"
            aria-label="Copiar dados do aparelho"
            title="Copiar para enviar ao cliente"
          >
            {copied ? <Check size={18} className="text-emerald-600" /> : <Copy size={18} />}
          </button>
          <a
            href={whatsappLink(offer, supplier)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-800 px-3 text-sm font-semibold text-white hover:bg-navy-700 active:scale-95"
            title={supplier?.phone ? 'Perguntar disponibilidade no WhatsApp' : 'Fornecedor sem número: escolha o contato no WhatsApp'}
          >
            <MessageCircle size={18} /> <span className="hidden sm:inline">Chamar</span>
          </a>
        </div>
      </div>
    </article>
  );
}
