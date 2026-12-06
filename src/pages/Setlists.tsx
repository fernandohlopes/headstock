import { Icon } from '../components/Icon';
import { TopBar, useToast } from '../components/ui';
import { useLibrary } from '../store/library';
import { navigate } from '../lib/router';
import { flattenSetlist, setlistDuration } from '../lib/library';
import { formatTotal } from '../lib/util';

export function SetlistsPage() {
  const lib = useLibrary();
  const toast = useToast();
  const activeId = lib.prefs.activeSetlistId ?? lib.setlists[0]?.id;

  async function create() {
    const name = window.prompt('Nome do novo setlist (ex: Casamento, Bar):');
    if (!name?.trim()) return;
    const sl = await lib.createSetlist(name.trim());
    navigate(`/setlist/${sl.id}`);
  }

  return (
    <div className="screen">
      <TopBar title="Setlists" sub={`${lib.setlists.length} setlist(s)`} back={false}>
        <button className="btn primary" onClick={create}>
          <Icon name="plus" /> Novo
        </button>
      </TopBar>
      <ul className="list">
        {lib.setlists.map((sl) => {
          const n = flattenSetlist(sl).length;
          const isActive = sl.id === activeId;
          return (
            <li key={sl.id} className="card stack" style={{ padding: 12 }}>
              <button className="list-item" style={{ border: 0, padding: 0 }} onClick={() => navigate(`/setlist/${sl.id}`)}>
                <span className="grow">
                  <div className="title">
                    {sl.name} {isActive && <span className="badge" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }}>ativo</span>}
                  </div>
                  <div className="meta">
                    {sl.sets.length} sets · {n} itens · {formatTotal(setlistDuration(sl, lib.songsById))}
                  </div>
                </span>
                <Icon name="next" />
              </button>
              <div className="row wrap">
                {!isActive && (
                  <button className="btn sm" onClick={() => lib.setPrefs({ activeSetlistId: sl.id })}>
                    <Icon name="check" /> Tornar ativo
                  </button>
                )}
                <button
                  className="btn sm"
                  onClick={async () => {
                    const name = window.prompt('Novo nome do setlist:', sl.name);
                    if (name?.trim()) await lib.saveSetlist({ ...sl, name: name.trim() });
                  }}
                >
                  <Icon name="edit" /> Renomear
                </button>
                <button
                  className="btn sm"
                  onClick={async () => {
                    const c = await lib.duplicateSetlist(sl.id);
                    if (c) toast(`Criado “${c.name}”`);
                  }}
                >
                  <Icon name="copy" /> Duplicar
                </button>
                <button
                  className="btn sm danger"
                  disabled={lib.setlists.length <= 1}
                  onClick={async () => {
                    if (!window.confirm(`Excluir o setlist “${sl.name}”? As músicas continuam no repertório.`)) return;
                    await lib.deleteSetlist(sl.id);
                    if (isActive) {
                      const other = lib.setlists.find((s) => s.id !== sl.id);
                      lib.setPrefs({ activeSetlistId: other?.id });
                    }
                  }}
                >
                  <Icon name="trash" /> Excluir
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
