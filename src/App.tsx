import type { ReactNode } from 'react';
import { LibraryProvider, useLibrary } from './store/library';
import { ToastProvider, TopBar } from './components/ui';
import { UpdatePrompt } from './components/UpdatePrompt';
import { TabBar } from './components/TabBar';
import { useApplyTheme } from './lib/theme';
import { AutoSync } from './components/AutoSync';
import { match, queryParam, usePath } from './lib/router';
import { HomePage } from './pages/Home';
import { RepertoirePage } from './pages/Repertoire';
import { SetlistsPage } from './pages/Setlists';
import { SetlistPage } from './pages/SetlistView';
import { SongPage } from './pages/SongView';
import { StagePage } from './pages/Stage';
import { SongEditorPage } from './pages/SongEditor';
import { PrintSetlistPage } from './pages/PrintSetlist';
import { SettingsPage } from './pages/Settings';

type Route = [pattern: string, render: (p: Record<string, string>, path: string) => ReactNode];

const routes: Route[] = [
  ['/', () => <HomePage />],
  ['/repertorio', () => <RepertoirePage />],
  ['/setlists', () => <SetlistsPage />],
  ['/setlist/:id', (p) => <SetlistPage key={p.id} id={p.id} />],
  ['/musica/nova', () => <SongEditorPage key="nova" />],
  ['/musica/:id', (p) => <SongPage key={p.id} id={p.id} />],
  ['/musica/:id/editar', (p) => <SongEditorPage key={p.id} id={p.id} />],
  ['/config', (_p, path) => <SettingsPage section={queryParam(path, 'secao')} />],
  ['/imprimir/:id', (p) => <PrintSetlistPage id={p.id} />],
  ['/palco/:id/:index', (p) => <StagePage setlistId={p.id} index={Number(p.index) || 0} />],
];

/** Telas em modo "foco" (sem a barra de navegação). */
function isFocusScreen(path: string) {
  return (
    path.startsWith('/palco') ||
    path.startsWith('/imprimir') ||
    path.startsWith('/musica/nova') ||
    /^\/musica\/[^/]+\/editar/.test(path)
  );
}

function Router() {
  const path = usePath();
  const { ready, prefs } = useLibrary();
  useApplyTheme(prefs.theme);
  if (!ready) return <div className="loading">Carregando repertório…</div>;
  let page: ReactNode = (
    <div className="screen">
      <TopBar title="Página não encontrada" back="/" />
      <p className="muted">Esse endereço não existe.</p>
    </div>
  );
  for (const [pattern, render] of routes) {
    const params = match(pattern, path);
    if (params) {
      page = render(params, path);
      break;
    }
  }
  const focus = isFocusScreen(path);
  const sync = <AutoSync path={path} hideBanner={focus} />;
  if (focus)
    return (
      <>
        {page}
        {sync}
      </>
    );
  return (
    <div className="app-shell">
      <div className="app-main">{page}</div>
      {sync}
      <TabBar path={path.split('?')[0]} />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <LibraryProvider>
        <Router />
        <UpdatePrompt />
      </LibraryProvider>
    </ToastProvider>
  );
}
