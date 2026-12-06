import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { StatusDot, TopBar } from '../components/ui';
import { useLibrary } from '../store/library';
import { navigate } from '../lib/router';
import { formatDuration, normalizeText } from '../lib/util';
import { STATUS_LABEL, type Song, type SongStatus } from '../types';

type Filter = 'todas' | SongStatus;

export function filterSongs(songs: Song[], q: string, status: Filter) {
  const nq = normalizeText(q.trim());
  return songs
    .filter((s) => status === 'todas' || s.status === status)
    .filter(
      (s) => !nq || normalizeText(s.title).includes(nq) || normalizeText(s.artist ?? '').includes(nq),
    )
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

export function RepertoirePage() {
  const { songs } = useLibrary();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Filter>('todas');
  const list = useMemo(() => filterSongs(songs, q, status), [songs, q, status]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { todas: songs.length };
    for (const s of songs) c[s.status] = (c[s.status] ?? 0) + 1;
    return c;
  }, [songs]);

  return (
    <div className="screen">
      <TopBar title="Repertório" sub={`${songs.length} músicas`} back={false}>
        <button className="btn primary" onClick={() => navigate('/musica/nova')}>
          <Icon name="plus" /> Nova
        </button>
      </TopBar>

      <div className="stack">
        <div className="search">
          <Icon name="search" />
          <input
            className="input"
            type="search"
            placeholder="Buscar por título ou artista"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="chips" role="group" aria-label="Filtrar por status">
          {(['todas', 'pronta', 'ensaiando', 'a_definir'] as Filter[]).map((f) => (
            <button key={f} className={'chip' + (status === f ? ' on' : '')} onClick={() => setStatus(f)}>
              {f === 'todas' ? 'Todas' : STATUS_LABEL[f]} ({counts[f] ?? 0})
            </button>
          ))}
        </div>

        <ul className="list">
          {list.map((s) => (
            <li key={s.id}>
              <button className="list-item" onClick={() => navigate(`/musica/${s.id}`)}>
                <StatusDot status={s.status} />
                <span className="grow">
                  <div className="title">{s.title}</div>
                  <div className="meta">
                    {[s.artist, s.bandKey && `Tom ${s.bandKey}`, s.singer].filter(Boolean).join(' · ') ||
                      STATUS_LABEL[s.status]}
                  </div>
                </span>
                <span className="meta">{formatDuration(s.durationSec)}</span>
                <span className="chev" aria-hidden>›</span>
              </button>
            </li>
          ))}
          {list.length === 0 && <p className="muted center">Nenhuma música encontrada.</p>}
        </ul>
      </div>
    </div>
  );
}
