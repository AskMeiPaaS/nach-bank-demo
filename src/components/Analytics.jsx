import React, { useState, useEffect } from 'react';
import { fetchFailureAnalysis, fetchBankPerformance, fetchFailureByBank, fetchHighRiskMandates } from '../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Database, Code2, Loader2, ChevronRight } from 'lucide-react';

const PIPELINES = [
  {
    title: 'Failure Reason Analysis',
    description: 'Groups all failed transactions by reason and calculates total lost value',
    code: `db.transactions.aggregate([
  { $match: { status: "FAILED" } },
  { $group: {
      _id: "$failureReason",
      count: { $sum: 1 },
      totalLostValue: { $sum: "$amount" }
  }},
  { $sort: { count: -1 } },
  { $project: {
      reason: "$_id",
      count: 1,
      totalLostValue: 1,
      _id: 0
  }}
]);`,
    endpoint: '/api/failure-analysis'
  },
  {
    title: 'Bank-wise Performance',
    description: 'Computes success rate and total value per sponsoring bank',
    code: `db.transactions.aggregate([
  { $group: {
      _id: "$bank",
      total: { $sum: 1 },
      success: { $sum: {
        $cond: [{ $eq: ["$status", "SUCCESS"] }, 1, 0]
      }},
      totalValue: { $sum: "$amount" }
  }},
  { $project: {
      bank: "$_id",
      successRate: { $round: [
        { $multiply: [
          { $divide: ["$success", "$total"] }, 100
        ]}, 1
      ]},
      total: 1, totalValue: 1, _id: 0
  }},
  { $sort: { total: -1 } }
]);`,
    endpoint: '/api/bank-performance'
  },
  {
    title: 'Failure Drill-Down by Bank & Reason',
    description: 'Nested grouping: failures broken down by bank, then by reason within each bank',
    code: `db.transactions.aggregate([
  { $match: { status: "FAILED" } },
  { $group: {
      _id: { bank: "$bank", reason: "$failureReason" },
      count: { $sum: 1 }
  }},
  { $sort: { count: -1 } },
  { $group: {
      _id: "$_id.bank",
      reasons: { $push: {
        reason: "$_id.reason", count: "$count"
      }},
      totalFailures: { $sum: "$count" }
  }},
  { $sort: { totalFailures: -1 } }
]);`,
    endpoint: '/api/failure-by-bank'
  },
  {
    title: 'High-Risk Mandates ($lookup)',
    description: 'Finds active mandates with failed transactions by joining mandates with transactions history',
    code: `db.mandates.aggregate([
  { $match: { status: "ACTIVE" } },
  { $lookup: {
      from: "transactions",
      localField: "mandateId",
      foreignField: "mandateId",
      as: "txns"
  }},
  { $addFields: {
      totalTxns: { $size: "$txns" },
      failedTxns: { $size: {
        $filter: { input: "$txns", as: "t", cond: { $eq: ["$$t.status", "FAILED"] } }
      }}
  }},
  { $addFields: {
      failureRate: { $cond: [
          { $gt: ["$totalTxns", 0] },
          { $multiply: [{ $divide: ["$failedTxns", "$totalTxns"] }, 100] },
          0
      ]}
  }},
  { $match: { failedTxns: { $gt: 0 } } },
  { $project: {
      mandateId: 1, bank: 1, purpose: 1, totalTxns: 1,
      failedTxns: 1, failureRate: { $round: ["$failureRate", 1] }, _id: 0
  }},
  { $sort: { failureRate: -1 } },
  { $limit: 10 }
]);`,
    endpoint: '/api/high-risk-mandates'
  }
];

export default function Analytics() {
  const [selectedPipeline, setSelectedPipeline] = useState(0);
  const [failureData, setFailureData] = useState([]);
  const [bankData, setBankData] = useState([]);
  const [failureByBank, setFailureByBank] = useState([]);
  const [highRiskData, setHighRiskData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchFailureAnalysis(), fetchBankPerformance(), fetchFailureByBank(), fetchHighRiskMandates()])
      .then(([f, b, fb, hr]) => {
        setFailureData(f);
        setBankData(b);
        setFailureByBank(fb);
        setHighRiskData(hr);
        setLoading(false);
      })
      .catch(err => { console.error(err); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="flex-center" style={{ height: '100%', flexDirection: 'column', gap: '16px' }}>
        <Loader2 size={40} color="var(--accent-primary)" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Executing aggregation pipelines on Atlas...</p>
        <style>{'@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
      </div>
    );
  }

  const currentPipeline = PIPELINES[selectedPipeline];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
      {/* Header */}
      <div className="glass-panel animate-fade-in" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database color="var(--accent-success)" />
          MongoDB Aggregation Framework — Live Pipeline Demo
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Each visualization below is generated by executing a real aggregation pipeline against your MongoDB Atlas cluster in real-time. Select a pipeline to view its MQL definition and live output.
        </p>
      </div>

      {/* Pipeline Selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {PIPELINES.map((p, idx) => (
          <div
            key={idx}
            className="glass-panel"
            onClick={() => setSelectedPipeline(idx)}
            style={{
              padding: '16px',
              cursor: 'pointer',
              borderColor: selectedPipeline === idx ? 'var(--accent-primary)' : 'var(--border-color)',
              background: selectedPipeline === idx ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-card)',
            }}
          >
            <div className="flex-between">
              <span style={{ fontWeight: '600', fontSize: '0.9rem', color: selectedPipeline === idx ? 'var(--accent-primary)' : 'var(--text-primary)' }}>{p.title}</span>
              <ChevronRight size={16} color={selectedPipeline === idx ? 'var(--accent-primary)' : 'var(--text-muted)'} />
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>{p.description}</p>
          </div>
        ))}
      </div>

      {/* Pipeline Code & Output */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', flex: 1, minHeight: '300px' }}>
        {/* Left: Code */}
        <div className="glass-panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="flex-between" style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border-color)' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
              <Code2 size={18} />
              MQL Pipeline Definition
            </h4>
            <span className="badge badge-success">LIVE</span>
          </div>
          <div style={{ flex: 1, background: 'var(--bg-primary)', borderRadius: '8px', padding: '16px', overflowY: 'auto' }}>
            <pre style={{ margin: 0, color: '#e2e8f0', fontSize: '0.8rem', fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'pre-wrap', lineHeight: '1.6' }}>
              <code>{currentPipeline.code}</code>
            </pre>
          </div>
        </div>

        {/* Right: Chart Output */}
        <div className="glass-panel animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="flex-between" style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border-color)' }}>
            <h4 style={{ fontSize: '0.95rem' }}>Pipeline Output (Atlas Charts View)</h4>
            <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>{currentPipeline.endpoint}</span>
          </div>

          {selectedPipeline === 0 && (
            <div style={{ flex: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={failureData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                  <XAxis type="number" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis dataKey="reason" type="category" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} width={130} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: '8px' }} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                  <Bar dataKey="count" fill="var(--accent-danger)" radius={[0, 4, 4, 0]} barSize={24} name="Failures" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {selectedPipeline === 1 && (
            <div style={{ flex: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bankData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                  <XAxis dataKey="bank" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', borderRadius: '8px' }} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                  <Bar dataKey="success" stackId="a" fill="#10b981" name="Success" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {selectedPipeline === 2 && (
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {failureByBank.map((bank, idx) => (
                <div key={idx} style={{ background: 'var(--bg-primary)', borderRadius: '8px', padding: '12px' }}>
                  <div className="flex-between" style={{ marginBottom: '8px' }}>
                    <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{bank.bank}</span>
                    <span className="badge badge-danger" style={{ fontSize: '0.7rem' }}>{bank.totalFailures} failures</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {bank.reasons.map((r, rIdx) => (
                      <div key={rIdx} style={{ fontSize: '0.75rem', padding: '4px 8px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '4px', color: 'var(--text-secondary)' }}>
                        {r.reason}: <strong style={{ color: 'var(--accent-danger)' }}>{r.count}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedPipeline === 3 && (
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '12px' }}>
                {highRiskData.map((m, idx) => (
                  <div key={idx} style={{ background: 'var(--bg-primary)', borderRadius: '8px', padding: '16px', borderLeft: '4px solid var(--accent-danger)' }}>
                    <div className="flex-between" style={{ marginBottom: '8px' }}>
                      <strong style={{ color: 'var(--text-primary)', fontSize: '1.1rem' }}>{m.mandateId}</strong>
                      <span className="badge badge-danger" style={{ fontSize: '0.75rem' }}>{m.failureRate}% Fail</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div>Bank: <strong>{m.bank}</strong></div>
                      <div>Purpose: <strong>{m.purpose}</strong></div>
                      <div>Failed: <strong style={{ color: 'var(--accent-danger)' }}>{m.failedTxns}/{m.totalTxns}</strong></div>
                      <div>Lost: <strong>₹{m.totalLost?.toLocaleString()}</strong></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
