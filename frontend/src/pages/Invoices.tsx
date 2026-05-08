import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { invoices as api, type Invoice as Inv } from '../api/client';

const statusColor: Record<string, string> = {
  draft: 'bg-surface-100 text-surface-600',
  sent: 'bg-nexus-50 text-nexus-700',
  paid: 'bg-green-50 text-green-700',
  overdue: 'bg-red-50 text-red-700',
  cancelled: 'bg-surface-100 text-surface-500',
};

export default function Invoices() {
  const [list, setList] = useState<Inv[]>([]);
  const [loading, setLoading] = useState(true);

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

  const formatMoney = (n: number) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  if (loading) return <div className="text-surface-500">Loading…</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-surface-900">Invoices</h1>
          <p className="text-surface-500 text-sm mt-0.5">GST-compliant invoicing & payments</p>
        </div>
        <Link
          to="/invoices/new"
          className="inline-flex items-center justify-center px-4 py-2 bg-nexus-600 text-white text-sm font-medium rounded-lg hover:bg-nexus-700"
        >
          New invoice
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-surface-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-200 bg-surface-50">
                <th className="text-left py-3 px-4 font-medium text-surface-700">Number</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">Customer</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">Date</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Total</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Paid</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">Status</th>
                <th className="text-left py-3 px-4 font-medium text-surface-700">Risk</th>
                <th className="text-right py-3 px-4 font-medium text-surface-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-surface-500">
                    No invoices yet. <Link to="/invoices/new" className="text-nexus-600 hover:underline">Create one</Link>
                  </td>
                </tr>
              )}
              {list.map((inv) => {
                const customer = typeof inv.customer === 'object' ? inv.customer?.name : '-';
                return (
                  <tr key={inv._id} className="border-b border-surface-100 hover:bg-surface-50/50">
                    <td className="py-3 px-4 font-medium text-surface-900">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4 text-surface-700">{customer}</td>
                    <td className="py-3 px-4 text-surface-600">{formatDate(inv.date)}</td>
                    <td className="py-3 px-4 text-right font-medium">{formatMoney(inv.total)}</td>
                    <td className="py-3 px-4 text-right text-surface-600">{formatMoney(inv.amountPaid ?? 0)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${statusColor[inv.status] ?? 'bg-surface-100 text-surface-600'}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {inv.paymentRisk ? (
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          inv.paymentRisk === 'low' ? 'bg-green-50 text-green-700' :
                          inv.paymentRisk === 'medium' ? 'bg-amber-50 text-amber-700' :
                          'bg-red-50 text-red-700'
                        }`}>
                          {inv.paymentRisk}
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-surface-100 text-surface-400">
                          N/A
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const token = localStorage.getItem('token');
                            const res = await fetch(api.pdfUrl(inv._id), {
                              headers: token ? { Authorization: `Bearer ${token}` } : {},
                            });
                            const blob = await res.blob();
                            const url = URL.createObjectURL(blob);
                            window.open(url);
                          } catch {}
                        }}
                        className="text-nexus-600 font-medium hover:underline"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
