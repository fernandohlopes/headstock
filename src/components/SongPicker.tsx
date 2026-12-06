import { useMemo, useState } from 'react';
import { Modal, StatusDot } from './ui';
import { Icon } from './Icon';
import { useLibrary } from '../store/library';
import { filterSongs } from '../pages/Repertoire';
import { CHORDPRO_TEMPLATE } from '../db/seed';
import { nowISO, uid } from '../lib/util';

/** Seletor de música com busca; permite criar uma música nova pelo título. */
export function SongPicker({
  title = 'Escolher música',
  onPick,
  onClose,
  exclude = [],
}: {
  title?: string;
  onPick: (songId: string) => void;
  onClose: () => void;
  exclude?: string[];
}) {
  const { songs, saveSong } = useLibrary();
  const [q, setQ] = useState('');
  const list = useMemo(
    () => filterSongs(songs, q, 'todas').filter((s) => !exclude.includes(s.id)),
    [songs, q, exclude],
  );

  async function createNew() {
    const t = q.trim();
    if (!t) return;
    const id = uid('song-');
    await saveSong({ id, title: t, status: 'a_definir', chordpro: CHORDPRO_TEMPLATE, updatedAt: nowISO() });
    onPick(id);
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="search">
        <Icon name="search" />
        <input
          className="input"
          type="search"
          autoFocus
          placeholder="Buscar ou digitar o nome de uma nova"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {q.trim() && (
        <button className="btn" onClick={createNew}>
          <Icon name="plus" /> Criar música “{q.trim()}”
        </button>
      )}
      <ul className="list">
        {list.map((s) => (
          <li key={s.id}>
            <button className="list-item" onClick={() => onPick(s.id)}>
              <StatusDot status={s.status} />
              <span className="grow">
                <div className="title">{s.title}</div>
                {s.artist && <div className="meta">{s.artist}</div>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
