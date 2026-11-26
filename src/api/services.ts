// Every backend endpoint the app uses, grouped by feature.
import { api } from './client';
import type {
  ActiveAuction, AdminOrder, AdminOrdersPage, AdminStats, AreaCheck, AuditEntry, AuthUser, BidHistoryEntry,
  CactusDetail, CactusListItem, CartItem, Category, CodeSent, CreateOrderPayload, CreatedOrder, DeliveryList,
  DeliveryPerson, GeoPoint, MyBid, MyOrder, OrderDetail, OrderView, PagedResult, PendingOrder, RazorpayParams,
  RazorpaySuccess, StoreConfig, Tracking,
} from '@/lib/types';

export const configApi = {
  get: () => api<StoreConfig>('/api/config'),
};

export const authApi = {
  login:    (email: string, password: string) =>
    api<{ user: AuthUser; token: string }>('/api/auth/login', { method: 'POST', body: { email, password } }),
  /** Sign-up step 1: emails a 6-digit code to the Gmail address */
  register: (username: string, email: string, password: string) =>
    api<CodeSent & { otpRequired: true }>('/api/auth/register', { method: 'POST', body: { username, email, password } }),
  /** Sign-up step 2: the code creates the account and signs in */
  verifyCode: (email: string, code: string) =>
    api<{ user: AuthUser; token: string }>('/api/auth/register/verify', { method: 'POST', body: { email, code } }),
  resendCode: (email: string) =>
    api<{ sent: boolean; resendInSeconds: number }>('/api/auth/register/resend', { method: 'POST', body: { email } }),
  /** Google sign-in: swap the one-time code (plus our PKCE secret) for a login token */
  googleExchange: (code: string, verifier: string) =>
    api<{ user: AuthUser; token: string }>('/api/auth/google/exchange', { method: 'POST', body: { code, verifier } }),
  me:       () => api<AuthUser>('/api/auth/me'),
  logout:   () => api<{ message: string }>('/api/auth/logout', { method: 'POST' }),
  myBids:   () => api<MyBid[]>('/api/auth/my-bids'),
  myOrders: () => api<MyOrder[]>('/api/auth/my-orders'),
};

export const catalogApi = {
  categories: () => api<Category[]>('/api/categories'),
  list: (params: { page: number; limit?: number; categoryId?: number; search?: string }) =>
    api<PagedResult<CactusListItem>>('/api/cactus', {
      query: { page: params.page, limit: params.limit ?? 12, categoryId: params.categoryId, search: params.search?.trim() },
    }),
  detail: (id: number) => api<CactusDetail>(`/api/cactus/${id}`),
  /** "Notify me when it's back in stock" */
  notifyState: (id: number) => api<{ subscribed: boolean }>(`/api/cactus/${id}/notify-me`),
  notifyMe:    (id: number, on: boolean) => api<{ subscribed: boolean }>(`/api/cactus/${id}/notify-me`, { method: on ? 'POST' : 'DELETE' }),
};

export const auctionApi = {
  active:  () => api<ActiveAuction[]>('/api/auctions/active'),
  history: (cactusId: number) => api<BidHistoryEntry[]>(`/api/auction/history/${cactusId}`),
  bid:     (cactusId: number, amount: number) =>
    api<{ id: number; amount: number; placedAt: string; username: string }>('/api/auction/bid', {
      method: 'POST', body: { cactusId, amount },
    }),
};

export const cartApi = {
  get:    () => api<CartItem[]>('/api/cart'),
  add:    (cactusId: number, quantity = 1) => api('/api/cart', { method: 'POST', body: { cactusId, quantity } }),
  update: (cactusId: number, quantity: number) => api(`/api/cart/${cactusId}`, { method: 'PUT', body: { quantity } }),
  remove: (cactusId: number) => api(`/api/cart/${cactusId}`, { method: 'DELETE' }),
  clear:  () => api('/api/cart', { method: 'DELETE' }),
};

export const orderApi = {
  create: (payload: CreateOrderPayload) => api<CreatedOrder>('/api/orders', { method: 'POST', body: payload }),
  get:    (id: number) => api<OrderDetail>(`/api/orders/${id}`),
  /** Re-open Razorpay payment for an unpaid order (the server reuses the same Razorpay order). */
  pay:    (id: number) => api<{ orderId: number; razorpay: RazorpayParams }>(`/api/orders/${id}/pay`, { method: 'POST' }),
  /** Timeline, delivery date, delivery person: only for the customer who ordered */
  tracking: (id: number) => api<Tracking>(`/api/orders/${id}/tracking`),
  /** Cancel (until it leaves the nursery). Products are non-refundable. */
  cancel:   (id: number) => api<{ cancelled: boolean; orderNumber: string }>(`/api/orders/${id}/cancel`, { method: 'POST' }),
};

export const deliveryApi = {
  /** Do we deliver here? (within 40 km of the nursery) */
  check:     (address: { line1: string; city: string; state: string; zip: string }, location?: GeoPoint | null) =>
    api<AreaCheck>('/api/delivery/check', { method: 'POST', body: { address, location } }),
  /** Delivery staff: orders assigned to me */
  myOrders:  () => api<DeliveryList>('/api/delivery/orders'),
  delivered: (orderId: number) => api<{ delivered: boolean }>(`/api/delivery/orders/${orderId}/delivered`, { method: 'POST' }),
};

export const paymentApi = {
  /** Confirm a Razorpay payment. The server checks the signature before marking the order paid. */
  verify: (orderId: number, r: RazorpaySuccess) =>
    api<{ paid: boolean; orderId: number; orderNumber: string }>('/api/payments/razorpay/verify', {
      method: 'POST',
      body: {
        orderId,
        razorpayOrderId:   r.razorpay_order_id,
        razorpayPaymentId: r.razorpay_payment_id,
        razorpaySignature: r.razorpay_signature,
      },
    }),
};

export const adminApi = {
  stats:           () => api<AdminStats>('/api/admin/stats'),
  inventory:       () => api<PagedResult<CactusListItem>>('/api/cactus', { query: { page: 1, limit: 100 } }),
  pendingPayments: () => api<PendingOrder[]>('/api/admin/pending-payments'),
  audit:           (orderId: number) => api<AuditEntry[]>(`/api/admin/payment-audit/${orderId}`),
  verify:          (orderId: number, action: 'approved' | 'rejected', note?: string) =>
    api<{ message: string }>('/api/admin/verify-payment', { method: 'POST', body: { orderId, action, note } }),
  createCactus:    (form: FormData) => api<{ id: number }>('/api/cactus', { method: 'POST', form }),
  updateCactus:    (id: number, form: FormData) => api<{ message: string }>(`/api/cactus/${id}`, { method: 'PUT', form }),
  deleteCactus:    (id: number) => api<{ message: string }>(`/api/cactus/${id}`, { method: 'DELETE' }),
  // Orders
  orders:          (view: OrderView, page = 1, search = '') =>
    api<AdminOrdersPage>('/api/admin/orders', { query: { view, page, limit: 20, search } }),
  order:           (id: number) =>
    api<AdminOrdersPage>('/api/admin/orders', { query: { view: 'all', search: String(id), limit: 5 } })
      .then(r => r.orders.find(o => o.id === id) ?? null),
  updateOrder:     (id: number, changes: { status?: string; estimatedDelivery?: string | null; deliveryPersonId?: number | null }) =>
    api<AdminOrder>(`/api/admin/orders/${id}`, { method: 'PATCH', body: changes }),
  // Delivery staff
  people:          () => api<DeliveryPerson[]>('/api/admin/delivery-people'),
  addPerson:       (p: { name: string; email: string; phone: string }) => api<DeliveryPerson>('/api/admin/delivery-people', { method: 'POST', body: p }),
  removePerson:    (id: number) => api<{ deleted: boolean; unassigned: number }>(`/api/admin/delivery-people/${id}`, { method: 'DELETE' }),
  // Stock
  stockAlerts:     () => api<Record<string, number>>('/api/admin/stock-alerts'),
  setStock:        (id: number, inStock: boolean) =>
    api<{ inStock: boolean; notified: number; emailReady: boolean }>(`/api/admin/cactus/${id}/stock`, { method: 'POST', body: { inStock } }),
  notifyWaiting:   (id: number) => api<{ notified: number }>(`/api/admin/cactus/${id}/notify-subscribers`, { method: 'POST' }),
};
