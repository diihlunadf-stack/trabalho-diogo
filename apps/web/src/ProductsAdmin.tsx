import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { PRODUCT_CATEGORIES, categoryEmoji, formatBRL, formatProductName, type Product } from '@mercado/shared';
import { db } from './firebase';

/** Reduz a imagem escolhida para ~400px em JPEG leve (cabe no Firestore, sem custo). */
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

const SAMPLE_PRODUCTS = [
  { name: 'Arroz Branco Tipo 1 5kg', brand: 'Camil', barcode: '7896006744115', category: 'mercearia', price: 27.9, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&q=80' },
  { name: 'Feijão Carioca 1kg', brand: 'Kicaldo', barcode: '7896276100116', category: 'mercearia', price: 8.49, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=400&q=80' },
  { name: 'Óleo de Soja 900ml', brand: 'Soya', barcode: '7891107101621', category: 'mercearia', price: 7.99, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&q=80' },
  { name: 'Banana Prata', brand: null, barcode: null, category: 'hortifruti', price: 6.9, unit: 'kg', imageUrl: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&q=80' },
  { name: 'Tomate Italiano', brand: null, barcode: null, category: 'hortifruti', price: 8.5, unit: 'kg', imageUrl: 'https://images.unsplash.com/photo-1546470427-e26264be0b0d?w=400&q=80' },
  { name: 'Pão Francês', brand: 'Padaria Local', barcode: null, category: 'padaria', price: 14.9, unit: 'kg', imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&q=80' },
  { name: 'Peito de Frango Resfriado', brand: 'Sadia', barcode: '7891515435417', category: 'carnes', price: 19.9, unit: 'kg', imageUrl: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&q=80' },
  { name: 'Café Torrado e Moído 500g', brand: 'Pilão', barcode: '7896089011357', category: 'bebidas', price: 18.9, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=400&q=80' },
  { name: 'Leite Integral 1L', brand: 'Italac', barcode: '7898080640017', category: 'laticinios', price: 5.29, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80' },
  { name: 'Margarina com Sal 500g', brand: 'Qualy', barcode: '7893000432109', category: 'laticinios', price: 7.49, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=400&q=80' },
  { name: 'Detergente Líquido 500ml', brand: 'Ypê', barcode: '7896098900116', category: 'limpeza', price: 2.79, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=400&q=80' },
  { name: 'Papel Higiênico Folha Dupla 12un', brand: 'Neve', barcode: '7891172432118', category: 'higiene', price: 21.9, unit: 'un', imageUrl: 'https://images.unsplash.com/photo-1584556812952-905ffd0c611a?w=400&q=80' },
];

export default function ProductsAdmin({ marketId, onDirtyChange, saveRef }: {
  marketId: string;
  onDirtyChange?: (dirty: boolean) => void;
  saveRef?: React.MutableRefObject<(() => Promise<boolean>) | null>;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('un');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0].id);
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(
    () =>
      onSnapshot(query(collection(db, 'products'), where('marketId', '==', marketId)), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setProducts(list);
      }),
    [marketId],
  );

  function startEdit(p: Product) {
    setEditingId(p.id);
    setName(p.name);
    setPrice(String(p.price).replace('.', ','));
    setUnit(p.unit);
    setCategory(p.category ?? PRODUCT_CATEGORIES[0].id);
    setBrand(p.brand ?? '');
    setBarcode(p.barcode ?? '');
    setImageUrl(p.imageUrl ?? '');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setName(''); setPrice(''); setUnit('un'); setBrand(''); setBarcode(''); setImageUrl(''); setError('');
  }

  async function saveData(): Promise<boolean> {
    setError('');
    const value = Number(price.replace(',', '.'));
    if (!name.trim() || !price.trim() || !Number.isFinite(value) || value <= 0) {
      setError('Informe o nome e um preço válido maior que zero.');
      return false;
    }
    try {
      const payload = {
        name: name.trim(), category, price: value, unit: unit.trim().slice(0, 10) || 'un',
        brand: brand.trim() || null,
        barcode: barcode.trim() || null,
        marketId,
        imageUrl,
      };
      if (editingId) {
        await updateDoc(doc(db, 'products', editingId), payload);
        cancelEdit();
      } else {
        await addDoc(collection(db, 'products'), { ...payload, available: true });
        setName(''); setPrice(''); setBrand(''); setBarcode(''); setImageUrl('');
      }
      return true;
    } catch {
      setError('Não foi possível salvar o produto.');
      return false;
    }
  }

  useEffect(() => {
    onDirtyChange?.(editingId !== null);
  }, [editingId, onDirtyChange]);

  useEffect(() => {
    if (saveRef) saveRef.current = saveData;
    return () => { if (saveRef) saveRef.current = null; };
  });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    await saveData();
  }

  async function seedSamples() {
    setError('');
    try {
      await Promise.all(
        SAMPLE_PRODUCTS.map((p) => addDoc(collection(db, 'products'), { ...p, marketId, available: true })),
      );
    } catch {
      setError('Não foi possível carregar os produtos de exemplo.');
    }
  }

  const field = 'border-2 border-gray-400 rounded-lg p-3 w-full';

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Produtos</h1>
        {products.length === 0 && (
          <button
            type="button"
            onClick={seedSamples}
            className="bg-emerald-100 hover:bg-emerald-200 text-careem-dark font-bold rounded-2xl px-4 py-2 cursor-pointer"
          >
            + Carregar 12 produtos de exemplo
          </button>
        )}
      </div>
      <form onSubmit={add} className="bg-white rounded-3xl shadow p-6 grid gap-3 sm:grid-cols-2">
        <input className={field} required placeholder="Nome * (ex: Arroz Branco 5kg)" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
        <input className={field} required placeholder="Preço * (ex: 28,90)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.,]/g, ''))} />
        <input className={field} placeholder="Unidade (un, kg)" value={unit} maxLength={10} onChange={(e) => setUnit(e.target.value)} />
        <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
          {PRODUCT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <input className={field} placeholder="Marca (opcional)" value={brand} maxLength={80} onChange={(e) => setBrand(e.target.value)} />
        <input className={field} placeholder="Código de Barras (opcional)" value={barcode} maxLength={50} onChange={(e) => setBarcode(e.target.value)} />
        <label className="sm:col-span-2 flex items-center gap-4 border-2 border-dashed border-gray-400 rounded-lg p-3 cursor-pointer hover:bg-gray-50">
          {imageUrl ? (
            <img src={imageUrl} alt="Prévia" className="w-20 h-20 rounded-xl object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-gray-100 flex items-center justify-center text-gray-500">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
              </svg>
            </div>
          )}
          <span className="flex-1">
            <span className="block font-semibold">Foto do produto (opcional)</span>
            <input
              type="file" accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { setImageUrl(await fileToSmallJpeg(f)); setError(''); }
                catch { setImageUrl(''); setError('Escolha uma imagem JPG, PNG ou WEBP de até 10 MB.'); }
              }}
            />
          </span>
          {imageUrl && <button type="button" onClick={() => setImageUrl('')} className="px-3 py-2 rounded-lg bg-gray-200 font-bold">Remover</button>}
        </label>
        <div className="sm:col-span-2 flex flex-wrap gap-3">
          <button className="flex-1 bg-careem-mint text-careem-deeper text-xl font-extrabold rounded-2xl py-3 cursor-pointer">
            {editingId ? 'Salvar alterações' : 'Adicionar produto'}
          </button>
          {editingId && (
            <button type="button" onClick={cancelEdit} className="bg-gray-200 hover:bg-gray-300 text-slate-800 text-lg font-bold rounded-2xl px-6 py-3 cursor-pointer">
              Cancelar
            </button>
          )}
        </div>
        {error && <p role="alert" className="text-red-700 font-semibold sm:col-span-2">{error}</p>}
      </form>
      <ul className="space-y-3">
        {products.map((p) => (
          <li key={p.id} className="bg-white rounded-xl shadow p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-3 text-xl">
              {p.imageUrl && <img src={p.imageUrl} alt={p.name} className="w-14 h-14 rounded-xl object-cover border border-gray-200" />}
              <span>{formatProductName(p)} — {formatBRL(p.price)}/{p.unit}</span>
            </span>
            <span className="flex gap-2">
              <button
                onClick={() => startEdit(p)}
                className="px-4 py-2 rounded-lg bg-amber-100 text-amber-900 font-bold cursor-pointer"
              >
                Editar
              </button>
              <button
                onClick={() => updateDoc(doc(db, 'products', p.id), { available: !p.available })}
                className={`px-4 py-2 rounded-lg font-bold ${p.available ? 'bg-green-100 text-green-900' : 'bg-gray-300 text-gray-800'}`}
              >
                {p.available ? 'Disponível' : 'Indisponível'}
              </button>
              <button
                onClick={() => window.confirm(`Remover "${p.name}"?`) && deleteDoc(doc(db, 'products', p.id))}
                className="px-4 py-2 rounded-lg bg-red-100 text-red-900 font-bold"
              >
                Remover
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
