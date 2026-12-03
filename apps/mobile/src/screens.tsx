import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, writeBatch, where, type Timestamp } from 'firebase/firestore';
import { getRandomValues } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  ALL_ORDER_STATUSES, ORDER_STATUSES, PRODUCT_CATEGORIES, STATUS_CLIENT_MESSAGES, STATUS_LABELS, calcTotal, formatAddress, formatBRL, formatMarketSchedule, formatOrderNumber, formatProductName,
  generateVerificationCode, isMarketOpenNow, isOrderStatus, onlyDigits, validateAddress, validateCustomer,
  type AddressErrors, type CustomerData, type Market, type OrderItem, type OrderStatus, type Product, type StructuredAddress,
} from '@mercado/shared';
import { db, ensureSignedIn } from './firebase';
import { s } from './theme';

export type CartMap = Record<string, { product: Product; quantity: number }>;

export function Button({ label, onPress, outline, disabled }: {
  label: string; onPress: () => void; outline?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={[s.button, outline && s.buttonOutline, disabled && s.buttonDisabled]}
    >
      <Text style={[s.buttonText, outline && s.buttonOutlineText]}>{label}</Text>
    </Pressable>
  );
}

function QuantityControl({ quantity, onChange }: { quantity: number; onChange: (n: number) => void }) {
  return (
    <View style={s.qtyRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="Tirar um" style={s.qtyBtn} onPress={() => onChange(Math.max(0, quantity - 1))}>
        <Text style={s.qtyBtnText}>−</Text>
      </Pressable>
      <Text style={s.qtyNumber} accessibilityLabel={`${quantity} unidades`}>{quantity}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Colocar mais um" style={s.qtyBtn} onPress={() => onChange(Math.min(20, quantity + 1))}>
        <Text style={s.qtyBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

/* ---------------- PRODUTOS ---------------- */
export function ProductsScreen({ selectedMarket, onSelectMarket, onClearMarket, cart, setQty, goCart, onPickListPhoto }: {
  selectedMarket: Market | null; onSelectMarket: (m: Market) => void; onClearMarket: () => void;
  cart: CartMap; setQty: (p: Product, n: number) => void; goCart: () => void; onPickListPhoto: (photo: string) => void;
}) {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  useEffect(() => {
    return onSnapshot(
      collection(db, 'markets'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Market, 'id'>) }));
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setMarkets(list);
        if (!selectedMarket) setLoading(false);
      },
      () => { setError('Não foi possível carregar os mercados.'); setLoading(false); },
    );
  }, [selectedMarket]);

  useEffect(() => {
    if (!selectedMarket) return;
    setLoading(true);
    const q = query(
      collection(db, 'products'),
      where('available', '==', true),
      where('marketId', '==', selectedMarket.id),
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setProducts(list);
        setLoading(false);
      },
      () => { setError('Não foi possível carregar os produtos. Verifique a internet.'); setLoading(false); },
    );
  }, [selectedMarket]);

  if (!selectedMarket) {
    const openMarkets = markets.filter((m) => isMarketOpenNow(m));
    return (
      <ScrollView contentContainerStyle={s.content}>
        <View style={[s.banner, { marginTop: 0, marginBottom: 16 }]}>
          <Text style={s.bannerTag}>Sem cartão</Text>
          <Text style={s.bannerText}>Pague somente na hora da entrega.</Text>
          <Text style={s.bannerSub}>Além do valor dos produtos, o frete também é pago na entrega.</Text>
        </View>
        <Text style={s.title}>Escolha o mercado</Text>
        {loading && <Text style={s.text}>Carregando mercados...</Text>}
        {!!error && <Text style={s.error}>{error}</Text>}
        {!loading && openMarkets.length === 0 && <Text style={s.text}>Nenhum mercado aberto no momento.</Text>}
        {openMarkets.map((m) => {
          const schedule = formatMarketSchedule(m);
          return (
            <Pressable key={m.id} onPress={() => onSelectMarket(m)} style={s.productCard}>
              <View style={s.productRow}>
                {/^(https:\/\/|data:image\/)/i.test(m.logoUrl ?? '') ? (
                  <Image source={{ uri: m.logoUrl }} style={{ width: 72, height: 72, borderRadius: 16 }} />
                ) : (
                  <View style={s.productThumb}>
                    <Ionicons name="storefront-outline" size={38} color="#064E3B" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[s.text, s.bold]}>{m.name}</Text>
                  {!!m.address && <Text style={{ fontSize: 18, color: '#4B5563' }}>{m.address}</Text>}
                  {!!m.phone && <Text style={{ fontSize: 18, color: '#064E3B', fontWeight: '700' }}>{m.phone}</Text>}
                  {!!schedule && <Text style={{ fontSize: 16, color: '#374151', marginTop: 2 }}>{schedule}</Text>}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  async function pickPhoto(useCamera: boolean) {
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à câmera ou às fotos nas configurações do celular.');
        return;
      }
      const res = useCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.35, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.35, base64: true });
      if (!res.canceled && res.assets[0]?.base64) {
        onPickListPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
      }
    } catch {
      Alert.alert('Ops!', 'Não foi possível abrir a câmera ou galeria.');
    }
  }

  function askPhotoSource() {
    Alert.alert('Enviar foto da lista', 'Como você quer enviar a foto?', [
      { text: 'Tirar foto agora', onPress: () => pickPhoto(true) },
      { text: 'Escolher da galeria', onPress: () => pickPhoto(false) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  const count = Object.values(cart).reduce((n, i) => n + i.quantity, 0);
  const term = search.trim().toLowerCase();
  const shown = products.filter(
    (p) => (!category || p.category === category) && (!term || formatProductName(p).toLowerCase().includes(term)),
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={s.hero}>
        <TextInput
          style={s.search} value={search} onChangeText={setSearch} maxLength={50}
          placeholder="Buscar produtos" placeholderTextColor="#4B5563" accessibilityLabel="Buscar produtos"
        />
      </View>
      <View style={s.sheet}>
        <View style={s.catGrid}>
          {[{ id: null, label: 'Todos', icon: 'grid-outline' as const }, ...PRODUCT_CATEGORIES.map((c) => ({
            ...c,
            icon: ({
              mercearia: 'basket-outline',
              hortifruti: 'nutrition-outline',
              padaria: 'cafe-outline',
              carnes: 'restaurant-outline',
              bebidas: 'wine-outline',
              laticinios: 'snow-outline',
              limpeza: 'sparkles-outline',
              higiene: 'water-outline',
            } as const)[c.id] ?? 'pricetag-outline',
          }))].map((c) => (
            <Pressable
              key={String(c.id)} accessibilityRole="button" accessibilityLabel={c.label}
              style={[s.catTile, category === c.id && s.catTileActive]}
              onPress={() => setCategory(category === c.id ? null : c.id)}
            >
              <Ionicons name={c.icon} size={34} color={category === c.id ? '#FFFFFF' : '#064E3B'} />
              <Text style={[s.catLabel, category === c.id && { color: '#FFFFFF' }]}>{c.label}</Text>
            </Pressable>
          ))}
        </View>

        <Button label="Enviar foto da lista de compras" onPress={askPhotoSource} />

        <Text style={s.title}>{category ? PRODUCT_CATEGORIES.find((c) => c.id === category)?.label : 'Todos os produtos'}</Text>
        {loading && <Text style={s.text}>Carregando...</Text>}
        {!!error && <Text style={s.error}>{error}</Text>}
        {!loading && !error && shown.length === 0 && <Text style={s.text}>Nenhum produto encontrado.</Text>}
        {shown.map((p) => (
          <View key={p.id} style={s.productCard}>
            <View style={s.productRow}>
              {/^(https:\/\/|data:image\/)/i.test(p.imageUrl ?? '') && (
                <View style={s.productThumb}>
                  <Image source={{ uri: p.imageUrl }} style={{ width: 80, height: 80, borderRadius: 16 }} accessibilityLabel={p.name} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[s.text, s.bold]}>{formatProductName(p)}</Text>
                <Text style={s.price}>{formatBRL(p.price)} / {p.unit}</Text>
              </View>
            </View>
            {(cart[p.id]?.quantity ?? 0) === 0 ? (
              <Button label="Adicionar ao carrinho" onPress={() => setQty(p, 1)} />
            ) : (
              <QuantityControl quantity={cart[p.id].quantity} onChange={(n) => setQty(p, n)} />
            )}
          </View>
        ))}
        {count > 0 && <Button label={`Ver meu carrinho (${count})`} onPress={goCart} />}
      </View>
    </ScrollView>
  );
}

/* ---------------- CARRINHO + DADOS + CONFIRMAÇÃO ---------------- */
export function CartScreen({ selectedMarket, cart, setQty, customer, setCustomer, listPhoto, clearListPhoto, onOrdered, goProducts }: {
  selectedMarket: Market | null;
  cart: CartMap; setQty: (p: Product, n: number) => void;
  customer: CustomerData; setCustomer: (c: CustomerData) => void;
  listPhoto: string | null; clearListPhoto: () => void;
  onOrdered: (orderId: string) => void; goProducts: () => void;
}) {
  const [step, setStep] = useState<'cart' | 'data' | 'review'>('cart');
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerData, string>>>({});
  const [addrErrors, setAddrErrors] = useState<AddressErrors>({});
  const [savedAddresses, setSavedAddresses] = useState<(StructuredAddress & { id: string })[]>([]);
  const [selectedAddrId, setSelectedAddrId] = useState<string | 'new'>('new');
  const [newAddr, setNewAddr] = useState<StructuredAddress>({
    street: '', number: '', neighborhood: '', complement: '', city: '',
  });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  useEffect(() => {
    let unsub: (() => void) | undefined;
    ensureSignedIn()
      .then((uid) => {
        unsub = onSnapshot(collection(db, 'customers', uid, 'addresses'), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as StructuredAddress) }));
          setSavedAddresses(list);
          setSelectedAddrId((prev) => (prev === 'new' && list.length > 0 ? list[0].id : prev));
        });
      })
      .catch(() => {});
    return () => unsub?.();
  }, []);

  const lines = Object.values(cart).filter((l) => l.quantity > 0);
  const total = calcTotal(lines.map((l) => ({ price: l.product.price, quantity: l.quantity })));

  if (lines.length === 0 && !listPhoto) {
    return (
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Meu carrinho</Text>
        <Text style={s.text}>Seu carrinho está vazio.</Text>
        <Button label="Escolher produtos" onPress={goProducts} />
      </ScrollView>
    );
  }

  async function goReview() {
    const baseErrors = validateCustomer({ ...customer, address: 'valido' });
    delete baseErrors.address;
    setErrors(baseErrors);

    if (selectedAddrId !== 'new') {
      const chosen = savedAddresses.find((a) => a.id === selectedAddrId);
      if (chosen) {
        setAddrErrors({});
        if (Object.keys(baseErrors).length === 0) {
          setCustomer({ ...customer, address: formatAddress(chosen) });
          setStep('review');
        }
        return;
      }
    }

    const aErr = validateAddress(newAddr);
    setAddrErrors(aErr);
    if (Object.keys(baseErrors).length === 0 && Object.keys(aErr).length === 0) {
      const formatted = formatAddress(newAddr);
      setCustomer({ ...customer, address: formatted });
      try {
        const uid = await ensureSignedIn();
        const docRef = await addDoc(collection(db, 'customers', uid, 'addresses'), {
          street: newAddr.street.trim(),
          number: newAddr.number.trim(),
          neighborhood: newAddr.neighborhood.trim(),
          complement: newAddr.complement.trim(),
          city: newAddr.city.trim(),
          createdAt: serverTimestamp(),
        });
        setSelectedAddrId(docRef.id);
        setNewAddr({ street: '', number: '', neighborhood: '', complement: '', city: '' });
      } catch { /* segue mesmo se não conseguir salvar na lista */ }
      setStep('review');
    }
  }

  function removeAddress(id: string) {
    Alert.alert('Remover endereço?', 'Este endereço será apagado da sua lista.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            const uid = await ensureSignedIn();
            await deleteDoc(doc(db, 'customers', uid, 'addresses', id));
            if (selectedAddrId === id) setSelectedAddrId('new');
          } catch {}
        },
      },
    ]);
  }

  async function send() {
    setSending(true);
    setSendError('');
    try {
      const uid = await ensureSignedIn();
      const code = generateVerificationCode((a) => getRandomValues(a) as Uint32Array);
      const ref = doc(collection(db, 'orders'));
      const batch = writeBatch(db);
      batch.set(ref, {
        customerUid: uid,
        customerName: customer.name.trim(),
        customerPhone: onlyDigits(customer.phone),
        deliveryAddress: customer.address.trim(),
        items: lines.map((l) => ({ productId: l.product.id, name: formatProductName(l.product), quantity: l.quantity, price: l.product.price })),
        total,
        ...(listPhoto ? { listPhoto } : {}),
        ...(selectedMarket ? { marketId: selectedMarket.id, marketName: selectedMarket.name } : {}),
        status: 'aguardando_confirmacao',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(ref, 'secrets', 'delivery'), { code });
      await batch.commit();
      onOrdered(ref.id);
    } catch {
      setSendError('Não conseguimos enviar o pedido. Verifique a internet e toque em "Fazer pedido" de novo.');
    } finally {
      setSending(false);
    }
  }

  if (step === 'cart') {
    return (
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Meu carrinho</Text>
        {listPhoto && (
          <View style={s.card}>
            <Text style={[s.text, s.bold, { marginBottom: 8 }]}>Foto da sua lista de compras:</Text>
            <Image source={{ uri: listPhoto }} style={{ width: '100%', height: 220, borderRadius: 12 }} resizeMode="contain" />
            <Button label="Remover foto da lista" outline onPress={clearListPhoto} />
          </View>
        )}
        {lines.map((l) => (
          <View key={l.product.id} style={s.card}>
            <Text style={[s.text, s.bold]}>{formatProductName(l.product)}</Text>
            <Text style={s.text}>{formatBRL(l.product.price * l.quantity)}</Text>
            <QuantityControl quantity={l.quantity} onChange={(n) => setQty(l.product, n)} />
          </View>
        ))}
        {lines.length > 0 && <Text style={s.price}>Total: {formatBRL(total)}</Text>}
        <Text style={s.text}>O pagamento é feito somente na hora da entrega.</Text>
        <Button label="Continuar" onPress={() => setStep('data')} />
        <Button label="Escolher mais produtos" outline onPress={goProducts} />
      </ScrollView>
    );
  }

  if (step === 'data') {
    const field = (key: keyof CustomerData, label: string, props: object = {}) => (
      <View>
        <Text style={s.label}>{label}</Text>
        <TextInput
          style={s.input} value={customer[key]} accessibilityLabel={label} maxLength={100}
          onChangeText={(t) => {
            const clean = key === 'phone' ? onlyDigits(t) : key === 'name' ? t.replace(/[^a-zA-ZÀ-ÿ\s]/g, '') : t;
            setCustomer({ ...customer, [key]: clean });
          }} {...props}
        />
        {!!errors[key] && <Text style={s.error}>{errors[key]}</Text>}
      </View>
    );
    const addrField = (key: keyof StructuredAddress, label: string, props: object = {}) => (
      <View>
        <Text style={s.label}>{label}</Text>
        <TextInput
          style={s.input} value={newAddr[key] ?? ''} accessibilityLabel={label} maxLength={100}
          onChangeText={(t) => setNewAddr({ ...newAddr, [key]: t })} {...props}
        />
        {!!addrErrors[key] && <Text style={s.error}>{addrErrors[key]}</Text>}
      </View>
    );
    return (
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Seus dados para entrega</Text>
        {field('name', 'Nome completo', { autoCapitalize: 'words', autoComplete: 'name' })}
        {field('phone', 'Telefone com DDD', { keyboardType: 'phone-pad', autoComplete: 'tel' })}

        <Text style={[s.label, { marginTop: 18 }]}>Endereço de entrega</Text>
        {savedAddresses.map((addr) => {
          const active = selectedAddrId === addr.id;
          return (
            <Pressable
              key={addr.id}
              onPress={() => setSelectedAddrId(addr.id)}
              style={[s.card, active && { borderColor: '#064E3B', backgroundColor: '#E8F5E9' }]}
            >
              <Text style={[s.text, s.bold]}>{active ? '✔ ' : '○ '}{formatAddress(addr)}</Text>
              <Pressable
                onPress={() => removeAddress(addr.id)}
                style={{ marginTop: 8, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#FEE2E2' }}
              >
                <Text style={{ color: '#B00020', fontSize: 18, fontWeight: '700' }}>Remover endereço</Text>
              </Pressable>
            </Pressable>
          );
        })}

        {savedAddresses.length > 0 && selectedAddrId !== 'new' && (
          <Button label="+ Cadastrar outro endereço" outline onPress={() => setSelectedAddrId('new')} />
        )}

        {selectedAddrId === 'new' && (
          <View style={{ marginTop: 8 }}>
            {addrField('street', 'Rua ou Avenida', { autoCapitalize: 'words' })}
            {addrField('number', 'Número', { keyboardType: 'default' })}
            {addrField('neighborhood', 'Bairro', { autoCapitalize: 'words' })}
            {addrField('complement', 'Complemento (opcional: casa, apto)', { autoCapitalize: 'sentences' })}
            {addrField('city', 'Cidade', { autoCapitalize: 'words' })}
          </View>
        )}

        <Button label="Revisar pedido" onPress={goReview} />
        <Button label="Voltar" outline onPress={() => setStep('cart')} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.title}>Confira seu pedido</Text>
      {listPhoto && (
        <View style={s.card}>
          <Text style={[s.text, s.bold, { marginBottom: 8 }]}>Lista de compras por foto</Text>
          <Image source={{ uri: listPhoto }} style={{ width: '100%', height: 180, borderRadius: 12 }} resizeMode="contain" />
        </View>
      )}
      {lines.map((l) => (
        <Text key={l.product.id} style={s.text}>{l.quantity}x {l.product.name}</Text>
      ))}
      {lines.length > 0 ? (
        <Text style={s.price}>Total: {formatBRL(total)}</Text>
      ) : (
        <Text style={s.text}>O valor será informado pelo mercado na entrega.</Text>
      )}
      <Text style={s.text}>Pagamento na entrega.</Text>
      <View style={s.card}>
        <Text style={[s.text, s.bold]}>{customer.name}</Text>
        <Text style={s.text}>{customer.phone}</Text>
        <Text style={s.text}>{customer.address}</Text>
      </View>
      {!!sendError && <Text style={s.error}>{sendError}</Text>}
      <Button label={sending ? 'Enviando...' : 'Fazer pedido'} disabled={sending} onPress={() => Alert.alert('Fazer pedido?', 'Os dados estão corretos?', [
        { text: 'Não, voltar', style: 'cancel' },
        { text: 'Sim, fazer pedido', onPress: send },
      ])} />
      <Button label="Corrigir meus dados" outline onPress={() => setStep('data')} />
    </ScrollView>
  );
}

/* ---------------- MEU PEDIDO / HISTÓRICO ---------------- */
interface ClientOrder {
  id: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  marketName?: string;
  listPhoto?: string;
  deliveryAddress?: string;
  createdAt?: Timestamp;
}

function ClientOrderCard({ order, onReorder }: { order: ClientOrder; onReorder: (items: OrderItem[]) => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (order.status !== 'preparando' && order.status !== 'enviado') return;
    return onSnapshot(
      doc(db, 'orders', order.id, 'secrets', 'delivery'),
      (snap) => setCode(snap.exists() ? String(snap.data().code) : null),
      () => setError('Não foi possível carregar o código.'),
    );
  }, [order.id, order.status]);

  function cancelOrder() {
    Alert.alert('Cancelar pedido?', 'Tem certeza que deseja cancelar este pedido?', [
      { text: 'Não', style: 'cancel' },
      {
        text: 'Sim, cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'orders', order.id), { status: 'cancelado', updatedAt: serverTimestamp() });
          } catch {
            setError('Não foi possível cancelar o pedido.');
          }
        },
      },
    ]);
  }

  const index = (ORDER_STATUSES as readonly string[]).indexOf(order.status);

  return (
    <View style={[s.card, order.status === 'cancelado' && { borderColor: '#B00020', backgroundColor: '#FEF2F2' }]}>
      <Text style={[s.text, s.bold, { color: '#064E3B', marginBottom: 4 }]}>Pedido {formatOrderNumber(order.id)}</Text>
      {!!order.marketName && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <Ionicons name="storefront-outline" size={18} color="#374151" />
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#374151' }}>{order.marketName}</Text>
        </View>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
      {order.status === 'cancelado' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Ionicons name="close-circle" size={24} color="#B00020" />
          <Text style={[s.text, s.bold, { color: '#B00020' }]}>Pedido cancelado</Text>
        </View>
      ) : (
        <Text style={[s.text, s.bold, { marginBottom: 6 }]}>{STATUS_CLIENT_MESSAGES[order.status]}</Text>
      )}

      {order.status !== 'cancelado' && order.status !== 'entregue' && (
        <View style={{ marginVertical: 8 }}>
          {ORDER_STATUSES.map((st, i) => (
            <Text key={st} style={[s.step, i === index && s.bold, i > index && { opacity: 0.5 }]}>
              {i < index ? '✔ ' : i === index ? '➜ ' : '○ '}{STATUS_LABELS[st]}
            </Text>
          ))}
        </View>
      )}

      {(order.status === 'preparando' || order.status === 'enviado') && (
        <View style={[s.card, { backgroundColor: '#E8F5E9', borderColor: '#064E3B', marginTop: 8 }]}>
          <Text style={[s.text, s.bold]}>Seu código de entrega:</Text>
          <Text style={s.code} accessibilityLabel={`Código ${code ? code.split('').join(' ') : ''}`}>{code ?? '...'}</Text>
          <Text style={s.text}>Mostre este código ao entregador. Não diga a ninguém antes da entrega.</Text>
        </View>
      )}

      <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E5E7EB' }}>
        {order.listPhoto && (
          <Image source={{ uri: order.listPhoto }} style={{ width: '100%', height: 160, borderRadius: 12, marginBottom: 8 }} resizeMode="contain" />
        )}
        {order.items.map((i) => (
          <Text key={i.productId} style={s.text}>{i.quantity}x {i.name}</Text>
        ))}
        {order.items.length > 0 && <Text style={[s.price, { marginTop: 4 }]}>Total: {formatBRL(order.total)}</Text>}
      </View>

      {order.status === 'aguardando_confirmacao' && <Button label="Cancelar pedido" outline onPress={cancelOrder} />}
      {(order.status === 'entregue' || order.status === 'cancelado') && (
        <Button label="Pedir novamente" onPress={() => onReorder(order.items)} />
      )}
    </View>
  );
}

export function MyOrderScreen({ goProducts, onReorder }: {
  orderId?: string | null; goProducts: () => void; onFinished?: () => void; onReorder: (items: OrderItem[]) => void;
}) {
  const [orders, setOrders] = useState<ClientOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let unsub: (() => void) | undefined;
    ensureSignedIn()
      .then((uid) => {
        const q = query(collection(db, 'orders'), where('customerUid', '==', uid));
        unsub = onSnapshot(
          q,
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ClientOrder, 'id'>) }))
              .filter((o) => isOrderStatus(o.status));
            list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
            setOrders(list);
            setLoading(false);
          },
          () => { setError('Não foi possível carregar seus pedidos. Verifique a internet.'); setLoading(false); },
        );
      })
      .catch(() => { setError('Não foi possível conectar.'); setLoading(false); });
    return () => unsub?.();
  }, []);

  if (loading) {
    return (
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Meus pedidos</Text>
        <Text style={s.text}>Carregando...</Text>
      </ScrollView>
    );
  }

  if (orders.length === 0) {
    return (
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Meus pedidos</Text>
        {!!error && <Text style={s.error}>{error}</Text>}
        <Text style={s.text}>Você ainda não fez nenhum pedido.</Text>
        <Button label="Escolher produtos" onPress={goProducts} />
      </ScrollView>
    );
  }

  const term = search.trim().toLowerCase();
  const filtered = orders.filter((o) => {
    const matchSearch = !term
      || formatOrderNumber(o.id).toLowerCase().includes(term)
      || o.items.some((i) => i.name.toLowerCase().includes(term));
    if (term) return matchSearch;
    return !statusFilter || o.status === statusFilter;
  });

  const SHORT_FILTERS: { key: OrderStatus | null; label: string }[] = [
    { key: null, label: 'Todos' },
    { key: 'aguardando_confirmacao', label: 'Aguardando' },
    { key: 'preparando', label: 'Preparando' },
    { key: 'enviado', label: 'Enviados' },
    { key: 'entregue', label: 'Entregues' },
    { key: 'cancelado', label: 'Cancelados' },
  ];

  return (
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Meus pedidos ({filtered.length})</Text>
      {!!error && <Text style={s.error}>{error}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          style={[s.input, { flex: 1, marginBottom: 0 }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Nº do pedido ou produto"
          placeholderTextColor="#4B5563"
          accessibilityLabel="Buscar pedido"
        />
        {!!term && (
          <Pressable
            onPress={() => setSearch('')}
            accessibilityRole="button"
            accessibilityLabel="Limpar busca"
            style={{ minHeight: 60, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#E5E7EB', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#1A1A1A' }}>Limpar</Text>
          </Pressable>
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginVertical: 12 }}>
        {SHORT_FILTERS.map((f) => {
          const active = statusFilter === f.key && !term;
          const count = f.key === null ? orders.length : orders.filter((o) => o.status === f.key).length;
          return (
            <Pressable
              key={String(f.key)}
              onPress={() => { setSearch(''); setStatusFilter(f.key); }}
              accessibilityRole="button"
              style={{
                width: '48.5%', minHeight: 54, borderRadius: 14, marginBottom: 8,
                paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center',
                backgroundColor: active ? '#064E3B' : '#F3F4F6',
                borderWidth: 2, borderColor: active ? '#064E3B' : '#D1D5DB',
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: '800', color: active ? '#FFFFFF' : '#1A1A1A', textAlign: 'center' }}>
                {f.label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </View>
      {filtered.length === 0 && <Text style={s.text}>Nenhum pedido encontrado.</Text>}
      {filtered.map((o) => <ClientOrderCard key={o.id} order={o} onReorder={onReorder} />)}
    </ScrollView>
  );
}

/* ---------------- PERFIL DO CLIENTE ---------------- */
export function CustomerProfileScreen({ customer, setCustomer, onBack }: {
  customer: CustomerData; setCustomer: (c: CustomerData) => void; onBack: () => void;
}) {
  const [savedAddresses, setSavedAddresses] = useState<(StructuredAddress & { id: string })[]>([]);
  const [newAddr, setNewAddr] = useState<StructuredAddress>({
    street: '', number: '', neighborhood: '', complement: '', city: '',
  });
  const [addingAddr, setAddingAddr] = useState(false);
  const [addrErrors, setAddrErrors] = useState<AddressErrors>({});
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let unsub: (() => void) | undefined;
    ensureSignedIn()
      .then((uid) => {
        unsub = onSnapshot(collection(db, 'customers', uid, 'addresses'), (snap) => {
          setSavedAddresses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as StructuredAddress) })));
        });
      })
      .catch(() => {});
    return () => unsub?.();
  }, []);

  async function saveNewAddress() {
    const err = validateAddress(newAddr);
    setAddrErrors(err);
    if (Object.keys(err).length > 0) return;
    try {
      const uid = await ensureSignedIn();
      await addDoc(collection(db, 'customers', uid, 'addresses'), {
        street: newAddr.street.trim(),
        number: newAddr.number.trim(),
        neighborhood: newAddr.neighborhood.trim(),
        complement: newAddr.complement.trim(),
        city: newAddr.city.trim(),
        createdAt: serverTimestamp(),
      });
      setNewAddr({ street: '', number: '', neighborhood: '', complement: '', city: '' });
      setAddingAddr(false);
      setMsg('Endereço salvo!');
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o endereço.');
    }
  }

  function removeAddress(id: string) {
    Alert.alert('Remover endereço?', 'Este endereço será apagado da sua lista.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            const uid = await ensureSignedIn();
            await deleteDoc(doc(db, 'customers', uid, 'addresses', id));
          } catch {}
        },
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Meus dados</Text>
      {!!msg && <Text style={[s.text, s.bold, { color: '#064E3B', marginBottom: 8 }]}>{msg}</Text>}
      <Text style={s.label}>Nome completo</Text>
      <TextInput
        style={s.input} value={customer.name} maxLength={100} autoCapitalize="words"
        onChangeText={(t) => { setCustomer({ ...customer, name: t.replace(/[^a-zA-ZÀ-ÿ\s]/g, '') }); setMsg('Dados salvos!'); }}
      />
      <Text style={s.label}>Telefone com DDD</Text>
      <TextInput
        style={s.input} value={customer.phone} maxLength={13} keyboardType="number-pad"
        onChangeText={(t) => { setCustomer({ ...customer, phone: onlyDigits(t) }); setMsg('Dados salvos!'); }}
      />

      <Text style={[s.label, { marginTop: 18 }]}>Meus endereços salvos</Text>
      {savedAddresses.length === 0 && <Text style={s.text}>Nenhum endereço salvo ainda.</Text>}
      {savedAddresses.map((addr) => (
        <View key={addr.id} style={s.card}>
          <Text style={[s.text, s.bold]}>{formatAddress(addr)}</Text>
          <Pressable
            onPress={() => removeAddress(addr.id)}
            style={{ marginTop: 8, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#FEE2E2' }}
          >
            <Text style={{ color: '#B00020', fontSize: 18, fontWeight: '700' }}>Remover endereço</Text>
          </Pressable>
        </View>
      ))}

      {!addingAddr ? (
        <Button label="+ Adicionar novo endereço" outline onPress={() => setAddingAddr(true)} />
      ) : (
        <View style={s.card}>
          <Text style={s.label}>Rua ou Avenida</Text>
          <TextInput style={s.input} value={newAddr.street} onChangeText={(t) => setNewAddr({ ...newAddr, street: t })} />
          {!!addrErrors.street && <Text style={s.error}>{addrErrors.street}</Text>}
          <Text style={s.label}>Número</Text>
          <TextInput style={s.input} value={newAddr.number} onChangeText={(t) => setNewAddr({ ...newAddr, number: t })} />
          {!!addrErrors.number && <Text style={s.error}>{addrErrors.number}</Text>}
          <Text style={s.label}>Bairro</Text>
          <TextInput style={s.input} value={newAddr.neighborhood} onChangeText={(t) => setNewAddr({ ...newAddr, neighborhood: t })} />
          {!!addrErrors.neighborhood && <Text style={s.error}>{addrErrors.neighborhood}</Text>}
          <Text style={s.label}>Complemento (opcional)</Text>
          <TextInput style={s.input} value={newAddr.complement} onChangeText={(t) => setNewAddr({ ...newAddr, complement: t })} />
          <Text style={s.label}>Cidade</Text>
          <TextInput style={s.input} value={newAddr.city} onChangeText={(t) => setNewAddr({ ...newAddr, city: t })} />
          {!!addrErrors.city && <Text style={s.error}>{addrErrors.city}</Text>}
          <Button label="Salvar endereço" onPress={saveNewAddress} />
          <Button label="Cancelar" outline onPress={() => setAddingAddr(false)} />
        </View>
      )}

      <Button label="Voltar para produtos" onPress={onBack} />
    </ScrollView>
  );
}
