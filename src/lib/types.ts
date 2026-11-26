// Shapes of the data returned by the Pushpayan API.

export type Role = 'user' | 'admin';
export interface AuthUser {
  id: string; username: string; email: string; role: Role; avatar: string | null;
  emailVerified?: boolean;
  isDelivery?: boolean;     // on the delivery staff list → sees the Deliveries tab
}
/** Sign-up step 1 answer: a code was emailed to this Gmail. */
export interface CodeSent { email: string; resendInSeconds: number }

export interface Category { id: number; name: string; description: string | null }

export interface MediaItem { id: number; type: 'Image' | 'Video'; url: string; sortOrder: number }

export interface AuctionInfo {
  id: number; cactusId: number; startPrice: number; currentPrice: number;
  bidIncrement: number; endsAt: string; isActive: boolean; totalBids: number;
}

export interface CactusListItem {
  id: number; name: string; description: string | null; categoryName: string; categoryId: number;
  basePrice: number; hasAuction: boolean; thumbnailUrl: string | null; rating: number; ratingCount: number;
  inStock?: boolean;          // false = the shop marked it Out of Stock
}

export interface CactusDetail {
  id: number; name: string; description: string | null; categoryId: number; categoryName: string;
  basePrice: number; createdAt: string; rating: number; ratingCount: number;
  media: MediaItem[]; auction: AuctionInfo | null;
  inStock?: boolean;
}

export interface PagedResult<T> { items: T[]; totalCount: number; page: number; pageSize: number; totalPages: number }

export interface BidHistoryEntry { id: number; username: string; amount: number; placedAt: string }

export interface ActiveAuction {
  cactusId: number; cactusName: string; description: string | null; categoryName: string;
  basePrice: number; thumbnailUrl: string | null; auctionId: number; startPrice: number;
  currentPrice: number; bidIncrement: number; endsAt: string; isActive: boolean; totalBids: number;
}

export interface CartItem {
  id: number; quantity: number; addedAt: string; cactusId: number; name: string;
  description: string | null; price: number; categoryName: string; thumbnailUrl: string | null;
  inStock?: boolean;
}

export type BidStatus = 'winning' | 'outbid' | 'won' | 'lost';
export interface MyBid {
  id: number; myAmount: number; placedAt: string; auctionId: number; currentPrice: number;
  endsAt: string; isActive: boolean; cactusId: number; cactusName: string;
  thumbnailUrl: string | null; status: BidStatus;
}

// New orders use 'razorpay' or 'googlepay'. The others only appear on old orders.
export type PaymentMethod = 'razorpay' | 'googlepay' | 'card' | 'paypal' | 'applepay';
export type PaymentStatus = 'awaiting_payment' | 'paid' | 'pending_verification' | 'rejected' | 'cancelled';

/** GET /api/config: shop-wide settings decided by the server. */
export interface StoreConfig {
  currency: string;          // 'INR'
  shippingFreeFrom: number;  // ₹ subtotal from which shipping is free
  shippingFee: number;       // ₹ otherwise
  taxRate: number;           // 0.05 = 5%
  onlinePayments: boolean;   // Razorpay is configured on the server
  razorpayKeyId: string | null;
  upiId: string | null;      // shop UPI ID for manual UPI payments (backend .env UPI_ID)
  googleSignIn: boolean;     // "Continue with Google" is set up on the server
  googleStartUrl: string | null;
  deliveryCheck: boolean;    // the delivery-radius check is on (nursery location set)
  deliveryRadiusKm: number;  // 40
  whatsappNumber: string | null;
}

/** Everything Razorpay Checkout needs, as returned by the backend. */
export interface RazorpayParams {
  keyId: string;
  razorpayOrderId: string;
  amount: number;            // paise
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
}

export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface OrderLine { cactusId: number; name: string; quantity: number; unitPrice: number; thumbnailUrl: string | null }

export interface MyOrder {
  id: number; orderNumber: string; status: string; orderStatus: string; paymentStatus: PaymentStatus;
  transactionId: string | null; rejectionNote: string | null; total: number; paymentMethod: PaymentMethod;
  createdAt: string; items: OrderLine[];
  estimatedDelivery?: string | null;   // 'YYYY-MM-DD' set by the shop
  cancellable?: boolean;               // the customer can still cancel it
}

export interface Address {
  firstName: string; lastName: string; email: string; phone: string;
  line1: string; line2: string; city: string; state: string; zip: string; country: string;
}

export interface OrderDetail {
  id: number; orderNumber: string; status: string; paymentStatus: PaymentStatus; paymentMethod: PaymentMethod;
  transactionId: string | null; rejectionNote: string | null;
  subtotal: number; shipping: number; tax: number; total: number; createdAt: string;
  address: Address; items: OrderLine[];
}

export interface CreateOrderPayload {
  items: { cactusId: number; quantity: number }[];
  address: Address;
  paymentMethod: 'razorpay' | 'googlepay';
  transactionId?: string;      // required for googlepay
  location?: GeoPoint | null;  // phone GPS, if the customer shared it
}

export interface GeoPoint { lat: number; lng: number }

/** POST /api/delivery/check: can we deliver to this address? */
export interface AreaCheck {
  checked: boolean; ok: boolean; distanceKm: number | null; radiusKm: number;
  message: string; source: string | null; located: boolean;
}

// ── Order tracking (customer) ──
export interface TrackingStage { key: string; label: string; hint: string; done: boolean; current: boolean; at: string | null }
export interface OrderItemFull { cactusId: number; name: string; quantity: number; unitPrice: number; categoryName: string | null; thumbnailUrl: string | null }
export interface Tracking {
  id: number; orderNumber: string; status: string; paymentStatus: PaymentStatus; paymentMethod: PaymentMethod;
  rejectionNote: string | null; total: number; createdAt: string;
  estimatedDelivery: string | null; deliveredAt: string | null;
  deliveryPerson: { name: string; phone: string } | null;
  address: { name: string; line1: string; line2: string | null; city: string; state: string; zip: string; phone: string | null };
  items: OrderItemFull[];
  stages: TrackingStage[];
  whatsappUrl: string | null;
  cancellable: boolean;
  cancelledAt: string | null;
}

// ── Admin: orders and delivery staff ──
export type OrderView = 'today' | 'verify' | 'to_ship' | 'delivered' | 'unpaid' | 'cancelled' | 'all';
export interface AdminOrder {
  id: number; orderNumber: string; username: string; status: string; paymentStatus: PaymentStatus; paymentMethod: PaymentMethod;
  transactionId: string | null; total: number; createdAt: string; estimatedDelivery: string | null; deliveredAt: string | null;
  distanceKm: number | null; firstName: string; lastName: string; email: string; phone: string | null;
  line1: string; line2: string | null; city: string; state: string; zip: string;
  deliveryPerson: { id: number; name: string; email: string; phone: string } | null;
  items: OrderItemFull[];
}
export interface AdminOrdersPage {
  counts: Record<OrderView, number>; orders: AdminOrder[];
  page: number; totalPages: number; totalCount: number;
}
export interface DeliveryPerson { id: number; name: string; email: string; phone: string; activeOrders: number; hasAccount: boolean }

// ── Delivery staff: their orders ──
export interface DeliveryOrder {
  id: number; orderNumber: string; status: string; paymentStatus: PaymentStatus; paymentMethod: PaymentMethod;
  total: number; createdAt: string; estimatedDelivery: string | null; deliveredAt: string | null;
  customerName: string; customerPhone: string | null;
  line1: string; line2: string | null; city: string; state: string; zip: string;
  distanceKm: number | null; mapsUrl: string; items: OrderItemFull[];
}
export interface DeliveryList { person: { name: string; phone: string }; active: DeliveryOrder[]; delivered: DeliveryOrder[] }

export interface CreatedOrder {
  id: number; orderNumber: string; status: string; paymentStatus: PaymentStatus; total: number;
  razorpay: RazorpayParams | null;   // set when paymentMethod is 'razorpay'
}

export interface WeeklyPoint { day: string; revenue: number; bidCount: number }
export interface AdminStats {
  totalSpecies: number; liveAuctions: number; bidsToday: number; bidsTodayValue: number;
  uniqueBidders: number; totalRevenue: number; weeklyChart: WeeklyPoint[];
}

export interface PendingOrder {
  id: number; userId: string; username: string; email: string; total: number; paymentMethod: string;
  transactionId: string | null; paymentStatus: string; orderStatus: string; createdAt: string;
  firstName: string; lastName: string; phone: string | null; city: string; country: string;
  items: { name: string; quantity: number; unitPrice: number }[] | null;
}

export interface AuditEntry { id: number; action: 'approved' | 'rejected'; note: string | null; createdAt: string; adminUsername: string }
