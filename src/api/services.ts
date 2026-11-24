// Every backend endpoint the app uses, grouped by feature.
import { api } from './client';
import type {
  ActiveAuction, AdminStats, AuditEntry, AuthUser, BidHistoryEntry, CactusDetail, CactusListItem,
  CartItem, Category, CreateOrderPayload, MyBid, MyOrder, OrderDetail, PagedResult, PendingOrder,
} from '@/lib/types';

export const authApi = {
  login:    (email: string, password: string) =>
    api<{ user: AuthUser; token: string }>('/api/auth/login', { method: 'POST', body: { email, password } }),
  register: (username: string, email: string, password: string) =>
    api<{ user: AuthUser; token: string }>('/api/auth/register', { method: 'POST', body: { username, email, password } }),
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
  create: (payload: CreateOrderPayload) =>
    api<{ id: number; orderNumber: string; status: string; paymentStatus: string; total: number }>(
      '/api/orders', { method: 'POST', body: payload }),
  get: (id: number) => api<OrderDetail>(`/api/orders/${id}`),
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
};
