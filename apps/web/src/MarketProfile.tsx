import { useEffect, useState } from 'react';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { WEEK_DAYS, type DaySchedule } from '@mercado/shared';
import { auth, db } from './firebase';

async function fileToSmallJpeg(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('tipo');
  if (file.size > 10 * 1024 * 1024) throw new Error('grande');
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL('image/jpeg', 0.7);
}

const DEFAULT_SCHEDULE: Record<string, DaySchedule> = Object.fromEntries(
  WEEK_DAYS.map((d) => [String(d.id), { open: d.id >= 1 && d.id <= 5, openTime: '08:00', closeTime: '18:00' }]),
);

export default function MarketProfile({ marketId, onDirtyChange, saveRef }: {
  marketId: string;
  onDirtyChange?: (dirty: boolean) => void;
  saveRef?: React.MutableRefObject<(() => Promise<boolean>) | null>;
}) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [forceOpen, setForceOpen] = useState(false);
  const [schedule, setSchedule] = useState<Record<string, DaySchedule>>(DEFAULT_SCHEDULE);
  const [savedSnap, setSavedSnap] = useState('');
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getDoc(doc(db, 'markets', marketId)).then((snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      const loaded = {
        name: d.name ?? '',
        address: d.address ?? '',
        phone: d.phone ?? '',
        logoUrl: d.logoUrl ?? '',
        isActive: d.isActive ?? true,
        forceOpen: d.forceOpen ?? false,
        schedule: d.schedule ? { ...DEFAULT_SCHEDULE, ...d.schedule } : DEFAULT_SCHEDULE,
      };
      setName(loaded.name);
      setAddress(loaded.address);
      setPhone(loaded.phone);
      setLogoUrl(loaded.logoUrl);
      setIsActive(loaded.isActive);
      setForceOpen(loaded.forceOpen);
      setSchedule(loaded.schedule);
      setSavedSnap(JSON.stringify(loaded));
    });
  }, [marketId]);

  useEffect(() => {
    if (!savedSnap) return;
    const current = JSON.stringify({ name, address, phone, logoUrl, isActive, forceOpen, schedule });
    onDirtyChange?.(current !== savedSnap);
  }, [name, address, phone, logoUrl, isActive, forceOpen, schedule, savedSnap, onDirtyChange]);

  function updateDay(dayId: number, patch: Partial<DaySchedule>) {
    const key = String(dayId);
    setSchedule((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  async function saveData(): Promise<boolean> {
    setError('');
    setMsg('');
    if (name.trim().length < 2) {
      setError('Informe o nome social do mercado.');
      return false;
    }
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        logoUrl,
        isActive,
        forceOpen,
        schedule,
      };
      await setDoc(doc(db, 'markets', marketId), { ...payload, updatedAt: serverTimestamp() });
      setSavedSnap(JSON.stringify(payload));
      onDirtyChange?.(false);
      setMsg('Perfil atualizado com sucesso!');
      return true;
    } catch {
      setError('Não foi possível salvar o perfil.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (saveRef) saveRef.current = saveData;
    return () => { if (saveRef) saveRef.current = null; };
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    await saveData();
  }

  async function confirmDelete() {
    if (deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR') {
      setError('Digite EXCLUIR para confirmar a exclusão.');
      return;
    }
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'markets', marketId));
      await signOut(auth);
    } catch {
      setError('Não foi possível excluir o perfil.');
      setBusy(false);
    }
  }

  const field = 'border-2 border-gray-400 rounded-lg p-3 w-full';

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-extrabold">Perfil do Mercado</h1>
      <form onSubmit={save} className="bg-white rounded-3xl shadow p-6 space-y-6">
        <label className="flex items-center gap-4 border-2 border-dashed border-gray-400 rounded-2xl p-4 cursor-pointer hover:bg-gray-50 w-full">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo do mercado" className="w-20 h-20 rounded-xl object-cover shrink-0" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-gray-100 flex items-center justify-center text-gray-500 shrink-0">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 003.75-.615A2.993 2.993 0 009.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 002.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 003.75.614m-16.5 0a3.004 3.004 0 01-.621-4.72L4.318 3.44A1.5 1.5 0 015.378 3h13.243a1.5 1.5 0 011.06.44l1.19 1.189a3 3 0 01-.621 4.72m-13.5 8.65h3.75a.75.75 0 00.75-.75V13.5a.75.75 0 00-.75-.75H6.75a.75.75 0 00-.75.75v3.75c0 .415.336.75.75.75z" />
              </svg>
            </div>
          )}
          <span className="flex-1 min-w-0">
            <span className="block font-semibold">Logo do mercado (opcional)</span>
            <input
              type="file" accept="image/jpeg,image/png,image/webp" className="w-full text-sm mt-1"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { setLogoUrl(await fileToSmallJpeg(f)); setError(''); }
                catch { setLogoUrl(''); setError('Escolha uma imagem JPG, PNG ou WEBP de até 10 MB.'); }
              }}
            />
          </span>
          {logoUrl && <button type="button" onClick={() => setLogoUrl('')} className="px-3 py-2 rounded-lg bg-gray-200 font-bold shrink-0">Remover</button>}
        </label>

        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <div className="space-y-4">

            <label className="block">
              <span className="font-semibold">Nome social *</span>
              <input className={`${field} mt-1`} required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Supermercado Bom Preço" />
            </label>
            <label className="block">
              <span className="font-semibold">Endereço</span>
              <input className={`${field} mt-1`} maxLength={250} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, bairro, cidade" />
            </label>
            <label className="block">
              <span className="font-semibold">Contato (telefone / WhatsApp)</span>
              <input className={`${field} mt-1`} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 91234-5678" />
            </label>

            <div className="space-y-3 pt-2">
              {[
                {
                  label: 'Mercado ativo na plataforma (desative para pausar/fechar)',
                  checked: isActive,
                  onChange: () => setIsActive((v) => !v),
                },
                {
                  label: 'Manter aberto mesmo fora do horário/dias (feriados ou plantão)',
                  checked: forceOpen,
                  onChange: () => setForceOpen((v) => !v),
                },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-4 bg-gray-50 rounded-xl px-4 py-3">
                  <span className="font-semibold text-sm sm:text-base">{item.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.checked}
                    onClick={item.onChange}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                      item.checked ? 'bg-careem-mint' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${
                        item.checked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <span className="block font-bold text-lg">Horário e funcionamento por dia</span>
            <div className="space-y-2">
              {WEEK_DAYS.map((d) => {
                const day = schedule[String(d.id)] ?? { open: false, openTime: '08:00', closeTime: '18:00' };
                return (
                  <div key={d.id} className="flex flex-wrap items-center gap-3 bg-gray-50 rounded-xl px-3 py-2.5">
                    <label className="flex items-center gap-2 w-24 cursor-pointer font-bold">
                      <input
                        type="checkbox"
                        checked={day.open}
                        onChange={(e) => updateDay(d.id, { open: e.target.checked })}
                        className="w-5 h-5"
                      />
                      <span>{d.short}</span>
                    </label>
                    <input
                      type="time"
                      disabled={!day.open}
                      value={day.openTime}
                      onChange={(e) => updateDay(d.id, { openTime: e.target.value })}
                      className="border-2 border-gray-300 rounded-lg px-2 py-1 disabled:opacity-40"
                    />
                    <span className="text-sm text-gray-600">às</span>
                    <input
                      type="time"
                      disabled={!day.open}
                      value={day.closeTime}
                      onChange={(e) => updateDay(d.id, { closeTime: e.target.value })}
                      className="border-2 border-gray-300 rounded-lg px-2 py-1 disabled:opacity-40"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {error && <p role="alert" className="text-red-700 font-semibold">{error}</p>}
        {msg && <p className="text-green-800 font-bold">{msg}</p>}
        <button disabled={busy} className="w-full bg-careem-mint text-careem-deeper text-xl font-extrabold rounded-2xl py-3 cursor-pointer disabled:opacity-60">
          {busy ? 'Salvando...' : 'Salvar perfil'}
        </button>
      </form>

      <div className="bg-red-50 border border-red-200 rounded-3xl p-6 space-y-4">
        {deleteStep === 0 && (
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-extrabold text-red-900">Exclusão de perfil</h2>
              <p className="text-sm text-red-800 mt-1">Ao excluir, seu mercado deixa de aparecer no aplicativo para os clientes.</p>
            </div>
            <button type="button" onClick={() => setDeleteStep(1)} className="bg-red-700 hover:bg-red-800 text-white font-bold rounded-2xl px-5 py-3 cursor-pointer shrink-0">
              Excluir perfil do mercado
            </button>
          </div>
        )}
        {deleteStep === 1 && (
          <div className="space-y-3">
            <p className="font-semibold text-red-900">Etapa 1 de 2: Tem certeza que deseja excluir este perfil? O mercado deixará de aparecer no aplicativo.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteStep(2)} className="bg-red-700 text-white font-bold rounded-xl px-4 py-2 cursor-pointer">Sim, continuar</button>
              <button type="button" onClick={() => setDeleteStep(0)} className="bg-gray-200 text-gray-800 font-bold rounded-xl px-4 py-2 cursor-pointer">Cancelar</button>
            </div>
          </div>
        )}
        {deleteStep === 2 && (
          <div className="space-y-3">
            <p className="font-semibold text-red-900">Etapa 2 de 2: Digite <strong>EXCLUIR</strong> para confirmar definitivamente.</p>
            <input
              className={field} value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Digite EXCLUIR"
            />
            <div className="flex gap-3">
              <button type="button" disabled={busy} onClick={confirmDelete} className="bg-red-700 text-white font-bold rounded-xl px-4 py-2 cursor-pointer disabled:opacity-50">
                Confirmar exclusão
              </button>
              <button type="button" onClick={() => { setDeleteStep(0); setDeleteConfirmText(''); }} className="bg-gray-200 text-gray-800 font-bold rounded-xl px-4 py-2 cursor-pointer">
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
