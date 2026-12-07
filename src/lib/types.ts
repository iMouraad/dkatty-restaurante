export type Role = "admin" | "mesero" | "cocina" | "caja";
export type OrderStatus = "nuevo" | "preparando" | "listo" | "entregado" | "cancelado";
export type CallType = "atencion" | "cuenta";
export type PaymentMethod = "efectivo" | "tarjeta" | "transferencia";

export interface Category {
  id: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  active: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  ingredients: string | null;
  price: number;
  image_url: string | null;
  available: boolean;
  sort_order: number;
}

/** Lo que se elige en un plato: "Presa de pollo" (una, obligatoria) o "Extras" (varios, opcional) */
export interface OptionGroup {
  id: string;
  name: string;
  required: boolean;
  max_select: number;
  sort_order: number;
  /** Grupo del almuerzo del día ("Sopa de hoy"): sus opciones cambian cada día */
  daily: boolean;
}

/** El almuerzo del día publicado y los platos y grupos que lo forman */
export interface DailyLunch {
  /** Día publicado (AAAA-MM-DD, hora de Ecuador). Otro día = no hay almuerzo todavía */
  served_on: string | null;
  published_at: string | null;
  full_product: string | null;
  soup_product: string | null;
  main_product: string | null;
  soup_group: string | null;
  main_group: string | null;
}

export interface MenuOption {
  id: string;
  group_id: string;
  name: string;
  /** Recargo, p. ej. 1.00 por "Con moro" */
  price_delta: number;
  /** false cuando se acabó (por ejemplo, ya no hay piernas) */
  available: boolean;
  sort_order: number;
}

export interface ProductOptionGroup {
  product_id: string;
  group_id: string;
  sort_order: number;
}

export interface DiningTable {
  id: string;
  number: number;
  name: string | null;
  qr_token: string;
  seats: number;
  active: boolean;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  notes: string | null;
  subtotal: number;
  /** Se empaca para llevar (se cobra en la misma cuenta) */
  to_go: boolean;
  to_go_fee: number;
  /** Presas y extras elegidos, copiados al momento de la venta */
  options: { group: string; name: string; price: number }[];
  /** Lo elegido en una línea, p. ej. "Pierna · Con moro" */
  options_label: string | null;
  options_price: number;
  /** Foto del plato, cuando se pide junto con el producto */
  products?: { image_url: string | null } | null;
}

export interface Order {
  id: number;
  table_id: string;
  source: "cliente" | "mesero";
  waiter_id: string | null;
  status: OrderStatus;
  notes: string | null;
  total: number;
  /** Número de envío a cocina dentro de la cuenta abierta de la mesa: 1, 2, 3... */
  round: number;
  created_at: string;
  ready_at: string | null;
  delivered_at: string | null;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  order_items?: OrderItem[];
  dining_tables?: { number: number } | null;
}

export interface WaiterCall {
  id: number;
  table_id: string;
  type: CallType;
  status: "pendiente" | "atendida";
  created_at: string;
  /** Última vez que el cliente tocó el timbre (se renueva si vuelve a llamar) */
  last_called_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  role: Role;
  active: boolean;
}

/** clave -> cantidad. La clave es el id del producto, con "~opciones" si lleva presa o extras, y ":llevar" si es para llevar */
export type Cart = Record<string, number>;

export interface CashSession {
  id: number;
  opened_by: string;
  opened_at: string;
  opening_amount: number;
  closed_at: string | null;
  expected_cash: number | null;
  counted_cash: number | null;
}

export interface CashMovement {
  id: number;
  session_id: number;
  kind: "retiro" | "ingreso";
  amount: number;
  reason: string;
  detail: string | null;
  created_by: string;
  created_at: string;
}

export interface Payment {
  id: number;
  session_id: number;
  table_id: string;
  method: PaymentMethod;
  amount: number;
  received: number | null;
  change: number | null;
  /** Platos cobrados cuando se divide por platos */
  items: { item_id: number; quantity: number }[] | null;
  settled_at: string | null;
  created_by: string;
  created_at: string;
}
