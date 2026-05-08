const BASE = '/api';

function getToken(): string | null {
  return localStorage.getItem('token');
}

export async function api<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || res.statusText || 'Request failed');
  return data as T;
}

export const auth = {
  login: (email: string, password: string) =>
    api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (body: { name: string; email: string; password: string; tenantName?: string }) =>
    api<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  me: () => api<{ user: User }>('/auth/me'),
};

export const dashboard = {
  summary: () => api<{ revenue: number; outstanding: number; overdue: number }>('/dashboard/summary'),
  receivablesAging: () =>
    api<Array<{ bucket: string; amount: number; invoices: unknown[] }>>('/dashboard/receivables-aging'),
  revenueTrends: (months?: number) =>
    api<Array<{ _id: { year: number; month: number }; total: number }>>(
      `/dashboard/revenue-trends${months ? `?months=${months}` : ''}`
    ),
};

export const invoices = {
  list: () => api<Invoice[]>(`/invoices`),
  get: (id: string) => api<Invoice>(`/invoices/${id}`),
  create: (body: CreateInvoiceBody) => api<Invoice>('/invoices', { method: 'POST', body: JSON.stringify(body) }),
  send: (id: string) => api<Invoice>(`/invoices/${id}/send`, { method: 'PATCH' }),
  addPayment: (id: string, body: { amount: number; method?: string; reference?: string }) =>
    api<Invoice>(`/invoices/${id}/payment`, { method: 'POST', body: JSON.stringify(body) }),
  pdfUrl: (id: string) => `${BASE}/invoices/${id}/pdf`,
};

export const customers = {
  list: () => api<Customer[]>(`/customers`),
  get: (id: string) => api<Customer>(`/customers/${id}`),
  create: (body: Partial<Customer>) => api<Customer>('/customers', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Customer>) =>
    api<Customer>(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (id: string) => api<{ deleted: boolean }>(`/customers/${id}`, { method: 'DELETE' }),
};

export const products = {
  list: () => api<Product[]>(`/products`),
  get: (id: string) => api<Product>(`/products/${id}`),
  create: (body: Partial<Product>) => api<Product>('/products', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Product>) =>
    api<Product>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (id: string) => api<{ deleted: boolean }>(`/products/${id}`, { method: 'DELETE' }),
};

export const inventory = {
  lowStock: () => api<Product[]>('/inventory/low-stock'),
  movements: () => api<StockMovement[]>('/inventory/movements'),
  adjust: (body: { product: string; quantity: number; reference?: string }) =>
    api<Product>('/inventory/adjust', { method: 'POST', body: JSON.stringify(body) }),
};

export const ml = {
  paymentProbability: (invoiceId: string) =>
    api<{ probability: number; risk: string }>(`/ml/payment-probability/${invoiceId}`),
  cashForecast: () =>
    api<{ d30: number; d60: number; d90: number; outstanding: number }>('/ml/cash-forecast'),
  reorderRecommendations: () =>
    api<Array<{ productId: string; name: string; currentStock: number; reorderThreshold: number; recommendedOrder: number }>>(
      '/ml/reorder-recommendations'
    ),
  anomalies: () =>
    api<Array<{ paymentId: string; amount: number; paidAt: string; zScore: number }>>('/ml/anomalies'),
  customerRisk: (customerId: string) =>
    api<CustomerRisk>(`/ml/customer-risk/${customerId}`),
};

export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'owner' | 'accountant' | 'viewer';
  tenant?: { _id: string; name: string };
}

export interface Customer {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  gstin?: string;
  paymentTermsDays?: number;
}

export interface Product {
  _id: string;
  name: string;
  sku?: string;
  unit?: string;
  price?: number;
  taxRate?: number;
  reorderThreshold?: number;
  currentStock?: number;
}

export interface Invoice {
  _id: string;
  invoiceNumber: string;
  customer: Customer | { _id: string; name: string; email?: string };
  date: string;
  dueDate?: string;
  status: string;
  items: Array<{ name: string; quantity: number; rate: number; amount: number; taxAmount?: number }>;
  subtotal: number;
  taxTotal: number;
  total: number;
  amountPaid?: number;
  notes?: string;
  predictedDaysLate?: number | null;
  predictedPaymentDate?: string | null;
  paymentRisk?: 'low' | 'medium' | 'high' | null;
}

export interface CustomerRisk {
  customerId: string;
  customerName: string;
  avgDaysLate: number;
  predictedDaysLate: number;
  riskLevel: 'low' | 'medium' | 'high';
  totalInvoices: number;
  paidOnTime: number;
  recommendation: string;
}

export interface StockMovement {
  _id: string;
  product: Product | { _id: string; name: string };
  type: string;
  quantity: number;
  reference?: string;
  createdAt: string;
}

export interface CreateInvoiceBody {
  customer: string;
  items: Array<{ name: string; quantity: number; rate: number; product?: string; taxRate?: number; unit?: string }>;
  dueDate?: string;
  notes?: string;
}
