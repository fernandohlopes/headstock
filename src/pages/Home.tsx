import { Icon } from '../components/Icon';
import { useActiveSetlist, useLibrary } from '../store/library';
import { flattenSetlist, missingDurations, setlistDuration } from '../lib/library';
import { formatDateTime, formatTotal } from '../lib/util';
import { navigate } from '../lib/router';

export function HomePage() {
  const { setlists, songsById, meta, setPrefs } = useLibrary();
  const active = useActiveSetlist();
  const total = active ? setlistDuration(active, songsById) : 0;
  const missing = active ? missingDurations(active, songsById) : 0;
  const count = active ? flattenSetlist(active).reduce((n, f) => n + f.item.songIds.length, 0) : 0;
  const iconUrl = import.meta.env.BASE_URL + 'icon.svg';

  return (
    <div className="screen">
      <header className="topbar">
        <div className="logo">
          <img src={iconUrl} alt="" />
          <b>Headstock</b>
        </div>
        <span className="spacer" />
        <button className="btn ghost icon" aria-label="Configurações" onClick={() => navigate('/config')}>
          <Icon name="settings" />
        </button>
      </header>

      <div className="stack">
        <section className="card stack">
          <div className="field">
            <label htmlFor="active-setlist">Setlist ativo</label>
            <select
              id="active-setlist"
              className="input"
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
          <div className="row wrap" style={{ gap: 24 }}>
            <div className="stat">
              <b>{formatTotal(total)}</b>
              <span>tempo estimado</span>
            </div>
            <div className="stat">
              <b>{count}</b>
              <span>músicas</span>
            </div>
            <div className="stat">
              <b>{active?.sets.length ?? 0}</b>
              <span>sets</span>
            </div>
          </div>
          {missing > 0 && (
            <p className="small faint" style={{ margin: 0 }}>
              {missing} música(s) sem duração cadastrada — o tempo total está incompleto.
            </p>
          )}
        </section>

        <div className="big-buttons">
          <button
            className="btn primary wide"
            disabled={!active}
            onClick={() => active && navigate(`/palco/${active.id}/0`)}
          >
            <Icon name="stage" /> Modo palco
          </button>
          <button className="btn" onClick={() => navigate('/repertorio')}>
            <Icon name="music" /> Repertório
          </button>
          <button className="btn" onClick={() => navigate('/setlists')}>
            <Icon name="list" /> Setlists
          </button>
          <button className="btn" disabled={!active} onClick={() => active && navigate(`/setlist/${active.id}`)}>
            <Icon name="eye" /> Ver setlist
          </button>
          <button className="btn" onClick={() => navigate('/config?secao=sync')}>
            <Icon name="sync" /> Sincronizar
          </button>
        </div>

        <section className="card small">
          <div className="row">
            <Icon name="clock" />
            <span>
              Última sincronização: <b>{formatDateTime(meta.lastSyncAt)}</b>
            </span>
          </div>
          {meta.localDirty && (
            <p className="muted" style={{ margin: '8px 0 0' }}>
              Há alterações neste aparelho que ainda não foram enviadas.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
