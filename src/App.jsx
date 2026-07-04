import React, { useState } from 'react';
import { LayoutDashboard, BrainCircuit, Database, BarChart3, Monitor, BellRing, UserCircle, Settings } from 'lucide-react';
import Dashboard from './components/Dashboard';
import AiInsights from './components/AiInsights';
import Analytics from './components/Analytics';
import AtlasCharts from './components/AtlasCharts';
import EmbeddedCharts from './components/EmbeddedCharts';
import './index.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const TABS = {
    dashboard: { label: 'Executive Dashboard', component: Dashboard },
    charts: { label: 'Atlas Charts', component: AtlasCharts },
    embed: { label: 'Embedded Dashboard', component: EmbeddedCharts },
    ai: { label: 'AI-Driven Intelligence', component: AiInsights },
    analytics: { label: 'Aggregation Pipelines', component: Analytics },
  };

  const ActiveComponent = TABS[activeTab].component;

  return (
    <div className="app-container" style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <div className="sidebar glass-panel" style={{ width: '260px', margin: '16px', display: 'flex', flexDirection: 'column', gap: '24px', zIndex: 10, flexShrink: 0 }}>
        <div className="logo flex-center" style={{ gap: '12px', justifyContent: 'flex-start' }}>
          <div style={{
            background: 'linear-gradient(135deg, #00684A, #00ED64)',
            width: '36px', height: '36px', borderRadius: '8px',
            display: 'flex', placeItems: 'center', justifyContent: 'center'
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h-2v-6h2v6zm4 0h-2v-6h2v6zm0-8h-6V7h6v2z"/></svg>
          </div>
          <div>
            <h2 className="text-gradient" style={{ fontSize: '1.1rem' }}>eNACH Analytics</h2>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Powered by MongoDB Atlas</span>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
          <NavItem icon={<LayoutDashboard size={20} />} label="Dashboard" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <NavItem icon={<BarChart3 size={20} />} label="Atlas Charts" active={activeTab === 'charts'} onClick={() => setActiveTab('charts')} />
          <NavItem icon={<Monitor size={20} />} label="Embedded Dashboard" active={activeTab === 'embed'} onClick={() => setActiveTab('embed')} />
          <NavItem icon={<BrainCircuit size={20} />} label="AI Insights" active={activeTab === 'ai'} onClick={() => setActiveTab('ai')} />
          <NavItem icon={<Database size={20} />} label="Aggregation Engine" active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
        </nav>

        <div className="sidebar-footer" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <NavItem icon={<Settings size={20} />} label="Settings" />
          <NavItem icon={<UserCircle size={20} />} label="Bank Admin" />
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content" style={{ flex: 1, padding: '16px 16px 16px 0', overflowY: 'auto' }}>
        <header className="glass-panel flex-between" style={{ padding: '12px 24px', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: '500', color: 'var(--text-secondary)' }}>
            {TABS[activeTab].label}
          </h2>
          <div className="header-actions" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{ position: 'relative', cursor: 'pointer' }}>
              <BellRing size={20} color="var(--text-secondary)" />
              <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '8px', height: '8px', background: 'var(--accent-danger)', borderRadius: '50%' }}></span>
            </div>
            <div className="badge badge-success" style={{ fontSize: '0.7rem' }}>● Connected to Atlas</div>
          </div>
        </header>

        <main className="animate-fade-in" style={{ height: 'calc(100% - 85px)' }}>
          <ActiveComponent />
        </main>
      </div>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '11px 16px', borderRadius: '8px', cursor: 'pointer',
        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
        background: active ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
        borderLeft: active ? '3px solid var(--accent-primary)' : '3px solid transparent',
        transition: 'all 0.2s ease'
      }}
      onMouseOver={(e) => { if (!active) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'; }}
      onMouseOut={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
    >
      {icon}
      <span style={{ fontWeight: active ? '500' : '400', fontSize: '0.9rem' }}>{label}</span>
    </div>
  );
}

export default App;
