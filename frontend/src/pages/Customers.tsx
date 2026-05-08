import { useEffect, useState } from 'react';
import { customers as api, type Customer } from '../api/client';

export default function Customers() {
  const [list, setList] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', gstin: '' });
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
    setForm({ name: '', email: '', phone: '', gstin: '' });
    setModal('add');
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      email: c.email ?? '',
      phone: c.phone ?? '',
      gstin: c.gstin ?? '',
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
    if (!confirm('Delete this customer?')) return;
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
          <h1 className="text-xl font-semibold text-surface-900">Customers</h1>
          <p className="text-surface-500 text-sm mt-0.5">Manage customer records</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center px-4 py-2 bg-nexus-600 text-white text-sm font-medium rounded-lg hover:bg-nexus-700"
        >
          Add customer
        </button>
      </div>

      <div className="bg-white rounded-xl border border-surface-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-200 bg-surface-50">
                <th className="text-left py-3 px-4 font-medium text-surface-700">Name</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">Email</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">Phone</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-surface-500">
                    No customers. Click &quot;Add customer&quot; to create one.
                  </td>
                </tr>
              )}
              {list.map((c) => (
                <tr key={c._id} className="border-b border-surface-100 hover:bg-surface-50/50">
                  <td className="py-3 px-4 font-medium text-surface-900">{c.name}</td>
                  <td className="py-3 px-4 text-surface-600">{c.email ?? '—'}</td>
                  <td className="py-3 px-4 text-surface-600">{c.phone ?? '—'}</td>
                  <td className="py-3 px-4 text-right">
                    <button type="button" onClick={() => openEdit(c)} className="text-nexus-600 font-medium hover:underline mr-3">
                      Edit
                    </button>
                    <button type="button" onClick={() => handleDelete(c._id)} className="text-red-600 font-medium hover:underline">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {(modal === 'add' || modal === 'edit') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={() => setModal('closed')}>
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900">{editing ? 'Edit customer' : 'Add customer'}</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-700 mb-1">GSTIN</label>
                <input
                  type="text"
                  value={form.gstin}
                  onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))}
                  className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-nexus-500"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={saveLoading} className="px-4 py-2 bg-nexus-600 text-white font-medium rounded-lg hover:bg-nexus-700 disabled:opacity-50">
                  {saveLoading ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={() => setModal('closed')} className="px-4 py-2 border border-surface-200 rounded-lg hover:bg-surface-50">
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
