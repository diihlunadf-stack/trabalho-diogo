import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './firebase';

interface MarketDoc {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
  forceOpen?: boolean;
}

interface OrderItemDoc {
  name?: string;
  quantity?: number;
  qty?: number;
  price?: number;
  unit?: string;
}

interface OrderDoc {
  id: string;
  marketId: string;
  marketName?: string;
  customerUid?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  items?: OrderItemDoc[];
  listPhoto?: string;
  status: string;
  total?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface ProductDoc {
  id: string;
  marketId: string;
  available?: boolean;
}

interface AnalyticsEventDoc {
  id: string;
  event: string;
  platform: 'web' | 'mobile';
  path?: string;
  marketId?: string | null;
  sessionId?: string;
  createdAt?: Timestamp | null;
}

type AdminTab = 'overview' | 'orders' | 'markets' | 'customers' | 'usage' | 'health';
type PeriodFilter = 'today' | '7d' | '30d' | 'all';

const STATUS_LABELS: Record<string, string> = {
  aguardando_confirmacao: 'Aguardando confirmação',
  confirmado: 'Confirmado',
  em_preparo: 'Em preparo',
  saiu_para_entrega: 'Saiu para entrega',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

const OPEN_STATUSES = new Set([
  'aguardando_confirmacao',
  'confirmado',
  'em_preparo',
  'saiu_para_entrega',
]);

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateTime(ts?: Timestamp | null): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function AdminLogin({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setError('E-mail ou senha inválidos.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 gap-6">
      <div className="bg-white rounded-3xl px-6 py-3 shadow-lg">
        <img src="/logo.png" alt="CompraFácil 60+" className="h-14 w-auto" />
      </div>
      <form onSubmit={handleSubmit} className="bg-white rounded-3xl shadow-xl p-8 w-full max-w-md space-y-5">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">Painel de Acompanhamento</h1>
        </div>
        <label className="block">
          <span className="font-semibold text-slate-700">E-mail</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full border-2 border-slate-300 rounded-lg p-3"
          />
        </label>
        <label className="block">
          <span className="font-semibold text-slate-700">Senha</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full border-2 border-slate-300 rounded-lg p-3"
          />
        </label>
        {error && <p role="alert" className="text-red-700 font-semibold text-sm">{error}</p>}
        <button
          disabled={busy}
          className="w-full bg-slate-900 hover:bg-slate-800 text-white text-lg font-bold rounded-xl py-3.5 disabled:opacity-60 cursor-pointer"
        >
          {busy ? 'Entrando...' : 'Entrar como Admin'}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="w-full text-slate-500 text-sm font-semibold hover:underline cursor-pointer"
        >
          ← Voltar para a página inicial
        </button>
      </form>
    </main>
  );
}

export default function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [markets, setMarkets] = useState<MarketDoc[]>([]);
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [products, setProducts] = useState<ProductDoc[]>([]);
  const [events, setEvents] = useState<AnalyticsEventDoc[]>([]);
  const [marketFilter, setMarketFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderDoc | null>(null);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAdmin(undefined);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'admins', user.uid))
      .then((snap) => setIsAdmin(snap.exists()))
      .catch(() => setIsAdmin(false));
  }, [user]);

  useEffect(() => {
    if (!isAdmin) return;
    const unsubMarkets = onSnapshot(collection(db, 'markets'), (snap) => {
      setMarkets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketDoc, 'id'>) })));
    });
    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(500)),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderDoc, 'id'>) })));
      },
    );
    const unsubProducts = onSnapshot(collection(db, 'products'), (snap) => {
      setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductDoc, 'id'>) })));
    });
    const unsubEvents = onSnapshot(
      query(collection(db, 'analytics_events'), orderBy('createdAt', 'desc'), limit(500)),
      (snap) => {
        setEvents(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnalyticsEventDoc, 'id'>) })));
      },
    );

    return () => {
      unsubMarkets();
      unsubOrders();
      unsubProducts();
      unsubEvents();
    };
  }, [isAdmin]);

  const marketMap = useMemo(() => {
    const map = new Map<string, MarketDoc>();
    markets.forEach((m) => map.set(m.id, m));
    return map;
  }, [markets]);

  const periodStartMs = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (periodFilter === 'today') return startOfToday;
    if (periodFilter === '7d') return startOfToday - 6 * 24 * 60 * 60 * 1000;
    if (periodFilter === '30d') return startOfToday - 29 * 24 * 60 * 60 * 1000;
    return 0;
  }, [periodFilter]);

  const periodOrders = useMemo(() => {
    if (periodStartMs === 0) return orders;
    return orders.filter((o) => (o.createdAt?.toMillis() ?? 0) >= periodStartMs);
  }, [orders, periodStartMs]);

  const periodEvents = useMemo(() => {
    if (periodStartMs === 0) return events;
    return events.filter((e) => (e.createdAt?.toMillis() ?? 0) >= periodStartMs);
  }, [events, periodStartMs]);

  const stats = useMemo(() => {
    const openOrders = periodOrders.filter((o) => OPEN_STATUSES.has(o.status));
    const pendingOrders = periodOrders.filter((o) => o.status === 'aguardando_confirmacao');
    const totalRevenue = periodOrders
      .filter((o) => o.status !== 'cancelado')
      .reduce((acc, o) => acc + (Number(o.total) || 0), 0);
    const activeMarkets = markets.filter((m) => m.isActive !== false).length;
    const availableProducts = products.filter((p) => p.available !== false).length;

    const webEvents = periodEvents.filter((e) => e.platform === 'web').length;
    const mobileEvents = periodEvents.filter((e) => e.platform === 'mobile').length;
    const uniqueSessions = new Set(periodEvents.map((e) => e.sessionId).filter(Boolean)).size;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;

    const ordersToday = orders.filter((o) => (o.createdAt?.toMillis() ?? 0) >= startOfToday).length;
    const ordersLast7d = orders.filter((o) => (o.createdAt?.toMillis() ?? 0) >= sevenDaysAgo).length;
    const validOrders = periodOrders.filter((o) => o.status !== 'cancelado');
    const avgTicket = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
    const deliveredCount = periodOrders.filter((o) => o.status === 'entregue').length;
    const canceledCount = periodOrders.filter((o) => o.status === 'cancelado').length;
    const completionRate = periodOrders.length > 0 ? Math.round((deliveredCount / periodOrders.length) * 100) : 0;

    return {
      openOrders,
      pendingOrders,
      totalRevenue,
      activeMarkets,
      availableProducts,
      webEvents,
      mobileEvents,
      uniqueSessions,
      ordersToday,
      ordersLast7d,
      avgTicket,
      deliveredCount,
      canceledCount,
      completionRate,
    };
  }, [periodOrders, periodEvents, orders, markets, products]);

  const dailyOrdersChart = useMemo(() => {
    const days: { key: string; label: string; count: number; revenue: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      days.push({ key, label, count: 0, revenue: 0 });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const o of orders) {
      if (!o.createdAt) continue;
      const d = o.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = map.get(key);
      if (bucket) {
        bucket.count += 1;
        if (o.status !== 'cancelado') bucket.revenue += Number(o.total) || 0;
      }
    }
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    return { days, maxCount };
  }, [orders]);

  const peakHoursChart = useMemo(() => {
    const buckets = [
      { label: 'Madrugada (00h–05h)', count: 0 },
      { label: 'Manhã (06h–11h)', count: 0 },
      { label: 'Tarde (12h–17h)', count: 0 },
      { label: 'Noite (18h–23h)', count: 0 },
    ];
    for (const o of orders) {
      if (!o.createdAt) continue;
      const h = o.createdAt.toDate().getHours();
      if (h < 6) buckets[0].count += 1;
      else if (h < 12) buckets[1].count += 1;
      else if (h < 18) buckets[2].count += 1;
      else buckets[3].count += 1;
    }
    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    return { buckets, maxCount };
  }, [orders]);

  const dailyUsageChart = useMemo(() => {
    const days: { key: string; label: string; web: number; mobile: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      days.push({ key, label, web: 0, mobile: 0 });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const ev of events) {
      if (!ev.createdAt) continue;
      const d = ev.createdAt.toDate();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = map.get(key);
      if (bucket) {
        if (ev.platform === 'mobile') bucket.mobile += 1;
        else bucket.web += 1;
      }
    }
    const maxTotal = Math.max(1, ...days.map((d) => d.web + d.mobile));
    return { days, maxTotal };
  }, [events]);

  const marketBreakdown = useMemo(() => {
    return markets.map((m) => {
      const mOrders = orders.filter((o) => o.marketId === m.id);
      const mOpen = mOrders.filter((o) => OPEN_STATUSES.has(o.status));
      const mRevenue = mOrders
        .filter((o) => o.status !== 'cancelado')
        .reduce((acc, o) => acc + (Number(o.total) || 0), 0);
      const mProducts = products.filter((p) => p.marketId === m.id).length;
      return {
        ...m,
        totalOrders: mOrders.length,
        openOrders: mOpen.length,
        revenue: mRevenue,
        productCount: mProducts,
      };
    }).sort((a, b) => b.openOrders - a.openOrders || b.totalOrders - a.totalOrders);
  }, [markets, orders, products]);

  const filteredOrders = useMemo(() => {
    return periodOrders.filter((o) => {
      if (marketFilter !== 'all' && o.marketId !== marketFilter) return false;
      if (statusFilter === 'open') return OPEN_STATUSES.has(o.status);
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      return true;
    });
  }, [periodOrders, marketFilter, statusFilter]);

  const customersBreakdown = useMemo(() => {
    const map = new Map<string, {
      key: string;
      name: string;
      phone: string;
      orderCount: number;
      totalSpent: number;
      lastOrderAt: Timestamp | null;
    }>();
    for (const o of periodOrders) {
      const key = o.customerUid || o.customerPhone || o.customerName || o.id;
      const cur = map.get(key) ?? {
        key,
        name: o.customerName || 'Cliente',
        phone: o.customerPhone || '—',
        orderCount: 0,
        totalSpent: 0,
        lastOrderAt: o.createdAt ?? null,
      };
      cur.orderCount += 1;
      if (o.status !== 'cancelado') cur.totalSpent += Number(o.total) || 0;
      if (o.createdAt && (!cur.lastOrderAt || o.createdAt.toMillis() > cur.lastOrderAt.toMillis())) {
        cur.lastOrderAt = o.createdAt;
      }
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.orderCount - a.orderCount || b.totalSpent - a.totalSpent);
  }, [periodOrders]);

  const slaAlerts = useMemo(() => {
    const nowMs = Date.now();
    const stalePending = orders.filter((o) => {
      if (o.status !== 'aguardando_confirmacao' || !o.createdAt) return false;
      return nowMs - o.createdAt.toMillis() > 15 * 60 * 1000;
    });
    const emptyMarkets = markets.filter((m) => !products.some((p) => p.marketId === m.id));
    return { stalePending, emptyMarkets };
  }, [orders, markets, products]);

  const avgResponseMinutes = useMemo(() => {
    const diffs: number[] = [];
    for (const o of periodOrders) {
      if (!o.createdAt || !o.updatedAt) continue;
      const diffMin = (o.updatedAt.toMillis() - o.createdAt.toMillis()) / 60000;
      if (diffMin > 0 && diffMin < 24 * 60) diffs.push(diffMin);
    }
    if (diffs.length === 0) return 0;
    return Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length);
  }, [periodOrders]);

  const eventBreakdown = useMemo(() => {
    const counts = new Map<string, { event: string; web: number; mobile: number }>();
    for (const ev of events) {
      const cur = counts.get(ev.event) ?? { event: ev.event, web: 0, mobile: 0 };
      if (ev.platform === 'mobile') cur.mobile += 1;
      else cur.web += 1;
      counts.set(ev.event, cur);
    }
    return Array.from(counts.values()).sort((a, b) => (b.web + b.mobile) - (a.web + a.mobile));
  }, [events]);

  function exportOrdersCsv() {
    const header = ['ID', 'Mercado', 'Cliente', 'Status', 'Total', 'Criado em'];
    const rows = filteredOrders.map((o) => [
      o.id,
      o.marketName || marketMap.get(o.marketId)?.name || o.marketId,
      o.customerName || '',
      STATUS_LABELS[o.status] || o.status,
      String(o.total ?? 0),
      formatDateTime(o.createdAt),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pedidos-admin-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!firebaseConfigured) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <p className="text-red-700 font-semibold">Firebase não configurado.</p>
      </main>
    );
  }

  if (user === undefined || (user && isAdmin === undefined)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600 text-lg font-medium">Carregando painel administrativo...</p>
      </main>
    );
  }

  if (!user) {
    return <AdminLogin onBack={onBack} />;
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-lg w-full space-y-4 text-center">
          <h1 className="text-2xl font-bold text-slate-900">Acesso restrito</h1>
          <p className="text-slate-600">
            Esta conta não possui permissão de administrador para acessar <code>/admin</code>.
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 break-all">
            UID: <strong>{user.uid}</strong>
          </div>
          <div className="flex gap-3 justify-center pt-2">
            <button
              onClick={() => signOut(auth)}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
            >
              Sair
            </button>
            <button
              onClick={onBack}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
            >
              Voltar ao site
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-slate-900 text-white px-6 py-4 shadow">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="bg-emerald-500 text-slate-950 text-xs font-extrabold px-2.5 py-1 rounded-md uppercase">
              Admin
            </span>
            <div>
              <h1 className="text-xl font-bold leading-tight">CompraFácil 60+ — Painel Global</h1>
              <p className="text-xs text-slate-300">Monitoramento de mercados, pedidos e uso</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {([
              ['overview', 'Visão Geral'],
              ['orders', `Pedidos (${stats.openOrders.length} abertos)`],
              ['markets', `Mercados (${markets.length})`],
              ['customers', `Clientes (${customersBreakdown.length})`],
              ['usage', 'Uso Site & App'],
              ['health', `Saúde (${slaAlerts.stalePending.length + slaAlerts.emptyMarkets.length})`],
            ] as [AdminTab, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-3.5 py-2 rounded-lg text-sm font-semibold cursor-pointer transition ${
                  tab === key ? 'bg-white text-slate-900' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => signOut(auth)}
              className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl px-4 py-3 shadow-sm border border-slate-200">
          <span className="text-sm font-semibold text-slate-600">Período dos indicadores:</span>
          <div className="flex flex-wrap gap-2">
            {([
              ['today', 'Hoje'],
              ['7d', '7 dias'],
              ['30d', '30 dias'],
              ['all', 'Tudo'],
            ] as [PeriodFilter, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriodFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  periodFilter === key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {(slaAlerts.stalePending.length > 0 || slaAlerts.emptyMarkets.length > 0) && tab === 'overview' && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-amber-900">
              <strong>Alertas de SLA:</strong>{' '}
              {slaAlerts.stalePending.length > 0 && (
                <span>{slaAlerts.stalePending.length} pedido(s) aguardando confirmação há mais de 15 min. </span>
              )}
              {slaAlerts.emptyMarkets.length > 0 && (
                <span>{slaAlerts.emptyMarkets.length} mercado(s) sem produtos cadastrados.</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setTab('health')}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
            >
              Ver detalhes
            </button>
          </div>
        )}

        {tab === 'overview' && (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500 font-medium">Pedidos em aberto</p>
                <p className="text-3xl font-extrabold text-amber-600 mt-1">{stats.openOrders.length}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {stats.pendingOrders.length} aguardando confirmação
                </p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500 font-medium">Movimentação de pedidos</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{stats.ordersToday} hoje</p>
                <p className="text-xs text-slate-500 mt-1">
                  {stats.ordersLast7d} nos últimos 7 dias · {orders.length} total
                </p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500 font-medium">Volume & Ticket médio</p>
                <p className="text-3xl font-extrabold text-emerald-700 mt-1">
                  {formatCurrency(stats.totalRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Ticket médio: {formatCurrency(stats.avgTicket)}
                </p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500 font-medium">Uso (Site / App)</p>
                <p className="text-3xl font-extrabold text-indigo-700 mt-1">{events.length}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Web: {stats.webEvents} · App: {stats.mobileEvents} · {stats.uniqueSessions} sessões
                </p>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 lg:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold">Pedidos por dia (últimos 7 dias)</h2>
                  <span className="text-xs text-slate-500 font-medium">
                    Conclusão: {stats.completionRate}%
                  </span>
                </div>
                <div className="flex items-end gap-3 h-44 pt-4">
                  {dailyOrdersChart.days.map((d) => {
                    const heightPct = Math.round((d.count / dailyOrdersChart.maxCount) * 100);
                    return (
                      <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-xs font-bold text-slate-700">{d.count}</span>
                        <div className="w-full max-w-10 bg-slate-100 rounded-t-lg h-28 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-emerald-600 rounded-t-lg transition-all"
                            style={{ height: `${d.count > 0 ? Math.max(8, heightPct) : 0}%` }}
                            title={`${d.label}: ${d.count} pedidos (${formatCurrency(d.revenue)})`}
                          />
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
                <h2 className="text-lg font-bold">Horários de pico</h2>
                <div className="space-y-3">
                  {peakHoursChart.buckets.map((b) => {
                    const widthPct = Math.round((b.count / peakHoursChart.maxCount) * 100);
                    return (
                      <div key={b.label} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold text-slate-700">
                          <span>{b.label}</span>
                          <span>{b.count}</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                          <div
                            className="bg-indigo-600 h-full rounded-full transition-all"
                            style={{ width: `${b.count > 0 ? Math.max(6, widthPct) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-600 mb-2">Distribuição de status</p>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
                    {orders.length > 0 && (
                      <>
                        <div
                          className="bg-emerald-500 h-full"
                          style={{ width: `${(stats.deliveredCount / orders.length) * 100}%` }}
                          title={`Entregues: ${stats.deliveredCount}`}
                        />
                        <div
                          className="bg-amber-500 h-full"
                          style={{ width: `${(stats.openOrders.length / orders.length) * 100}%` }}
                          title={`Em aberto: ${stats.openOrders.length}`}
                        />
                        <div
                          className="bg-red-500 h-full"
                          style={{ width: `${(stats.canceledCount / orders.length) * 100}%` }}
                          title={`Cancelados: ${stats.canceledCount}`}
                        />
                      </>
                    )}
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1.5">
                    <span>Entregues: {stats.deliveredCount}</span>
                    <span>Abertos: {stats.openOrders.length}</span>
                    <span>Cancelados: {stats.canceledCount}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <h2 className="text-lg font-bold mb-4">Pedidos abertos por mercado</h2>
                {marketBreakdown.length === 0 ? (
                  <p className="text-sm text-slate-500">Nenhum mercado cadastrado.</p>
                ) : (
                  <div className="space-y-3">
                    {marketBreakdown.slice(0, 8).map((m) => (
                      <div key={m.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div>
                          <p className="font-semibold text-slate-900">{m.name}</p>
                          <p className="text-xs text-slate-500">
                            {m.productCount} produtos · {m.totalOrders} pedidos totais
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                          {m.openOrders} abertos
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <h2 className="text-lg font-bold mb-4">Últimos pedidos em aberto</h2>
                {stats.openOrders.length === 0 ? (
                  <p className="text-sm text-slate-500">Nenhum pedido em aberto no momento.</p>
                ) : (
                  <div className="space-y-3">
                    {stats.openOrders.slice(0, 8).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="w-full text-left flex items-center justify-between border-b border-slate-100 pb-2 hover:bg-slate-50 rounded-lg px-2 py-1 transition cursor-pointer"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {o.marketName || marketMap.get(o.marketId)?.name || 'Mercado'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {o.customerName || 'Cliente'} · {formatDateTime(o.createdAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-sm">{formatCurrency(Number(o.total) || 0)}</p>
                          <p className="text-xs text-amber-700 font-semibold">
                            {STATUS_LABELS[o.status] || o.status}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {tab === 'orders' && (
          <section className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Mapeamento de Pedidos</h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={marketFilter}
                  onChange={(e) => setMarketFilter(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="all">Todos os mercados</option>
                  {markets.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="open">Apenas em aberto</option>
                  <option value="all">Todos os status</option>
                  {Object.entries(STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
                <button
                  onClick={exportOrdersCsv}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold cursor-pointer"
                >
                  Exportar CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
                  <tr>
                    <th className="px-3 py-2.5">Mercado</th>
                    <th className="px-3 py-2.5">Cliente</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Total</th>
                    <th className="px-3 py-2.5">Criado em</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => setSelectedOrder(o)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="px-3 py-2.5 font-semibold">
                        {o.marketName || marketMap.get(o.marketId)?.name || o.marketId}
                      </td>
                      <td className="px-3 py-2.5">{o.customerName || '—'}</td>
                      <td className="px-3 py-2.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800">
                          {STATUS_LABELS[o.status] || o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{formatCurrency(Number(o.total) || 0)}</td>
                      <td className="px-3 py-2.5 text-slate-500">{formatDateTime(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredOrders.length === 0 && (
                <p className="text-center text-slate-500 py-8">Nenhum pedido encontrado para os filtros selecionados.</p>
              )}
            </div>
          </section>
        )}

        {tab === 'markets' && (
          <section className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold mb-4">Mercados na Plataforma</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
                  <tr>
                    <th className="px-3 py-2.5">Mercado</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Produtos</th>
                    <th className="px-3 py-2.5">Pedidos abertos</th>
                    <th className="px-3 py-2.5">Total pedidos</th>
                    <th className="px-3 py-2.5">Faturamento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {marketBreakdown.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <p className="font-semibold">{m.name}</p>
                        <p className="text-xs text-slate-500">{m.address || 'Sem endereço'}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            m.isActive === false ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {m.isActive === false ? 'Inativo' : 'Ativo'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">{m.productCount}</td>
                      <td className="px-3 py-2.5 font-bold text-amber-700">{m.openOrders}</td>
                      <td className="px-3 py-2.5">{m.totalOrders}</td>
                      <td className="px-3 py-2.5 font-semibold">{formatCurrency(m.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'usage' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Eventos no Site (Web)</p>
                <p className="text-3xl font-extrabold text-indigo-700 mt-1">{stats.webEvents}</p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Eventos no Aplicativo (Mobile)</p>
                <p className="text-3xl font-extrabold text-emerald-700 mt-1">{stats.mobileEvents}</p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Sessões únicas registradas</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{stats.uniqueSessions}</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">Movimentação diária (Site vs. App — últimos 7 dias)</h2>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-600 inline-block" /> Web</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> App</span>
                </div>
              </div>
              <div className="flex items-end gap-3 h-40 pt-4">
                {dailyUsageChart.days.map((d) => {
                  const total = d.web + d.mobile;
                  const heightPct = Math.round((total / dailyUsageChart.maxTotal) * 100);
                  const webPct = total > 0 ? (d.web / total) * 100 : 0;
                  const mobilePct = total > 0 ? (d.mobile / total) * 100 : 0;
                  return (
                    <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-xs font-bold text-slate-700">{total}</span>
                      <div className="w-full max-w-10 bg-slate-100 rounded-t-lg h-24 flex flex-col justify-end overflow-hidden">
                        <div
                          className="w-full flex flex-col justify-end"
                          style={{ height: `${total > 0 ? Math.max(8, heightPct) : 0}%` }}
                          title={`${d.label}: Web ${d.web} · App ${d.mobile}`}
                        >
                          <div className="bg-emerald-500 w-full" style={{ height: `${mobilePct}%` }} />
                          <div className="bg-indigo-600 w-full" style={{ height: `${webPct}%` }} />
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
              <h2 className="text-lg font-bold mb-4">Eventos por tipo (Site vs. App)</h2>
              {eventBreakdown.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum evento registrado ainda.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
                      <tr>
                        <th className="px-3 py-2.5">Evento</th>
                        <th className="px-3 py-2.5">Web</th>
                        <th className="px-3 py-2.5">Mobile</th>
                        <th className="px-3 py-2.5">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {eventBreakdown.map((row) => (
                        <tr key={row.event}>
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold">{row.event}</td>
                          <td className="px-3 py-2.5">{row.web}</td>
                          <td className="px-3 py-2.5">{row.mobile}</td>
                          <td className="px-3 py-2.5 font-bold">{row.web + row.mobile}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tab === 'customers' && (
          <section className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold mb-4">Clientes ({customersBreakdown.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
                  <tr>
                    <th className="px-3 py-2.5">Cliente</th>
                    <th className="px-3 py-2.5">Telefone</th>
                    <th className="px-3 py-2.5">Pedidos</th>
                    <th className="px-3 py-2.5">Total gasto</th>
                    <th className="px-3 py-2.5">Último pedido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customersBreakdown.map((c) => (
                    <tr key={c.key} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold">{c.name}</td>
                      <td className="px-3 py-2.5">{c.phone}</td>
                      <td className="px-3 py-2.5 font-bold">{c.orderCount}</td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-700">
                        {formatCurrency(c.totalSpent)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">{formatDateTime(c.lastOrderAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {customersBreakdown.length === 0 && (
                <p className="text-center text-slate-500 py-8">Nenhum cliente encontrado no período.</p>
              )}
            </div>
          </section>
        )}

        {tab === 'health' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Tempo médio de atualização</p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">{avgResponseMinutes} min</p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Pedidos parados (&gt; 15 min)</p>
                <p className="text-3xl font-extrabold text-amber-600 mt-1">{slaAlerts.stalePending.length}</p>
              </div>
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <p className="text-sm text-slate-500">Mercados sem catálogo</p>
                <p className="text-3xl font-extrabold text-red-600 mt-1">{slaAlerts.emptyMarkets.length}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <h2 className="text-lg font-bold mb-3">Pedidos aguardando confirmação (&gt; 15 min)</h2>
                {slaAlerts.stalePending.length === 0 ? (
                  <p className="text-sm text-emerald-700 font-medium">Nenhum pedido atrasado no momento.</p>
                ) : (
                  <div className="space-y-2">
                    {slaAlerts.stalePending.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="w-full text-left flex items-center justify-between border-b border-slate-100 pb-2 hover:bg-slate-50 rounded-lg px-2 py-1 cursor-pointer"
                      >
                        <div>
                          <p className="font-semibold text-sm">
                            {o.marketName || marketMap.get(o.marketId)?.name || 'Mercado'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {o.customerName || 'Cliente'} · {formatDateTime(o.createdAt)}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-amber-700">Ver pedido</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <h2 className="text-lg font-bold mb-3">Mercados sem produtos</h2>
                {slaAlerts.emptyMarkets.length === 0 ? (
                  <p className="text-sm text-emerald-700 font-medium">Todos os mercados possuem produtos.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {slaAlerts.emptyMarkets.map((m) => (
                      <li key={m.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="font-semibold">{m.name}</span>
                        <span className="text-xs text-slate-500">{m.phone || 'Sem telefone'}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Pedido #{selectedOrder.id.slice(0, 8)}
                </span>
                <h3 className="text-xl font-bold text-slate-900">
                  {selectedOrder.marketName || marketMap.get(selectedOrder.marketId)?.name || 'Mercado'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
              >
                Fechar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 rounded-xl p-4">
              <div>
                <p className="text-xs text-slate-500">Cliente</p>
                <p className="font-semibold text-slate-900">{selectedOrder.customerName || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Telefone</p>
                <p className="font-semibold text-slate-900">{selectedOrder.customerPhone || '—'}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Endereço de entrega</p>
                <p className="font-semibold text-slate-900">{selectedOrder.deliveryAddress || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <p className="font-semibold text-amber-700">
                  {STATUS_LABELS[selectedOrder.status] || selectedOrder.status}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Criado em / Atualizado</p>
                <p className="font-semibold text-slate-700">
                  {formatDateTime(selectedOrder.createdAt)} · {formatDateTime(selectedOrder.updatedAt)}
                </p>
              </div>
            </div>

            {selectedOrder.listPhoto && (
              <div className="space-y-2">
                <p className="text-sm font-bold text-slate-800">Foto da lista enviada</p>
                <img
                  src={selectedOrder.listPhoto}
                  alt="Lista do pedido"
                  className="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
            )}

            <div className="space-y-2">
              <p className="text-sm font-bold text-slate-800">
                Itens ({selectedOrder.items?.length ?? 0})
              </p>
              {selectedOrder.items && selectedOrder.items.length > 0 ? (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-sm">
                  {selectedOrder.items.map((item, idx) => {
                    const qty = item.quantity ?? item.qty ?? 1;
                    const price = Number(item.price) || 0;
                    return (
                      <li key={idx} className="flex items-center justify-between px-3 py-2 bg-white">
                        <span>
                          <strong>{qty}x</strong> {item.name || 'Produto'}
                        </span>
                        <span className="font-semibold text-slate-700">
                          {formatCurrency(price * qty)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">Nenhum item de catálogo (pedido por foto da lista).</p>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="text-sm font-semibold text-slate-600">Total do pedido</span>
              <span className="text-xl font-extrabold text-emerald-700">
                {formatCurrency(Number(selectedOrder.total) || 0)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
