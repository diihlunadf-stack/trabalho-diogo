import { useEffect, useRef, useState } from 'react';
import {
  collection, doc, getDoc, limit, onSnapshot, query, serverTimestamp, updateDoc, where, type Timestamp,
} from 'firebase/firestore';
import {
  ALL_ORDER_STATUSES, NEXT_STATUS, STATUS_LABELS, formatBRL, formatOrderNumber, isOrderStatus, onlyDigits,
  type OrderItem, type OrderStatus,
} from '@mercado/shared';
import { db } from './firebase';

interface OrderView {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  listPhoto?: string;
  createdAt?: Timestamp;
}

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    osc.frequency.value = 880;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch { /* som é opcional */ }
}

function OrderCard({ order }: { order: OrderView }) {
  const [code, setCode] = useState('...');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const next = NEXT_STATUS[order.status];

  useEffect(() => {
    getDoc(doc(db, 'orders', order.id, 'secrets', 'delivery'))
      .then((s) => setCode(s.exists() ? String(s.data().code) : '----'))
      .catch(() => setCode('----'));
  }, [order.id]);

  const needsCode = order.status === 'enviado'; // próxima fase = entregue
  const codeOk = !needsCode || typed === code;

  async function advance() {
    if (!next || !codeOk) return;
    setBusy(true);
    setError('');
    try {
      await updateDoc(doc(db, 'orders', order.id), { status: next, updatedAt: serverTimestamp() });
      setTyped('');
    } catch {
      setError('Não foi possível atualizar. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder() {
    if (!window.confirm(`Cancelar o pedido de ${order.customerName}?`)) return;
    setBusy(true);
    setError('');
    try {
      await updateDoc(doc(db, 'orders', order.id), { status: 'cancelado', updatedAt: serverTimestamp() });
    } catch {
      setError('Não foi possível cancelar o pedido.');
    } finally {
      setBusy(false);
    }
  }

  const phoneDigits = onlyDigits(order.customerPhone);

  return (
    <article className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <span className="text-sm font-mono font-bold text-careem-dark">Pedido {formatOrderNumber(order.id)}</span>
          <h2 className="text-2xl font-bold">{order.customerName}</h2>
        </div>
        <span className="px-4 py-1 rounded-full bg-amber-100 text-amber-900 font-bold self-start">{STATUS_LABELS[order.status]}</span>
      </div>
      <p><strong>Telefone:</strong> {phoneDigits}</p>
      <p><strong>Endereço:</strong> {order.deliveryAddress}</p>
      {order.items.length > 0 && (
        <ul className="list-disc pl-6">
          {order.items.map((i) => (
            <li key={i.productId}>{i.quantity}x {i.name} — {formatBRL(i.price * i.quantity)}</li>
          ))}
        </ul>
      )}
      {order.listPhoto && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
          <p className="font-bold text-careem-dark flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
            </svg>
            Foto da lista de compras enviada pelo cliente:
          </p>
          <a href={order.listPhoto} target="_blank" rel="noreferrer" className="inline-block">
            <img src={order.listPhoto} alt="Lista de compras" className="max-h-72 rounded-xl border border-gray-300 shadow-sm" />
          </a>
        </div>
      )}
      <p className="text-xl font-bold">Total a receber na entrega: {formatBRL(order.total)}</p>
      <p className="text-2xl">Código de verificação: <span className="font-mono font-extrabold tracking-widest bg-gray-100 px-3 py-1 rounded">{code}</span></p>

      {next && (
        <div className="space-y-2">
          {needsCode && (
            <label className="block">
              <span className="font-semibold">Código dito pelo cliente na entrega:</span>
              <input
                inputMode="numeric" maxLength={4} value={typed}
                onChange={(e) => setTyped(onlyDigits(e.target.value))}
                className="ml-3 border-2 border-gray-400 rounded-lg p-2 w-28 text-center text-2xl font-mono"
              />
              {typed.length === 4 && !codeOk && <span role="alert" className="ml-3 text-red-700 font-bold">Código não confere</span>}
            </label>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={advance} disabled={busy || !codeOk || (needsCode && typed.length !== 4)}
              className="bg-careem-mint hover:brightness-95 text-careem-deeper text-xl font-extrabold rounded-2xl px-6 py-4 disabled:opacity-50"
            >
              {busy ? 'Salvando...' : `Avançar para: ${STATUS_LABELS[next]}`}
            </button>
            {(order.status === 'aguardando_confirmacao' || order.status === 'preparando') && (
              <button
                onClick={cancelOrder} disabled={busy}
                className="bg-red-100 hover:bg-red-200 text-red-900 text-xl font-bold rounded-2xl px-6 py-4 disabled:opacity-50"
              >
                Cancelar pedido
              </button>
            )}
          </div>
          {error && <p role="alert" className="text-red-700 font-semibold">{error}</p>}
        </div>
      )}
    </article>
  );
}

export default function OrdersBoard({ marketId }: { marketId: string }) {
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const first = useRef(true);

  useEffect(() => {
    const q = query(collection(db, 'orders'), where('marketId', '==', marketId), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        if (!first.current && snap.docChanges().some((c) => c.type === 'added')) beep();
        first.current = false;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderView, 'id'>) }))
          .filter((o) => isOrderStatus(o.status));
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setOrders(list);
      },
      () => setError('Não foi possível carregar os pedidos.'),
    );
  }, [marketId]);

  const active = orders.filter((o) => o.status !== 'entregue' && o.status !== 'cancelado');
  const done = orders.filter((o) => o.status === 'entregue');
  const cancelled = orders.filter((o) => o.status === 'cancelado');

  return (
    <section className="space-y-6">
      {error && <p role="alert" className="text-red-700 font-bold">{error}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {ALL_ORDER_STATUSES.map((st) => {
          const selected = statusFilter === st;
          const isCancelled = st === 'cancelado';
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(selected ? null : st)}
              className={`text-left rounded-3xl p-4 border transition cursor-pointer ${
                selected
                  ? isCancelled
                    ? 'bg-red-50 border-red-700 ring-2 ring-red-700'
                    : 'bg-emerald-50 border-careem-dark ring-2 ring-careem-dark'
                  : 'bg-careem-card border-gray-200 hover:bg-gray-200/70'
              }`}
            >
              <p className="text-sm font-medium text-slate-500">{STATUS_LABELS[st]}</p>
              <p className={`text-4xl font-extrabold mt-1 ${isCancelled ? 'text-red-700' : 'text-careem-dark'}`}>
                {orders.filter((o) => o.status === st).length}
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-3xl p-6 text-white careem-header">
        <span className="inline-block bg-careem-mint text-careem-deeper font-extrabold text-xs px-3 py-1 rounded-lg mb-2">Pagamento na entrega</span>
        <p className="text-xl font-extrabold">Confirme o pedido, separe os itens e valide o código do cliente na entrega.</p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar pedido por nº (#...), nome, telefone ou produto..."
        className="w-full bg-white border-2 border-gray-300 rounded-2xl px-4 py-3 text-lg"
      />

      {search.trim() ? (() => {
        const term = search.trim().toLowerCase();
        const found = orders.filter((o) =>
          formatOrderNumber(o.id).toLowerCase().includes(term)
          || o.customerName.toLowerCase().includes(term)
          || o.customerPhone.includes(term)
          || o.items.some((i) => i.name.toLowerCase().includes(term)),
        );
        return (
          <>
            <h1 className="text-3xl font-extrabold">Resultados da busca ({found.length})</h1>
            {found.length === 0 && <p>Nenhum pedido encontrado para "{search.trim()}".</p>}
            {found.map((o) => <OrderCard key={o.id} order={o} />)}
          </>
        );
      })() : statusFilter ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-extrabold">
              {STATUS_LABELS[statusFilter]} ({orders.filter((o) => o.status === statusFilter).length})
            </h1>
            <button
              type="button"
              onClick={() => setStatusFilter(null)}
              className="bg-gray-200 hover:bg-gray-300 text-slate-800 font-bold rounded-xl px-4 py-2 cursor-pointer"
            >
              Mostrar todos
            </button>
          </div>
          {orders.filter((o) => o.status === statusFilter).length === 0 && (
            <p>Nenhum pedido com este status no momento.</p>
          )}
          {orders.filter((o) => o.status === statusFilter).map((o) => <OrderCard key={o.id} order={o} />)}
        </>
      ) : (
        <>
          <h1 className="text-3xl font-extrabold">Pedidos em andamento ({active.length})</h1>
          {active.length === 0 && <p>Nenhum pedido no momento. Novos pedidos aparecem aqui com um aviso sonoro.</p>}
          {active.map((o) => <OrderCard key={o.id} order={o} />)}
          {done.length > 0 && <h2 className="text-2xl font-bold pt-4">Entregues</h2>}
          {done.map((o) => <OrderCard key={o.id} order={o} />)}
          {cancelled.length > 0 && <h2 className="text-2xl font-bold pt-4 text-red-800">Cancelados</h2>}
          {cancelled.map((o) => <OrderCard key={o.id} order={o} />)}
        </>
      )}
    </section>
  );
}
