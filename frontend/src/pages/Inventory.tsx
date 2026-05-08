import { useEffect, useState } from 'react';
import { inventory as api, type Product } from '../api/client';

export default function Inventory() {
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Array<{
    _id: string;
    product: { _id: string; name: string };
    type: string;
    quantity: number;
    reference?: string;
    createdAt: string;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [adjustModal, setAdjustModal] = useState<{ product: Product; quantity: string } | null>(null);
  const [adjustLoading, setAdjustLoading] = useState(false);

  const load = async () => {
    try {
      const [low, mov] = await Promise.all([api.lowStock(), api.movements()]);
      setLowStock(low);
      setMovements(mov);
    } catch {
      setLowStock([]);
      setMovements([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdjust = async (e: React.FormEvent) => {
    if (!adjustModal) return;
    e.preventDefault();
    const q = parseInt(adjustModal.quantity, 10);
    if (isNaN(q) || q === 0) return;
    setAdjustLoading(true);
    try {
      await api.adjust({ product: adjustModal.product._id, quantity: q, reference: 'Manual adjustment' });
      setAdjustModal(null);
      load();
    } catch {}
    finally {
      setAdjustLoading(false);
    }
  };

  const formatDate = (d: string) => new Date(d).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });

  if (loading) return <div className="text-surface-500">Loading…</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-surface-900">Inventory</h1>
        <p className="text-surface-500 text-sm mt-0.5">Stock levels & movements</p>
      </div>

      {lowStock.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-amber-800 mb-3">Low stock alerts</h2>
          <ul className="space-y-2">
            {lowStock.map((p) => (
              <li key={p._id} className="flex justify-between items-center text-sm">
                <span className="font-medium text-amber-900">{p.name}</span>
                <span className="text-amber-700">
                  {p.currentStock ?? 0} / reorder at {p.reorderThreshold ?? 0}
                </span>
                <button
                  type="button"
                  onClick={() => setAdjustModal({ product: p, quantity: '' })}
                  className="text-nexus-600 font-medium hover:underline"
                >
                  Adjust
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white rounded-xl border border-surface-200 p-5">
        <h2 className="text-sm font-semibold text-surface-800 mb-4">Recent movements</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-200 text-left">
                <th className="py-2 font-medium text-surface-700">Product</th>
                <th className="py-2 font-medium text-surface-700">Type</th>
                <th className="py-2 font-medium text-surface-700">Qty</th>
                <th className="py-2 font-medium text-surface-700">Reference</th>
                <th className="py-2 font-medium text-surface-700">Date</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-surface-500">
                    No movements yet.
                  </td>
                </tr>
              )}
              {movements.map((m) => (
                <tr key={m._id} className="border-b border-surface-100">
                  <td className="py-2 text-surface-900">{(m.product as { name?: string })?.name ?? '—'}</td>
                  <td className="py-2 text-surface-600">{m.type}</td>
                  <td className="py-2 font-medium">{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                  <td className="py-2 text-surface-600">{m.reference ?? '—'}</td>
                  <td className="py-2 text-surface-500">{formatDate(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {adjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={() => setAdjustModal(null)}>
          <div className="bg-white rounded-xl shadow-lg max-w-sm w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900">Adjust stock</h2>
            <p className="text-sm text-surface-500 mt-1">{adjustModal.product.name}</p>
            <form onSubmit={handleAdjust} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Quantity (positive = in, negative = out)</label>
                <input
                  type="number"
                  value={adjustModal.quantity}
                  onChange={(e) => setAdjustModal((a) => a ? { ...a, quantity: e.target.value } : null)}
                  placeholder="e.g. 10 or -5"
                  className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                />
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={adjustLoading} className="px-4 py-2 bg-nexus-600 text-white font-medium rounded-lg hover:bg-nexus-700 disabled:opacity-50">
                  {adjustLoading ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={() => setAdjustModal(null)} className="px-4 py-2 border border-surface-200 rounded-lg hover:bg-surface-50">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
