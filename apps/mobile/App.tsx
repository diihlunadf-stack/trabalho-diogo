import { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CustomerData, Market, OrderItem, Product } from '@mercado/shared';
import { STORE_NAME, ensureSignedIn, firebaseConfigured } from './src/firebase';
import { CartScreen, CustomerProfileScreen, MyOrderScreen, ProductsScreen, type CartMap } from './src/screens';
import { s } from './src/theme';

type Tab = 'produtos' | 'carrinho' | 'pedido' | 'perfil';
const TABS: { key: Tab; label: string }[] = [
  { key: 'produtos', label: 'Produtos' },
  { key: 'carrinho', label: 'Carrinho' },
  { key: 'pedido', label: 'Pedidos' },
];
const CUSTOMER_KEY = 'customer';
const ORDER_KEY = 'orderId';

function MainApp() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('produtos');
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
  const [cart, setCart] = useState<CartMap>({});
  const [listPhoto, setListPhoto] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerData>({ name: '', phone: '', address: '' });
  const [orderId, setOrderId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [fatal, setFatal] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [c, o] = await Promise.all([AsyncStorage.getItem(CUSTOMER_KEY), AsyncStorage.getItem(ORDER_KEY)]);
        if (c) setCustomer({ name: '', phone: '', address: '', ...JSON.parse(c) });
        if (o) setOrderId(o);
        if (firebaseConfigured) await ensureSignedIn();
      } catch {
        setFatal('Não foi possível conectar. Verifique a internet e abra o aplicativo de novo.');
      }
      setReady(true);
    })();
  }, []);

  function setQty(product: Product, quantity: number) {
    setCart((prev) => {
      const next = { ...prev };
      if (quantity <= 0) delete next[product.id];
      else next[product.id] = { product, quantity };
      return next;
    });
  }

  function saveCustomer(c: CustomerData) {
    setCustomer(c);
    AsyncStorage.setItem(CUSTOMER_KEY, JSON.stringify(c)).catch(() => {});
  }

  function ordered(id: string) {
    setOrderId(id);
    setCart({});
    setListPhoto(null);
    AsyncStorage.setItem(ORDER_KEY, id).catch(() => {});
    setTab('pedido');
  }

  function reorder(items: OrderItem[]) {
    const next: CartMap = {};
    for (const i of items) {
      next[i.productId] = {
        product: { id: i.productId, name: i.name, price: i.price, unit: 'un', imageUrl: '', available: true },
        quantity: i.quantity,
      };
    }
    setCart(next);
    setTab('carrinho');
  }

  if (!firebaseConfigured) {
    return <View style={[s.screen, { paddingTop: insets.top }]}><Text style={[s.text, { padding: 20 }]}>Configure o arquivo .env (seção APLICATIVO) e reinicie. Veja o README.</Text></View>;
  }
  if (!ready) return <View style={[s.screen, { paddingTop: insets.top }]}><Text style={[s.text, { padding: 20 }]}>Carregando...</Text></View>;

  const count = Object.values(cart).reduce((n, i) => n + i.quantity, 0);

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      <View style={[s.header, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: insets.top + 10 }]}>
        {selectedMarket ? (
          <Pressable
            onPress={() => { setSelectedMarket(null); setTab('produtos'); }}
            accessibilityRole="button"
            accessibilityLabel="Trocar de mercado"
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-back" size={28} color="#FFFFFF" />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Image source={require('./assets/logo.png')} style={{ width: 140, height: 42 }} resizeMode="contain" accessibilityLabel={STORE_NAME} />
        </View>
        <Pressable
          onPress={() => setTab(tab === 'perfil' ? 'produtos' : 'perfil')}
          accessibilityRole="button"
          accessibilityLabel="Meu perfil"
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="person-circle-outline" size={34} color={tab === 'perfil' ? '#00E676' : '#FFFFFF'} />
        </Pressable>
      </View>
      {!!fatal && <Text style={[s.error, { padding: 12 }]}>{fatal}</Text>}
      <View style={{ flex: 1 }}>
        {tab === 'produtos' && (
          <ProductsScreen
            selectedMarket={selectedMarket}
            onSelectMarket={(m) => { setCart({}); setListPhoto(null); setSelectedMarket(m); }}
            onClearMarket={() => setSelectedMarket(null)}
            cart={cart} setQty={setQty} goCart={() => setTab('carrinho')}
            onPickListPhoto={(photo) => { setListPhoto(photo); setTab('carrinho'); }}
          />
        )}
        {tab === 'carrinho' && (
          <CartScreen
            selectedMarket={selectedMarket}
            cart={cart} setQty={setQty} customer={customer} setCustomer={saveCustomer}
            listPhoto={listPhoto} clearListPhoto={() => setListPhoto(null)}
            onOrdered={ordered} goProducts={() => setTab('produtos')}
          />
        )}
        {tab === 'pedido' && <MyOrderScreen goProducts={() => setTab('produtos')} onReorder={reorder} />}
        {tab === 'perfil' && (
          <CustomerProfileScreen
            customer={customer}
            setCustomer={saveCustomer}
            onBack={() => setTab('produtos')}
          />
        )}
      </View>
      <View style={[s.tabBar, { paddingBottom: insets.bottom }]}>
        {TABS.map((t) => (
          <Pressable
            key={t.key} accessibilityRole="button" accessibilityLabel={t.label}
            style={[s.tab, tab === t.key && s.tabActive]} onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && s.tabTextActive]}>
              {t.label}{t.key === 'carrinho' && count > 0 ? ` (${count})` : ''}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}
