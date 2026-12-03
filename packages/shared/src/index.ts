// Tipos e regras compartilhados entre o app (clientes) e o site (mercado).

export const ORDER_STATUSES = [
  'aguardando_confirmacao',
  'preparando',
  'enviado',
  'entregue',
] as const;

export const ALL_ORDER_STATUSES = [...ORDER_STATUSES, 'cancelado'] as const;

export type OrderStatus = (typeof ALL_ORDER_STATUSES)[number];

/** Nomes das fases (usados no site do mercado). */
export const STATUS_LABELS: Record<OrderStatus, string> = {
  aguardando_confirmacao: 'Aguardando confirmação do pedido',
  preparando: 'Preparando pedido',
  enviado: 'Pedido enviado',
  entregue: 'Pedido entregue',
  cancelado: 'Pedido cancelado',
};

/** Frases curtas e claras para o cliente idoso (usadas no app). */
export const STATUS_CLIENT_MESSAGES: Record<OrderStatus, string> = {
  aguardando_confirmacao: 'Estamos esperando o mercado confirmar o seu pedido.',
  preparando: 'O mercado confirmou! Estão separando as suas compras.',
  enviado: 'Seu pedido saiu para entrega. Tenha o código em mãos.',
  entregue: 'Pedido entregue. Obrigado pela compra!',
  cancelado: 'Este pedido foi cancelado.',
};

export const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  aguardando_confirmacao: 'preparando',
  preparando: 'enviado',
  enviado: 'entregue',
  entregue: null,
  cancelado: null,
};

export const PRODUCT_CATEGORIES = [
  { id: 'mercearia', label: 'Mercearia', emoji: '🍚' },
  { id: 'hortifruti', label: 'Frutas e Verduras', emoji: '🍌' },
  { id: 'padaria', label: 'Padaria', emoji: '🥖' },
  { id: 'carnes', label: 'Carnes', emoji: '🥩' },
  { id: 'bebidas', label: 'Bebidas', emoji: '🥤' },
  { id: 'laticinios', label: 'Frios', emoji: '🧀' },
  { id: 'limpeza', label: 'Limpeza', emoji: '🧽' },
  { id: 'higiene', label: 'Higiene', emoji: '🧻' },
] as const;

export function categoryEmoji(id?: string): string {
  return PRODUCT_CATEGORIES.find((c) => c.id === id)?.emoji ?? '🛒';
}

export interface DaySchedule {
  open: boolean;
  openTime: string;
  closeTime: string;
}

export interface Market {
  id: string;
  name: string;
  address: string;
  phone: string;
  logoUrl?: string;
  isActive?: boolean;
  forceOpen?: boolean;
  schedule?: Record<string, DaySchedule>;
  openDays?: number[];
  openTime?: string;
  closeTime?: string;
}

export const WEEK_DAYS = [
  { id: 0, short: 'Dom' },
  { id: 1, short: 'Seg' },
  { id: 2, short: 'Ter' },
  { id: 3, short: 'Qua' },
  { id: 4, short: 'Qui' },
  { id: 5, short: 'Sex' },
  { id: 6, short: 'Sáb' },
] as const;

export function isMarketOpenNow(m: Market, now = new Date()): boolean {
  if (m.isActive === false) return false;
  if (m.forceOpen === true) return true;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (m.schedule) {
    const day = m.schedule[String(now.getDay())];
    if (!day || !day.open) return false;
    return hhmm >= day.openTime && hhmm <= day.closeTime;
  }
  if (!m.openDays || !m.openTime || !m.closeTime) return true;
  if (!m.openDays.includes(now.getDay())) return false;
  return hhmm >= m.openTime && hhmm <= m.closeTime;
}

export function formatMarketSchedule(m: Market, now = new Date()): string {
  if (m.schedule) {
    const today = m.schedule[String(now.getDay())];
    if (today?.open) return `Hoje: ${today.openTime} às ${today.closeTime}`;
    const openLabels = WEEK_DAYS.filter((w) => m.schedule?.[String(w.id)]?.open).map((w) => w.short);
    return openLabels.length > 0 ? `Abre: ${openLabels.join(', ')}` : '';
  }
  if (!m.openDays?.length || !m.openTime || !m.closeTime) return '';
  const days = m.openDays.map((d) => WEEK_DAYS.find((w) => w.id === d)?.short ?? '').filter(Boolean).join(', ');
  return `${days} • ${m.openTime} às ${m.closeTime}`;
}

export interface Product {
  id: string;
  marketId?: string;
  category?: string;
  name: string;
  brand?: string | null;
  barcode?: string | null;
  price: number;
  unit: string;
  imageUrl: string;
  available: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface CustomerData {
  name: string;
  phone: string;
  address: string;
}

export interface StructuredAddress {
  id?: string;
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
  city: string;
}

export function formatAddress(a: StructuredAddress): string {
  const comp = a.complement.trim() ? ` (${a.complement.trim()})` : '';
  return `${a.street.trim()}, ${a.number.trim()}${comp} - ${a.neighborhood.trim()}, ${a.city.trim()}`.slice(0, 250);
}

export type AddressErrors = Partial<Record<keyof StructuredAddress, string>>;

export function validateAddress(a: StructuredAddress): AddressErrors {
  const errors: AddressErrors = {};
  if (a.street.trim().length < 2) errors.street = 'Escreva o nome da rua ou avenida.';
  if (a.number.trim().length < 1) errors.number = 'Escreva o número (ou "S/N").';
  if (a.neighborhood.trim().length < 2) errors.neighborhood = 'Escreva o bairro.';
  if (a.city.trim().length < 2) errors.city = 'Escreva a cidade.';
  return errors;
}

export const CODE_LENGTH = 4;

/**
 * Gera código numérico aleatório sem viés (rejection sampling).
 * Recebe a função de aleatoriedade segura da plataforma (crypto.getRandomValues
 * no site, expo-crypto no app) para nunca usar Math.random.
 */
export function generateVerificationCode(
  getRandomValues: (array: Uint32Array) => Uint32Array,
): string {
  const range = 10 ** CODE_LENGTH;
  const limit = Math.floor(0x100000000 / range) * range;
  const buffer = new Uint32Array(1);
  for (;;) {
    getRandomValues(buffer);
    if (buffer[0] < limit) {
      return String(buffer[0] % range).padStart(CODE_LENGTH, '0');
    }
  }
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function calcTotal(items: Pick<OrderItem, 'price' | 'quantity'>[]): number {
  const cents = items.reduce((sum, i) => sum + Math.round(i.price * 100) * i.quantity, 0);
  return cents / 100;
}

export function formatOrderNumber(orderId: string): string {
  return `#${orderId.slice(0, 6).toUpperCase()}`;
}

export function formatProductName(p: { name: string; brand?: string | null }): string {
  return p.brand?.trim() ? `${p.name} — Marca: ${p.brand.trim()}` : p.name;
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export type CustomerErrors = Partial<Record<keyof CustomerData, string>>;

/** Mensagens de erro em linguagem simples, sem termos técnicos. */
export function validateCustomer(data: CustomerData): CustomerErrors {
  const errors: CustomerErrors = {};
  if (data.name.trim().length < 3) {
    errors.name = 'Escreva o seu nome completo.';
  }
  const phone = onlyDigits(data.phone);
  if (phone.length < 10 || phone.length > 13) {
    errors.phone = 'Escreva o telefone com DDD. Exemplo: 11 91234-5678.';
  }
  if (data.address.trim().length < 5) {
    errors.address = 'Escreva a rua, número e bairro.';
  }
  return errors;
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ALL_ORDER_STATUSES as readonly string[]).includes(value);
}
