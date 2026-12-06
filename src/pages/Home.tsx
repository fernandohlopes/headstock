import { useMemo } from 'react';
import { Icon } from '../components/Icon';
import { useActiveSetlist, useLibrary } from '../store/library';
import { flattenSetlist, itemsDuration, setlistDuration } from '../lib/library';
import { formatDateTime, formatTotal } from '../lib/util';
import { navigate } from '../lib/router';
import { STATUS_LABEL, type SongStatus } from '../types';
import { syncNow, useAutoSyncStatus } from '../components/AutoSync';

const STATUSES: SongStatus[] = ['pronta', 'ensaiando', 'a_definir'];

export function HomePage() {
  const { setlists, songsById, meta, setPrefs } = useLibrary();
  const active = useActiveSetlist();
  const auto = useAutoSyncStatus();
  const autoOn = !!meta.auto && auto.status !== 'off';

  const info = useMemo(() => {
    if (!active) return null;
    const flat = flattenSetlist(active);
    const songIds = flat.flatMap((f) => f.item.songIds);
    const counts: Record<SongStatus, number> = { pronta: 0, ensaiando: 0, a_definir: 0 };
    let missing = 0;
    for (const id of songIds) {
      const s = songsById.get(id);
      if (!s) continue;
      counts[s.status]++;
      if (!s.durationSec) missing++;
    }
    return {
      total: setlistDuration(active, songsById),
      songs: songIds.length,
      counts,
      missing,
    };
  }, [active, songsById]);

  return (
    <div className="screen">
      <header className="topbar">
        <div className="logo">
          <img src={import.meta.env.BASE_URL + 'icon.svg'} alt="" />
          <b>Headstock</b>
        </div>
      </header>

      <div className="home-grid">
        {/* Setlist ativo */}
        <section className="home-hero span-2">
          <div className="home-eyebrow">Setlist do show</div>
          <div className="home-setlist">
            <select
              aria-label="Escolher setlist ativo"
              value={active?.id ?? ''}
              onChange={(e) => setPrefs({ activeSetlistId: e.target.value })}
            >
              {setlists.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {info && (
            <div className="home-stats">
              <div className="stat">
                <b>{formatTotal(info.total)}</b>
                <span>duração{info.missing ? '*' : ''}</span>
              </div>
              <div className="stat">
                <b>{info.songs}</b>
                <span>músicas</span>
              </div>
              <div className="stat">
                <b>{active?.sets.length ?? 0}</b>
                <span>sets</span>
              </div>
            </div>
          )}
          <button
            className="btn primary home-cta"
            disabled={!active}
            onClick={() => active && navigate(`/palco/${active.id}/0`)}
          >
            <Icon name="stage" /> Começar modo palco
          </button>
          {info?.missing ? (
            <p className="small faint" style={{ margin: '10px 0 0' }}>
              * {info.missing} música(s) sem duração cadastrada.
            </p>
          ) : null}
        </section>

        {/* Sets */}
        {active && (
          <section className="card">
            <div className="row" style={{ marginBottom: 4 }}>
              <h2 style={{ margin: 0, flex: 1 }}>Sets</h2>
              <button className="btn ghost sm" onClick={() => navigate(`/setlist/${active.id}`)}>
                Ver setlist <Icon name="next" size={16} />
              </button>
            </div>
            {active.sets.map((b) => (
              <button key={b.id} className="set-row" onClick={() => navigate(`/setlist/${active.id}`)}>
                <span className="grow">
                  <div className="name">{b.name}</div>
                  <div className="small muted">{b.items.length} itens</div>
                </span>
                <span className="small muted">{formatTotal(itemsDuration(b.items, songsById))}</span>
              </button>
            ))}
          </section>
        )}

        <div className="stack">
          {/* Prontidão */}
          {info && (
            <section className="card">
              <h2>Prontidão do repertório</h2>
              <div className="status-bar" role="img" aria-label="Distribuição por status">
                {STATUSES.map((s) =>
                  info.counts[s] ? (
                    <span key={s} className={`status-${s}`} style={{ flex: info.counts[s] }} />
                  ) : null,
                )}
              </div>
              <div className="legend">
                {STATUSES.map((s) => (
                  <span key={s}>
                    <span className={`status-dot status-${s}`} />
                    {STATUS_LABEL[s]} <b>{info.counts[s]}</b>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Sincronização */}
          <section className="card">
            <div className="row" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0, flex: 1 }}>Sincronização</h2>
              {autoOn ? (
                <span className={'sync-pill' + (auto.status === 'idle' ? '' : ' warn')}>
                  {auto.status === 'syncing'
                    ? 'Sincronizando…'
                    : auto.status === 'idle'
                      ? 'Automática · em dia'
                      : auto.status === 'offline'
                        ? 'Sem internet'
                        : 'Toque em sincronizar'}
                </span>
              ) : meta.localDirty ? (
                <span className="sync-pill warn">Alterações não enviadas</span>
              ) : meta.lastSyncAt ? (
                <span className="sync-pill">
                  <Icon name="check" size={14} /> Em dia
                </span>
              ) : null}
            </div>
            <p className="small muted" style={{ margin: '0 0 12px' }}>
              Última: <b style={{ color: 'var(--text)' }}>{formatDateTime(meta.lastSyncAt)}</b>
            </p>
            <button
              className="btn"
              style={{ width: '100%' }}
              onClick={() => (autoOn ? syncNow(true) : navigate('/config?secao=sync'))}
            >
              <Icon name="sync" /> Sincronizar
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
