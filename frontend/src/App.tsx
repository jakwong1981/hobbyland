// frontend/src/App.tsx
import { useState } from 'react';
import { DashboardPage } from './pages/DashboardPage';
import { ImportPage } from './pages/ImportPage';
import { PbandaiPage } from './pages/PbandaiPage';
import { AdminPage } from './pages/AdminPage';
import { FactionCrest } from './components/FactionCrest';
import { FactionToggle } from './components/FactionToggle';
import { FactionWipe } from './components/FactionWipe';
import { ServerSettings } from './components/ServerSettings';
import { useFaction } from './hooks/useFaction';
import { DASHBOARD_SHOPS, SHOP_LABEL } from './shops';

type Page = 'dashboard' | 'pbandai' | 'import' | 'admin';

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const [faction, setFaction] = useFaction();

  return (
    <div className="app-shell">
      <div className="particles" aria-hidden="true" />
      <FactionWipe faction={faction} />
      <header className="app-header">
        <span className="header-stripe" aria-hidden="true" />
        <div className="brand">
          <FactionCrest faction={faction} />
          <div className="brand-text">
            <h1>Gunpla 格價</h1>
            <p className="brand-sub">
              Price Recon // {DASHBOARD_SHOPS.map((shop) => SHOP_LABEL[shop]).join(' × ')}
            </p>
          </div>
        </div>
        <div className="header-controls">
          <FactionToggle value={faction} onChange={setFaction} />
          <ServerSettings />
          <nav aria-label="主導覽">
            <button
              type="button"
              className={page === 'dashboard' ? 'nav-btn active' : 'nav-btn'}
              aria-current={page === 'dashboard' ? 'page' : undefined}
              onClick={() => setPage('dashboard')}
            >
              格價表
            </button>
            <button
              type="button"
              className={page === 'pbandai' ? 'nav-btn active' : 'nav-btn'}
              aria-current={page === 'pbandai' ? 'page' : undefined}
              onClick={() => setPage('pbandai')}
            >
              P-Bandai
            </button>
            <button
              type="button"
              className={page === 'import' ? 'nav-btn active' : 'nav-btn'}
              aria-current={page === 'import' ? 'page' : undefined}
              onClick={() => setPage('import')}
            >
              匯入
            </button>
            <button
              type="button"
              className={page === 'admin' ? 'nav-btn active' : 'nav-btn'}
              aria-current={page === 'admin' ? 'page' : undefined}
              onClick={() => setPage('admin')}
            >
              管理
            </button>
          </nav>
        </div>
      </header>
      <main>
        {page === 'dashboard' && <DashboardPage />}
        {page === 'pbandai' && <PbandaiPage />}
        {page === 'import' && <ImportPage />}
        {page === 'admin' && <AdminPage />}
      </main>
    </div>
  );
}
