import { Icon, type IconName } from './Icon';
import { navigate } from '../lib/router';
import { useActiveSetlist } from '../store/library';

interface Tab {
  label: string;
  icon: IconName;
  to: string;
  match: (path: string) => boolean;
}

const TABS: Tab[] = [
  { label: 'Início', icon: 'home', to: '/', match: (p) => p === '/' },
  { label: 'Repertório', icon: 'music', to: '/repertorio', match: (p) => p.startsWith('/repertorio') || p.startsWith('/musica') },
  { label: 'Setlists', icon: 'list', to: '/setlists', match: (p) => p.startsWith('/setlist') },
  { label: 'Ajustes', icon: 'settings', to: '/config', match: (p) => p.startsWith('/config') },
];

/** Navegação principal: barra inferior no celular, trilho lateral no tablet deitado/computador. */
export function TabBar({ path }: { path: string }) {
  const active = useActiveSetlist();
  const tabs = TABS.map((t) => (
    <button
      key={t.to}
      className={'tab-item' + (t.match(path) ? ' on' : '')}
      aria-current={t.match(path) ? 'page' : undefined}
      onClick={() => navigate(t.to)}
    >
      <Icon name={t.icon} size={24} />
      <span>{t.label}</span>
    </button>
  ));
  const stage = (
    <button
      key="palco"
      className="tab-item tab-stage"
      disabled={!active}
      onClick={() => active && navigate(`/palco/${active.id}/0`)}
      aria-label="Modo palco"
    >
      <span className="tab-stage-btn">
        <Icon name="stage" size={24} />
      </span>
      <span>Palco</span>
    </button>
  );
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      <img className="tabbar-logo" src={import.meta.env.BASE_URL + 'icon.svg'} alt="Headstock" />
      {tabs.slice(0, 2)}
      {stage}
      {tabs.slice(2)}
    </nav>
  );
}
