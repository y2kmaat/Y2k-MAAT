import { useState, type ReactNode } from 'react';
import type { Route } from '../hooks/useHashRoute';
import { useStore } from '../state/store';
import { Icon, type IconName } from './Icon';
import { Modal } from './ui';

const NAV: { route: Route; label: string; icon: IconName }[] = [
  { route: '/', label: 'Home', icon: 'home' },
  { route: '/transactions', label: 'Money', icon: 'money' },
  { route: '/scan', label: 'Scan receipt', icon: 'scan' },
  { route: '/talk', label: 'Talk', icon: 'mic' },
  { route: '/savings', label: "Kids' future", icon: 'piggy' },
  { route: '/cards', label: 'Saved cards', icon: 'card' },
  { route: '/meetings', label: 'Meetings', icon: 'notes' },
  { route: '/settings', label: 'Settings', icon: 'settings' },
];
const TABS: Route[] = ['/', '/transactions', '/scan', '/talk'];
const MORE = NAV.filter((n) => !TABS.includes(n.route));

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const { storageError, dismissStorageError } = useStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const inMore = MORE.some((m) => m.route === route);

  return (
    <div className="app">
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Main">
        <a className="brand" href="#/">
          <img src="./logo.webp" alt="" width={44} height={44} />
          <span>
            Y2K <b>LIFE</b>
          </span>
        </a>
        <nav>
          <ul>
            {NAV.map((n) => (
              <li key={n.route}>
                <a href={`#${n.route}`} className={route === n.route ? 'is-active' : ''} aria-current={route === n.route ? 'page' : undefined}>
                  <Icon name={n.icon} />
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="side-foot">Your data stays on this device.</p>
      </aside>

      <header className="topbar">
        <a className="brand" href="#/">
          <img src="./logo.webp" alt="" width={34} height={34} />
          <span>
            Y2K <b>LIFE</b>
          </span>
        </a>
        <a className="icon-btn on-dark" href="#/settings" aria-label="Settings">
          <Icon name="settings" />
        </a>
      </header>

      <main id="main" tabIndex={-1}>
        {storageError && (
          <div className="banner" role="alert">
            <Icon name="info" size={18} />
            <span>{storageError}</span>
            <button type="button" className="icon-btn" aria-label="Dismiss" onClick={dismissStorageError}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        {children}
      </main>

      <nav className="tabbar" aria-label="Main">
        {TABS.map((r) => {
          const n = NAV.find((x) => x.route === r)!;
          return (
            <a key={r} href={`#${r}`} className={route === r ? 'is-active' : ''} aria-current={route === r ? 'page' : undefined}>
              <Icon name={n.icon} size={22} />
              <span>{r === '/scan' ? 'Scan' : n.label}</span>
            </a>
          );
        })}
        <button type="button" className={inMore ? 'is-active' : ''} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
          <Icon name="more" size={22} />
          <span>More</span>
        </button>
      </nav>

      <Modal open={moreOpen} title="More" onClose={() => setMoreOpen(false)} size="sm">
        <ul className="more-list">
          {MORE.map((n) => (
            <li key={n.route}>
              <a href={`#${n.route}`} onClick={() => setMoreOpen(false)} aria-current={route === n.route ? 'page' : undefined}>
                <Icon name={n.icon} />
                {n.label}
                <Icon name="chevronR" size={16} />
              </a>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
