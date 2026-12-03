import { useEffect, useRef, useState } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './firebase';
import OrdersBoard from './OrdersBoard';
import ProductsAdmin from './ProductsAdmin';
import MarketProfile from './MarketProfile';
import MarketHome from './MarketHome';
import LandingPage from './LandingPage';
import AdminDashboard from './AdminDashboard';
import { trackWebEvent } from './analytics';

type Tab = 'home' | 'pedidos' | 'produtos' | 'perfil';

function Login({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [marketName, setMarketName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        if (marketName.trim().length < 2) {
          setError('Informe o nome do mercado.');
          setBusy(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await setDoc(doc(db, 'markets', cred.user.uid), {
          name: marketName.trim(),
          address: '',
          phone: '',
          logoUrl: '',
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      setError(mode === 'login' ? 'E-mail ou senha incorretos.' : 'Não foi possível cadastrar. Verifique o e-mail e use senha com 6+ caracteres.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-careem-dark flex flex-col items-center justify-center p-4 gap-6">
      <div className="bg-white rounded-3xl px-6 py-3 shadow-lg">
        <img src="/logo.png" alt="CompraFácil 60+" className="h-16 w-auto" />
      </div>
      <form onSubmit={submit} className="bg-white rounded-3xl shadow-lg p-8 w-full max-w-md space-y-5">
        <h1 className="text-2xl font-bold text-center">{mode === 'login' ? 'Login' : 'Cadastrar mercado'}</h1>
        {mode === 'register' && (
          <label className="block">
            <span className="font-semibold">Nome do mercado</span>
            <input
              type="text" required maxLength={100} value={marketName}
              onChange={(e) => setMarketName(e.target.value)}
              placeholder="Ex: Supermercado Central"
              className="mt-1 w-full border-2 border-gray-400 rounded-lg p-3"
            />
          </label>
        )}
        <label className="block">
          <span className="font-semibold">E-mail</span>
          <input
            type="email" required autoComplete="username" value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full border-2 border-gray-400 rounded-lg p-3"
          />
        </label>
        <label className="block">
          <span className="font-semibold">Senha</span>
          <input
            type="password" required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full border-2 border-gray-400 rounded-lg p-3"
          />
        </label>
        {error && <p role="alert" className="text-red-700 font-semibold">{error}</p>}
        <button disabled={busy} className="w-full bg-careem-dark hover:bg-careem-deeper text-white text-xl font-bold rounded-xl py-4 disabled:opacity-60">
          {busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta do mercado'}
        </button>
        <button
          type="button"
          onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
          className="w-full text-careem-dark font-bold underline cursor-pointer"
        >
          {mode === 'login' ? 'Cadastrar novo mercado' : 'Já tenho conta — Entrar'}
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

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(() => window.location.pathname.startsWith('/admin'));
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [showLogin, setShowLogin] = useState(false);
  const [isStaff, setIsStaff] = useState<boolean | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('home');
  const [profileDirty, setProfileDirty] = useState(false);
  const [productsDirty, setProductsDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<Tab | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const profileSaveRef = useRef<(() => Promise<boolean>) | null>(null);
  const productsSaveRef = useRef<(() => Promise<boolean>) | null>(null);

  function navigateTo(next: Tab) {
    if (
      (tab === 'perfil' && profileDirty && next !== 'perfil') ||
      (tab === 'produtos' && productsDirty && next !== 'produtos')
    ) {
      setPendingTab(next);
      return;
    }
    setTab(next);
  }

  useEffect(() => {
    const onPopState = () => setIsAdminRoute(window.location.pathname.startsWith('/admin'));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (isAdminRoute) {
      trackWebEvent('admin_view', { path: '/admin' });
    } else if (!user && !showLogin) {
      trackWebEvent('landing_view', { path: '/' });
    } else if (!user && showLogin) {
      trackWebEvent('login_view', { path: '/login' });
    }
  }, [isAdminRoute, user, showLogin]);

  useEffect(() => {
    if (!isAdminRoute && isStaff && user) {
      trackWebEvent(`tab_${tab}`, { path: `/${tab}`, marketId: user.uid });
    }
  }, [isAdminRoute, isStaff, user, tab]);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setIsStaff(undefined); }), []);

  if (isAdminRoute) {
    return (
      <AdminDashboard
        onBack={() => {
          window.history.pushState({}, '', '/');
          setIsAdminRoute(false);
        }}
      />
    );
  }

  useEffect(() => {
    if (!user) return;
    Promise.all([getDoc(doc(db, 'staff', user.uid)), getDoc(doc(db, 'markets', user.uid))])
      .then(([s, m]) => setIsStaff(s.exists() || m.exists()))
      .catch(() => setIsStaff(false));
  }, [user]);

  useEffect(() => {
    if (!isStaff || !user) { setPendingCount(0); return; }
    const q = query(
      collection(db, 'orders'),
      where('marketId', '==', user.uid),
      where('status', '==', 'aguardando_confirmacao'),
    );
    return onSnapshot(q, (snap) => {
      setPendingCount(snap.size);
      document.title = snap.size > 0 ? `(${snap.size}) CompraFácil 60+` : 'CompraFácil 60+';
    });
  }, [isStaff, user]);

  if (!firebaseConfigured) {
    return <p className="p-8 text-xl">Configure o arquivo .env (seção SITE) e reinicie. Veja o README.</p>;
  }
  if (user === undefined) return <p className="p-8 text-xl">Carregando...</p>;
  if (!user) return showLogin ? <Login onBack={() => setShowLogin(false)} /> : <LandingPage onEnter={() => setShowLogin(true)} />;
  if (isStaff === undefined) return <p className="p-8 text-xl">Verificando acesso...</p>;
  if (!isStaff) {
    return (
      <main className="p-8 space-y-4">
        <p className="text-xl font-semibold text-red-700">Esta conta não tem permissão de funcionário do mercado.</p>
        <button onClick={() => signOut(auth)} className="bg-gray-800 text-white rounded-lg px-5 py-3">Sair</button>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="careem-header text-white shadow-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between sm:grid sm:grid-cols-3 gap-3">
          <a
            href="#home"
            onClick={(e) => { e.preventDefault(); navigateTo('home'); }}
            className="flex items-center gap-3 hover:opacity-90 transition justify-self-start"
          >
            <img src="/logo.png" alt="CompraFácil 60+" className="h-12 w-auto rounded-2xl bg-white px-2.5 py-1 shadow" />
            <div>
              <p className="text-xl font-extrabold leading-none">CompraFácil 60+</p>
              <p className="text-sm text-emerald-200 mt-1">Painel de pedidos</p>
            </div>
          </a>
          <nav className="flex gap-2 justify-self-center">
            {(['pedidos', 'produtos'] as Tab[]).map((t) => (
              <button
                key={t} onClick={() => navigateTo(t)}
                className={`px-6 py-3 rounded-2xl text-lg font-bold transition cursor-pointer ${tab === t ? 'bg-careem-mint text-careem-deeper' : 'bg-white/10 text-white hover:bg-white/20'}`}
              >
                {t === 'pedidos' ? (pendingCount > 0 ? `Pedidos (${pendingCount})` : 'Pedidos') : 'Produtos'}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2 justify-self-end">
            <button
              onClick={() => navigateTo('perfil')}
              title="Perfil do mercado"
              aria-label="Perfil do mercado"
              className={`p-3 rounded-2xl transition cursor-pointer ${tab === 'perfil' ? 'bg-careem-mint text-careem-deeper' : 'bg-white/10 text-white hover:bg-white/20'}`}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
              </svg>
            </button>
            <button
              onClick={() => signOut(auth)}
              title="Sair"
              aria-label="Sair"
              className="bg-white/10 hover:bg-white/20 text-white rounded-2xl p-3 transition cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      <div className="max-w-6xl mx-auto p-4 pt-6">
        {tab === 'home' ? (
          <MarketHome onNavigate={setTab} />
        ) : tab === 'pedidos' ? (
          <OrdersBoard marketId={user.uid} />
        ) : tab === 'produtos' ? (
          <ProductsAdmin marketId={user.uid} onDirtyChange={setProductsDirty} saveRef={productsSaveRef} />
        ) : (
          <MarketProfile marketId={user.uid} onDirtyChange={setProfileDirty} saveRef={profileSaveRef} />
        )}
      </div>

      {pendingTab && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-2xl font-extrabold text-careem-dark">Alterações não salvas</h2>
            <p className="text-slate-600">
              Você fez alterações que ainda não foram salvas. Deseja salvar antes de sair ou descartar as alterações?
            </p>
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const saveFn = tab === 'perfil' ? profileSaveRef.current : productsSaveRef.current;
                  const ok = await saveFn?.();
                  const target = pendingTab;
                  setPendingTab(null);
                  if (ok && target) {
                    setProfileDirty(false);
                    setProductsDirty(false);
                    setTab(target);
                  }
                }}
                className="bg-careem-mint text-careem-deeper font-extrabold rounded-2xl px-5 py-3 cursor-pointer"
              >
                Salvar e sair
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingTab;
                  setPendingTab(null);
                  setProfileDirty(false);
                  setProductsDirty(false);
                  setTab(target);
                }}
                className="bg-gray-200 hover:bg-gray-300 text-slate-800 font-bold rounded-2xl px-5 py-3 cursor-pointer"
              >
                Descartar e sair
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
