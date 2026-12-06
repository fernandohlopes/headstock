import { Icon } from '../components/Icon';
import { StatusBadge, TopBar } from '../components/ui';
import { SongSheet } from '../components/ChordSheet';
import { useLibrary } from '../store/library';
import { navigate } from '../lib/router';

export function SongPage({ id }: { id: string }) {
  const lib = useLibrary();
  const song = lib.songsById.get(id);
  if (!song) {
    return (
      <div className="screen">
        <TopBar title="Música não encontrada" back="/repertorio" />
      </div>
    );
  }
  return (
    <div className="screen" style={{ ['--sheet-font' as string]: `${lib.prefs.fontSize}px` }}>
      <TopBar title={song.title} sub={song.artist} back="/repertorio">
        <button className="btn" onClick={() => navigate(`/musica/${song.id}/editar`)}>
          <Icon name="edit" /> Editar
        </button>
      </TopBar>
      <div className="row" style={{ marginBottom: 8 }}>
        <StatusBadge status={song.status} />
      </div>
      <SongSheet song={song} />
    </div>
  );
}
