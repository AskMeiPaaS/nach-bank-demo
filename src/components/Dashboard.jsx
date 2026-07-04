import React, { useState, useEffect } from 'react';
import { fetchOverview, fetchMonthlyTrends, fetchPurposeBreakdown } from '../api';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { Activity, CreditCard, ShieldCheck, TrendingUp, Loader2 } from 'lucide-react';

const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'];
const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];

export default function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [purpose, setPurpose] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchOverview(), fetchMonthlyTrends(), fetchPurposeBreakdown()])
      .then(([ov, tr, pu]) => {
        setOverview(ov);
        setTrends(tr.map(t => ({ ...t, name: MONTH_NAMES[t.month] || t.month })));
        setPurpose(pu);
        setLoading(false);
      })
      .catch(err => { console.error(err); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '16px' }}>
        <Loader2 size={40} color="var(--accent-primary)" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Running aggregation pipelines on Atlas...</p>
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', height: '100%' }}>
      {/* Atlas Pipeline Badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>● LIVE FROM ATLAS</span>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>All metrics powered by MongoDB Aggregation Framework</span>
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px' }}>
        <MetricCard
          title="Active Mandates"
          value={overview ? overview.activeMandates.toLocaleString('en-IN') : '-'}
          icon={<Activity color="var(--accent-primary)" />}
          subtitle={'$group + $match pipeline'}
        />
        <MetricCard
          title="Total Processing Value"
          value={overview ? '₹' + (overview.totalValue / 10000000).toFixed(1) + ' Cr' : '-'}
          icon={<CreditCard color="var(--accent-success)" />}
          subtitle={'$sum aggregation'}
        />
        <MetricCard
          title="Success Rate"
          value={overview ? overview.successRate + '%' : '-'}
          icon={<ShieldCheck color="var(--accent-secondary)" />}
          subtitle={'$cond + $divide pipeline'}
        />
        <MetricCard
          title="Total Transactions"
          value={overview ? overview.totalTransactions.toLocaleString('en-IN') : '-'}
          icon={<TrendingUp color="var(--accent-warning)" />}
          subtitle={overview ? (overview.successCount + ' ✓ / ' + overview.failCount + ' ✗') : ''}
        />
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', flex: 1, minHeight: '300px' }}>
        {/* Monthly Trends */}
        <div className="glass-panel animate-fade-in delay-100" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="flex-between" style={{ marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1rem' }}>Monthly Transaction Trends</h3>
            <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>$dateFromString + $group</span>
          </div>
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gSuccess" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="gFailed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="success" stroke="#10b981" fillOpacity={1} fill="url(#gSuccess)" name="Success" />
                <Area type="monotone" dataKey="failed" stroke="#ef4444" fillOpacity={1} fill="url(#gFailed)" name="Failed" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Purpose Breakdown Donut */}
        <div className="glass-panel animate-fade-in delay-200" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="flex-between" style={{ marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1rem' }}>By Purpose</h3>
            <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>$group by purpose</span>
          </div>
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={purpose}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={5}
                  dataKey="total"
                  nameKey="purpose"
                  stroke="none"
                >
                  {purpose.map((entry, index) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: '8px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center' }}>
            {purpose.map((entry, index) => (
              <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS[index % COLORS.length] }}></div>
                {entry.purpose} ({entry.successRate}%)
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, icon, subtitle }) {
  return (
    <div className="glass-panel animate-fade-in" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="flex-between">
        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: '500' }}>{title}</span>
        <div style={{ padding: '8px', background: 'var(--bg-primary)', borderRadius: '8px' }}>{icon}</div>
      </div>
      <span style={{ fontSize: '1.8rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{value}</span>
      {subtitle && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{subtitle}</span>}
    </div>
  );
}
