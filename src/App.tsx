import { useEffect } from 'react';
import { useHashRoute, type Route } from './hooks/useHashRoute';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Scan } from './pages/Scan';
import { Talk } from './pages/Talk';
import { Savings } from './pages/Savings';
import { Cards } from './pages/Cards';
import { Meetings } from './pages/Meetings';
import { Settings } from './pages/Settings';

const TITLES: Record<Route, string> = {
  '/': 'Dashboard',
  '/transactions': 'Income & expenses',
  '/scan': 'Scan a receipt',
  '/talk': 'Talk',
  '/savings': "Kids' future",
  '/cards': 'Saved cards',
  '/meetings': 'Meetings',
  '/settings': 'Settings',
};

export function App() {
  const { route, query } = useHashRoute();
  useEffect(() => {
    document.title = `${TITLES[route]} · Y2K LIFE`;
  }, [route]);
  let page;
  switch (route) {
    case '/transactions': page = <Transactions query={query} />; break;
    case '/scan': page = <Scan />; break;
    case '/talk': page = <Talk query={query} />; break;
    case '/savings': page = <Savings query={query} />; break;
    case '/cards': page = <Cards />; break;
    case '/meetings': page = <Meetings />; break;
    case '/settings': page = <Settings />; break;
    default: page = <Dashboard />;
  }
  return <Layout route={route}>{page}</Layout>;
}
