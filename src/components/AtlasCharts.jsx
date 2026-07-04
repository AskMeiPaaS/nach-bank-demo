import React, { useState, useEffect } from 'react';
import { fetchOverview, fetchMonthlyTrends, fetchBankPerformance, fetchPurposeBreakdown, fetchFailureAnalysis, fetchMandateTrends } from '../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, AreaChart, Area } from 'recharts';
import { BarChart3, Loader2, ExternalLink } from 'lucide-react';

const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];
const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];

export default function AtlasCharts() {
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [banks, setBanks] = useState([]);
  const [purpose, setPurpose] = useState([]);
  const [failures, setFailures] = useState([]);
  const [mandateTrends, setMandateTrends] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchOverview(),
      fetchMonthlyTrends(),
      fetchBankPerformance(),
      fetchPurposeBreakdown(),
      fetchFailureAnalysis(),
      fetchMandateTrends()
    ]).then(([ov, tr, b, p, f, mt]) => {
      setOverview(ov);
      setTrends(tr.map(t => ({ ...t, name: MONTH_NAMES[t.month] || t.month })));
      setBanks(b);
      setPurpose(p);
      setFailures(f);
      setMandateTrends(mt.map(m => ({
        ...m,
        name: MONTH_NAMES[m.month] || (m.year + '-' + m.month)
      })));
      setLoading(false);
    }).catch(err => { console.error(err); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '16px' }}>
        <Loader2 size={40} color="var(--accent-primary)" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading Atlas Charts dashboard...</p>
        <style>{'@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%', overflowY: 'auto' }}>
      {/* Header */}
      <div className="glass-panel animate-fade-in" style={{ padding: '20px' }}>
        <div className="flex-between">
          <div>
            <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 color="var(--accent-primary)" />
              MongoDB Atlas Charts — Sample Dashboard
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
              This view simulates what an embedded Atlas Charts dashboard would look like. In production, these charts are powered by Atlas Charts' native embedding SDK connected directly to your cluster.
            </p>
          </div>
          <a href="https://www.mongodb.com/products/charts" target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent-primary)', textDecoration: 'none', fontSize: '0.85rem' }}>
            Atlas Charts Docs <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
        <KPICard label="Total Transactions" value={overview ? overview.totalTransactions.toLocaleString('en-IN') : '-'} color="var(--accent-primary)" />
        <KPICard label="Success" value={overview ? overview.successCount.toLocaleString('en-IN') : '-'} color="var(--accent-success)" />
        <KPICard label="Failed" value={overview ? overview.failCount.toLocaleString('en-IN') : '-'} color="var(--accent-danger)" />
        <KPICard label="Success Rate" value={overview ? overview.successRate + '%' : '-'} color="var(--accent-secondary)" />
        <KPICard label="Active Mandates" value={overview ? overview.activeMandates.toLocaleString('en-IN') : '-'} color="var(--accent-warning)" />
      </div>

      {/* Row 1: 2 Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        <ChartCard title="Monthly Transaction Success vs Failure" type="area">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trends} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.7}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                <linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.7}/><stop offset="95%" stopColor="#ef4444" stopOpacity={0}/></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="name" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '0.8rem' }} />
              <Area type="monotone" dataKey="success" stroke="#10b981" fill="url(#cs)" name="Success" />
              <Area type="monotone" dataKey="failed" stroke="#ef4444" fill="url(#cf)" name="Failed" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Bank-wise Transaction Volume" type="bar">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={banks} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="bank" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '0.8rem' }} />
              <Bar dataKey="success" stackId="a" fill="#10b981" name="Success" />
              <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 2: 3 Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
        <ChartCard title="Purpose Distribution" type="donut">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={purpose} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={4} dataKey="total" nameKey="purpose" stroke="none">
                {purpose.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '0.8rem' }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'center' }}>
            {purpose.map((e, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: COLORS[i % COLORS.length] }}></div>
                {e.purpose}
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Top Failure Reasons" type="horizontal-bar">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={failures} layout="vertical" margin={{ top: 5, right: 20, left: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
              <YAxis dataKey="reason" type="category" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} width={110} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '0.8rem' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18} name="Count">
                {failures.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Success Rate by Bank" type="bar">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={banks} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="bank" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
              <YAxis domain={[70, 100]} stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '0.8rem' }} />
              <Bar dataKey="successRate" radius={[4, 4, 0, 0]} barSize={24} name="Success Rate (%)">
                {banks.map((entry, i) => (
                  <Cell key={i} fill={parseFloat(entry.successRate) > 85 ? '#10b981' : parseFloat(entry.successRate) > 80 ? '#f59e0b' : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 3: Mandate Trends */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
        <ChartCard title="Mandate Registration Trend (Monthly)" type="line">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={mandateTrends} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="name" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', fontSize: '0.8rem' }} />
              <Line type="monotone" dataKey="registrations" stroke="var(--accent-primary)" strokeWidth={2} dot={{ r: 4 }} name="Registrations" />
              <Line type="monotone" dataKey="active" stroke="var(--accent-success)" strokeWidth={2} dot={{ r: 4 }} name="Active" />
              <Line type="monotone" dataKey="cancelled" stroke="var(--accent-danger)" strokeWidth={2} dot={{ r: 4 }} name="Cancelled" />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, type, children }) {
  return (
    <div className="glass-panel animate-fade-in" style={{ padding: '16px', display: 'flex', flexDirection: 'column' }}>
      <div className="flex-between" style={{ marginBottom: '12px' }}>
        <h4 style={{ fontSize: '0.85rem', fontWeight: '500' }}>{title}</h4>
        <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontFamily: 'monospace', padding: '2px 6px', background: 'var(--bg-primary)', borderRadius: '4px' }}>{type}</span>
      </div>
      {children}
    </div>
  );
}

function KPICard({ label, value, color }) {
  return (
    <div className="glass-panel animate-fade-in" style={{ padding: '14px', textAlign: 'center' }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '6px' }}>{label}</p>
      <p style={{ fontSize: '1.5rem', fontWeight: 'bold', color: color }}>{value}</p>
    </div>
  );
}
