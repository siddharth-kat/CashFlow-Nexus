import { useEffect, useState } from 'react';
import { products as api, type Product } from '../api/client';

export default function Products() {
  const [list, setList] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    name: '',
    sku: '',
    unit: 'pcs',
    price: 0,
    taxRate: 18,
    reorderThreshold: 10,
    currentStock: 0,
  });
  const [saveLoading, setSaveLoading] = useState(false);

  const load = async () => {
    try {
      const data = await api.list();
      setList(data);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', sku: '', unit: 'pcs', price: 0, taxRate: 18, reorderThreshold: 10, currentStock: 0 });
    setModal('add');
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku ?? '',
      unit: p.unit ?? 'pcs',
      price: p.price ?? 0,
      taxRate: p.taxRate ?? 18,
      reorderThreshold: p.reorderThreshold ?? 10,
      currentStock: p.currentStock ?? 0,
    });
    setModal('edit');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    try {
      if (editing) await api.update(editing._id, form);
      else await api.create(form);
      setModal('closed');
      load();
    } catch {}
    finally {
      setSaveLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this product?')) return;
    try {
      await api.delete(id);
      load();
    } catch {}
  };

  if (loading) return <div className="text-surface-500">Loading…</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-surface-900">Products</h1>
          <p className="text-surface-500 text-sm mt-0.5">Catalog & pricing</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center px-4 py-2 bg-nexus-600 text-white text-sm font-medium rounded-lg hover:bg-nexus-700"
        >
          Add product
        </button>
      </div>

      <div className="bg-white rounded-xl border border-surface-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-200 bg-surface-50">
                <th className="text-left py-3 px-4 font-medium text-surface-700">Name</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">SKU</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Price</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Stock</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Reorder at</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-surface-500">
                    No products. Click &quot;Add product&quot; to create one.
                  </td>
                </tr>
              )}
              {list.map((p) => (
                <tr key={p._id} className="border-b border-surface-100 hover:bg-surface-50/50">
                  <td className="py-3 px-4 font-medium text-surface-900">{p.name}</td>
                  <td className="py-3 px-4 text-surface-600">{p.sku ?? '—'}</td>
                  <td className="py-3 px-4 text-right">₹{Number(p.price ?? 0).toLocaleString()}</td>
                  <td className="py-3 px-4 text-right">
                    <span className={p.currentStock !== undefined && p.reorderThreshold !== undefined && p.currentStock <= p.reorderThreshold ? 'text-amber-600 font-medium' : ''}>
                      {p.currentStock ?? 0}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right text-surface-600">{p.reorderThreshold ?? '—'}</td>
                  <td className="py-3 px-4 text-right">
                    <button type="button" onClick={() => openEdit(p)} className="text-nexus-600 font-medium hover:underline mr-3">Edit</button>
                    <button type="button" onClick={() => handleDelete(p._id)} className="text-red-600 font-medium hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {(modal === 'add' || modal === 'edit') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={() => setModal('closed')}>
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900">{editing ? 'Edit product' : 'Add product'}</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {['name', 'sku', 'unit'].map((key) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-surface-700 mb-1">{key.charAt(0).toUpperCase() + key.slice(1)}</label>
                  <input
                    type={key === 'unit' ? 'text' : 'text'}
                    value={form[key as keyof typeof form] as string}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                  />
                </div>
              ))}
              {['price', 'taxRate', 'reorderThreshold', 'currentStock'].map((key) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-surface-700 mb-1">{key.replace(/([A-Z])/g, ' $1').trim()}</label>
                  <input
                    type="number"
                    min={key === 'taxRate' ? 0 : 0}
                    step={key === 'taxRate' ? 1 : 1}
                    value={form[key as keyof typeof form] as number}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                  />
                </div>
              ))}
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={saveLoading} className="px-4 py-2 bg-nexus-600 text-white font-medium rounded-lg hover:bg-nexus-700 disabled:opacity-50">
                  {saveLoading ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={() => setModal('closed')} className="px-4 py-2 border border-surface-200 rounded-lg hover:bg-surface-50">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
