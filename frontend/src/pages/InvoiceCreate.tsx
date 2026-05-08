import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoices as api, customers, products, ml, type Customer, type Product, type CustomerRisk } from '../api/client';

export default function InvoiceCreate() {
  const navigate = useNavigate();
  const [customerList, setCustomerList] = useState<Customer[]>([]);
  const [productList, setProductList] = useState<Product[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<Array<{ productId: string; name: string; quantity: number; rate: number; taxRate: number }>>([
    { productId: '', name: '', quantity: 1, rate: 0, taxRate: 18 },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [riskData, setRiskData] = useState<CustomerRisk | null>(null);
  const [riskLoading, setRiskLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [c, p] = await Promise.all([customers.list(), products.list()]);
        setCustomerList(c);
        setProductList(p);
        if (c.length) setCustomerId(c[0]._id);
      } catch {}
    })();
  }, []);

  useEffect(() => {
    if (!customerId) {
      setRiskData(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setRiskLoading(true);
      try {
        const data = await ml.customerRisk(customerId);
        if (!cancelled) setRiskData(data);
      } catch {
        if (!cancelled) setRiskData(null);
      } finally {
        if (!cancelled) setRiskLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [customerId]);

  const addLine = () => {
    setItems((prev) => [...prev, { productId: '', name: '', quantity: 1, rate: 0, taxRate: 18 }]);
  };

  const updateLine = (idx: number, field: string, value: string | number) => {
    setItems((prev) => {
      const next = [...prev];
      (next[idx] as Record<string, string | number>)[field] = value;
      if (field === 'productId' && value) {
        const p = productList.find((x) => x._id === value);
        if (p) {
          next[idx].name = p.name;
          next[idx].rate = p.price ?? 0;
          next[idx].taxRate = p.taxRate ?? 18;
        }
      }
      return next;
    });
  };

  const removeLine = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!customerId) {
      setError('Select a customer');
      return;
    }
    const lineItems = items.filter((r) => r.name && r.quantity > 0 && r.rate >= 0);
    if (!lineItems.length) {
      setError('Add at least one item');
      return;
    }
    setLoading(true);
    try {
      await api.create({
        customer: customerId,
        items: lineItems.map((r) => ({
          name: r.name,
          quantity: r.quantity,
          rate: r.rate,
          product: r.productId || undefined,
          taxRate: r.taxRate,
        })),
        dueDate: dueDate || undefined,
        notes: notes || undefined,
      });
      navigate('/invoices');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create invoice');
    } finally {
      setLoading(false);
    }
  };

  const subtotal = items.reduce((s, i) => s + i.quantity * i.rate, 0);
  const taxTotal = items.reduce((s, i) => s + i.quantity * i.rate * (i.taxRate / 100), 0);
  const total = subtotal + taxTotal;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-surface-900">New invoice</h1>
        <p className="text-surface-500 text-sm mt-0.5">GST-compliant invoice</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="bg-white rounded-xl border border-surface-200 p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              required
              className="w-full px-3 py-2 border border-surface-200 rounded-lg text-surface-900 focus:outline-none focus:ring-2 focus:ring-nexus-500"
            >
              <option value="">Select customer</option>
              {customerList.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>

          {riskLoading && (
            <div className="flex items-center gap-2 px-3 py-2.5 bg-surface-50 rounded-lg border border-surface-200 animate-pulse">
              <div className="w-3 h-3 rounded-full bg-surface-300" />
              <span className="text-sm text-surface-500">Analyzing customer risk...</span>
            </div>
          )}

          {riskData && !riskLoading && (
            <div className={`rounded-lg border p-4 ${
              riskData.riskLevel === 'low' ? 'bg-green-50 border-green-200' :
              riskData.riskLevel === 'medium' ? 'bg-amber-50 border-amber-200' :
              'bg-red-50 border-red-200'
            }`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide ${
                    riskData.riskLevel === 'low' ? 'bg-green-100 text-green-800' :
                    riskData.riskLevel === 'medium' ? 'bg-amber-100 text-amber-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {riskData.riskLevel === 'low' ? 'Low Risk' :
                     riskData.riskLevel === 'medium' ? 'Medium Risk' : 'High Risk'}
                  </span>
                  <span className="text-sm font-medium text-surface-700">
                    Smart Risk Assessment
                  </span>
                </div>
                <span className={`text-lg font-bold ${
                  riskData.riskLevel === 'low' ? 'text-green-700' :
                  riskData.riskLevel === 'medium' ? 'text-amber-700' :
                  'text-red-700'
                }`}>
                  {riskData.predictedDaysLate > 0 ? `+${riskData.predictedDaysLate}d` : 'On time'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 mb-3">
                <div className="text-center">
                  <div className="text-lg font-semibold text-surface-800">{riskData.totalInvoices}</div>
                  <div className="text-xs text-surface-500">Past Invoices</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-surface-800">{riskData.paidOnTime}</div>
                  <div className="text-xs text-surface-500">Paid On Time</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-surface-800">
                    {riskData.avgDaysLate > 0 ? `${riskData.avgDaysLate}d` : 'N/A'}
                  </div>
                  <div className="text-xs text-surface-500">Avg Days Late</div>
                </div>
              </div>
              <p className={`text-xs font-medium ${
                riskData.riskLevel === 'low' ? 'text-green-700' :
                riskData.riskLevel === 'medium' ? 'text-amber-700' :
                'text-red-700'
              }`}>
                {riskData.recommendation}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Due date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 border border-surface-200 rounded-lg text-surface-900 focus:outline-none focus:ring-2 focus:ring-nexus-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-surface-200 rounded-lg text-surface-900 focus:outline-none focus:ring-2 focus:ring-nexus-500"
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-semibold text-surface-800">Line items</h2>
            <button type="button" onClick={addLine} className="text-sm text-nexus-600 font-medium hover:underline">
              + Add line
            </button>
          </div>
          <div className="space-y-3">
            {items.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-5">
                  <select
                    value={row.productId}
                    onChange={(e) => updateLine(idx, 'productId', e.target.value)}
                    className="w-full px-2 py-1.5 border border-surface-200 rounded text-sm text-surface-900"
                  >
                    <option value="">Manual entry</option>
                    {productList.map((p) => (
                      <option key={p._id} value={p._id}>{p.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={row.name}
                    onChange={(e) => updateLine(idx, 'name', e.target.value)}
                    placeholder="Item name"
                    className="mt-1 w-full px-2 py-1.5 border border-surface-200 rounded text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={row.quantity}
                    onChange={(e) => updateLine(idx, 'quantity', parseFloat(e.target.value) || 0)}
                    className="w-full px-2 py-1.5 border border-surface-200 rounded text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.rate}
                    onChange={(e) => updateLine(idx, 'rate', parseFloat(e.target.value) || 0)}
                    className="w-full px-2 py-1.5 border border-surface-200 rounded text-sm"
                  />
                </div>
                <div className="col-span-2 text-sm text-surface-600">
                  ₹{(row.quantity * row.rate).toFixed(0)}
                </div>
                <div className="col-span-1">
                  <button type="button" onClick={() => removeLine(idx)} className="text-red-500 hover:text-red-600 text-sm">
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-surface-200 text-sm">
            <div className="flex justify-end gap-4">
              <span>Subtotal: ₹{subtotal.toFixed(0)}</span>
              <span>Tax: ₹{taxTotal.toFixed(0)}</span>
              <span className="font-semibold">Total: ₹{total.toFixed(0)}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 bg-nexus-600 text-white font-medium rounded-lg hover:bg-nexus-700 disabled:opacity-50"
          >
            {loading ? 'Creating…' : 'Create invoice'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="px-4 py-2 border border-surface-200 text-surface-700 font-medium rounded-lg hover:bg-surface-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
