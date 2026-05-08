import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboard, ml } from '../api/client';

export default function Dashboard() {
  const [summary, setSummary] = useState<{ revenue: number; outstanding: number; overdue: number } | null>(null);
  const [aging, setAging] = useState<Array<{ bucket: string; amount: number }>>([]);
  const [forecast, setForecast] = useState<{ d30: number; d60: number; d90: number } | null>(null);
  const [reorder, setReorder] = useState<Array<{ name: string; recommendedOrder: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, a, f, r] = await Promise.all([
          dashboard.summary(),
          dashboard.receivablesAging(),
          ml.cashForecast(),
          ml.reorderRecommendations(),
        ]);
        if (!cancelled) {
          setSummary(s);
          setAging(a);
          setForecast(f);
          setReorder(r.slice(0, 5));
        }
      } catch {
        if (!cancelled) setSummary({ revenue: 0, outstanding: 0, overdue: 0 });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) return <div className="text-surface-500">Loading dashboard…</div>;

  const formatMoney = (n: number) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-surface-900">Dashboard</h1>
        <p className="text-surface-500 text-sm mt-0.5">Overview and insights</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <p className="text-sm font-medium text-surface-500">Revenue (collected)</p>
          <p className="text-2xl font-semibold text-surface-900 mt-1">{formatMoney(summary?.revenue ?? 0)}</p>
        </div>
        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <p className="text-sm font-medium text-surface-500">Outstanding</p>
          <p className="text-2xl font-semibold text-nexus-600 mt-1">{formatMoney(summary?.outstanding ?? 0)}</p>
        </div>
        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <p className="text-sm font-medium text-surface-500">Overdue</p>
          <p className="text-2xl font-semibold text-red-600 mt-1">{formatMoney(summary?.overdue ?? 0)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <h2 className="text-sm font-semibold text-surface-800 mb-4">Receivables aging</h2>
          <ul className="space-y-3">
            {aging.map((b) => (
              <li key={b.bucket} className="flex justify-between items-center text-sm">
                <span className="text-surface-600">{b.bucket}</span>
                <span className="font-medium text-surface-900">{formatMoney(b.amount)}</span>
              </li>
            ))}
            {aging.length === 0 && <li className="text-surface-400 text-sm">No outstanding invoices</li>}
          </ul>
        </div>
        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <h2 className="text-sm font-semibold text-surface-800 mb-4">Cash flow forecast (AI)</h2>
          {forecast && (
            <ul className="space-y-3">
              <li className="flex justify-between text-sm"><span className="text-surface-600">30 days</span><span className="font-medium">{formatMoney(forecast.d30)}</span></li>
              <li className="flex justify-between text-sm"><span className="text-surface-600">60 days</span><span className="font-medium">{formatMoney(forecast.d60)}</span></li>
              <li className="flex justify-between text-sm"><span className="text-surface-600">90 days</span><span className="font-medium">{formatMoney(forecast.d90)}</span></li>
            </ul>
          )}
          {!forecast && <p className="text-surface-400 text-sm">No data yet</p>}
        </div>
      </div>

      {reorder.length > 0 && (
        <div className="bg-white rounded-xl border border-surface-200 p-5">
          <h2 className="text-sm font-semibold text-surface-800 mb-4">Reorder recommendations</h2>
          <ul className="space-y-2">
            {reorder.map((r) => (
              <li key={r.name} className="flex justify-between text-sm">
                <span className="text-surface-700">{r.name}</span>
                <span className="font-medium text-nexus-600">Order {r.recommendedOrder} units</span>
              </li>
            ))}
          </ul>
          <Link to="/inventory" className="inline-block mt-3 text-sm text-nexus-600 font-medium hover:underline">
            View inventory →
          </Link>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Link
          to="/invoices/new"
          className="inline-flex items-center px-4 py-2 bg-nexus-600 text-white text-sm font-medium rounded-lg hover:bg-nexus-700"
        >
          New invoice
        </Link>
        <Link
          to="/invoices"
          className="inline-flex items-center px-4 py-2 border border-surface-200 text-surface-700 text-sm font-medium rounded-lg hover:bg-surface-50"
        >
          View invoices
        </Link>
      </div>
    </div>
  );
}
