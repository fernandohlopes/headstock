import type { ReactNode } from 'react';
import { LibraryProvider, useLibrary } from './store/library';
import { ToastProvider, TopBar } from './components/ui';
import { UpdatePrompt } from './components/UpdatePrompt';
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

function Router() {
  const path = usePath();
  const { ready } = useLibrary();
  if (!ready) return <div className="loading">Carregando repertório…</div>;
  for (const [pattern, render] of routes) {
    const params = match(pattern, path);
    if (params) return <>{render(params, path)}</>;
  }
  return (
    <div className="screen">
      <TopBar title="Página não encontrada" back="/" />
      <p className="muted">Esse endereço não existe.</p>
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
