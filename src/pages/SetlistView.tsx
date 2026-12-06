import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '../components/Icon';
import { Modal, StatusDot, TopBar } from '../components/ui';
import { SongPicker } from '../components/SongPicker';
import { useLibrary } from '../store/library';
import { navigate } from '../lib/router';
import { flattenSetlist, itemDuration, itemsDuration, setlistDuration } from '../lib/library';
import {
  EXTRAS,
  addItem,
  deleteSet,
  findContainer,
  fromContainers,
  mergeWithNext,
  moveItemTo,
  moveSet,
  removeItem,
  splitItem,
  toContainers,
  updateItem,
  type Containers,
} from '../lib/setlistOps';
import { formatDuration, formatTotal, uid } from '../lib/util';
import type { SetItem, Setlist, Song } from '../types';

export const FORMATS = ['Abertura', 'Inteira', 'Medley', 'Final', 'Bis', 'A definir'];

export function SetlistPage({ id }: { id: string }) {
  const lib = useLibrary();
  const sl = lib.setlists.find((s) => s.id === id);
  const [drag, setDrag] = useState<{ base: string; c: Containers } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const containers = useMemo(() => {
    if (!sl) return {} as Containers;
    return drag && drag.base === sl.updatedAt ? drag.c : toContainers(sl);
  }, [sl, drag]);

  if (!sl) {
    return (
      <div className="screen">
        <TopBar title="Setlist não encontrado" back="/setlists" />
      </div>
    );
  }
  const setlist = sl;

  // posição de cada item no modo palco (sets + extras)
  const stageIndex = new Map(flattenSetlist(setlist, true).map((f, i) => [f.item.id, i]));
  let counter = 0;
  const numbers = new Map<string, number>();
  for (const b of setlist.sets) for (const it of containers[b.id] ?? []) numbers.set(it.id, ++counter);

  const save = (next: Setlist) => lib.saveSetlist(next);

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    setDrag({ base: setlist.updatedAt, c: toContainers(setlist) });
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setDrag((d) => {
      if (!d) return d;
      const c = d.c;
      const from = findContainer(c, String(active.id));
      const to = findContainer(c, String(over.id));
      if (!from || !to || from === to) return d;
      const item = c[from].find((i) => i.id === active.id)!;
      const overIndex = c[to].findIndex((i) => i.id === over.id);
      const at = overIndex >= 0 ? overIndex : c[to].length;
      return {
        ...d,
        c: {
          ...c,
          [from]: c[from].filter((i) => i.id !== active.id),
          [to]: [...c[to].slice(0, at), item, ...c[to].slice(at)],
        },
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!drag) return;
    let c = drag.c;
    if (over) {
      const from = findContainer(c, String(active.id));
      const to = findContainer(c, String(over.id));
      if (from && to && from === to) {
        const oldI = c[from].findIndex((i) => i.id === active.id);
        const newI = c[to].findIndex((i) => i.id === over.id);
        if (newI >= 0 && oldI !== newI) c = { ...c, [to]: arrayMove(c[to], oldI, newI) };
      }
    }
    setDrag({ ...drag, c });
    save(fromContainers(setlist, c));
  }

  const activeItem = activeId
    ? Object.values(containers)
        .flat()
        .find((i) => i.id === activeId)
    : undefined;

  const renderList = (key: string, items: SetItem[]) => (
    <DroppableList id={key} empty={items.length === 0}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        {items.map((it) => (
          <SortableItem
            key={it.id}
            item={it}
            number={numbers.get(it.id)}
            songsById={lib.songsById}
            onOpen={() => navigate(`/palco/${setlist.id}/${stageIndex.get(it.id) ?? 0}`)}
            onEdit={() => setEditing(it.id)}
          />
        ))}
      </SortableContext>
    </DroppableList>
  );

  const total = setlistDuration(setlist, lib.songsById);
  const editingItem = editing
    ? Object.values(toContainers(setlist))
        .flat()
        .find((i) => i.id === editing)
    : undefined;

  return (
    <div className="screen">
      <TopBar title={setlist.name} sub={`Tempo estimado: ${formatTotal(total)}`} back="/setlists">
        <button className="btn icon" aria-label="Imprimir" title="Imprimir" onClick={() => navigate(`/imprimir/${setlist.id}`)}>
          <Icon name="print" />
        </button>
        <button className="btn primary icon" aria-label="Modo palco" title="Modo palco" onClick={() => navigate(`/palco/${setlist.id}/0`)}>
          <Icon name="stage" />
        </button>
      </TopBar>

      <p className="small faint" style={{ marginTop: 0 }}>
        Toque numa música para abrir no modo palco. Arraste pela alça <Icon name="grip" size={14} /> para reordenar ou
        mover entre sets. Use <Icon name="more" size={14} /> para formato, medley e notas.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setDrag(null);
        }}
      >
        {setlist.sets.map((b, bi) => {
          const items = containers[b.id] ?? [];
          return (
            <section key={b.id} className="set-block">
              <div className="set-head">
                <h2>{b.name}</h2>
                <span className="set-time">{formatTotal(itemsDuration(items, lib.songsById))}</span>
                <SetMenu
                  first={bi === 0}
                  last={bi === setlist.sets.length - 1}
                  onRename={() => {
                    const name = window.prompt('Nome do set:', b.name);
                    if (name?.trim())
                      save({ ...setlist, sets: setlist.sets.map((s) => (s.id === b.id ? { ...s, name: name.trim() } : s)) });
                  }}
                  onMove={(d) => save(moveSet(setlist, b.id, d))}
                  onDelete={() => {
                    if (window.confirm(`Excluir “${b.name}”? As músicas dele vão para “Músicas adicionais”.`))
                      save(deleteSet(setlist, b.id));
                  }}
                />
              </div>
              {renderList(b.id, items)}
              <button className="btn ghost sm add-btn" onClick={() => setAddingTo(b.id)}>
                <Icon name="plus" /> Adicionar música
              </button>
            </section>
          );
        })}

        <button
          className="btn"
          style={{ width: '100%', marginTop: 8 }}
          onClick={() => {
            const name = window.prompt('Nome do novo set:', `SET ${setlist.sets.length + 1}`);
            if (name?.trim())
              save({ ...setlist, sets: [...setlist.sets, { id: uid('set-'), name: name.trim(), items: [] }] });
          }}
        >
          <Icon name="plus" /> Novo set
        </button>

        <section className="set-block extras">
          <div className="set-head">
            <h2>Músicas adicionais — posição a definir</h2>
          </div>
          {renderList(EXTRAS, containers[EXTRAS] ?? [])}
          <button className="btn ghost sm add-btn" onClick={() => setAddingTo(EXTRAS)}>
            <Icon name="plus" /> Adicionar música
          </button>
        </section>

        <DragOverlay>
          {activeItem ? (
            <div className="set-item overlay">
              <span className="drag-handle">
                <Icon name="grip" />
              </span>
              <ItemContent item={activeItem} songsById={lib.songsById} number={numbers.get(activeItem.id)} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {addingTo && (
        <SongPicker
          title="Adicionar ao set"
          onClose={() => setAddingTo(null)}
          onPick={(songId) => {
            save(addItem(setlist, addingTo, { id: uid('item-'), songIds: [songId], format: addingTo === EXTRAS ? 'A definir' : 'Inteira' }));
            setAddingTo(null);
          }}
        />
      )}

      {editingItem && (
        <ItemEditor
          setlist={setlist}
          item={editingItem}
          songsById={lib.songsById}
          onSave={save}
          onClose={() => setEditing(null)}
          onOpenStage={() => navigate(`/palco/${setlist.id}/${stageIndex.get(editingItem.id) ?? 0}`)}
        />
      )}
    </div>
  );
}

function DroppableList({ id, empty, children }: { id: string; empty: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <ul ref={setNodeRef} className={'set-items' + (isOver ? ' over' : '')}>
      {children}
      {empty && <li className="set-empty">Arraste músicas para cá ou toque em “Adicionar música”.</li>}
    </ul>
  );
}

function ItemContent({ item, songsById, number }: { item: SetItem; songsById: Map<string, Song>; number?: number }) {
  const dur = itemDuration(item, songsById);
  return (
    <>
      <span className="set-num">{number ?? '•'}</span>
      <span className="grow">
        <span className="set-titles">
          {item.songIds.map((sid, i) => {
            const s = songsById.get(sid);
            return (
              <span key={sid + i} className="set-song">
                {s && <StatusDot status={s.status} />}
                {s?.title ?? '(removida)'}
                {i < item.songIds.length - 1 && <span className="faint"> /</span>}
              </span>
            );
          })}
        </span>
        <span className="meta">
          <span className="format-tag">{item.format}</span>
          {item.songIds.length === 1 && songsById.get(item.songIds[0])?.bandKey && (
            <> · Tom {songsById.get(item.songIds[0])?.bandKey}</>
          )}
          {dur > 0 && <> · {formatDuration(dur)}</>}
        </span>
        {item.transitionNote && <span className="set-note">↪ {item.transitionNote}</span>}
      </span>
    </>
  );
}

function SortableItem({
  item,
  number,
  songsById,
  onOpen,
  onEdit,
}: {
  item: SetItem;
  number?: number;
  songsById: Map<string, Song>;
  onOpen: () => void;
  onEdit: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <li
      ref={setNodeRef}
      className="set-item"
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 }}
    >
      <button className="drag-handle" aria-label="Arrastar para reordenar" {...attributes} {...listeners}>
        <Icon name="grip" />
      </button>
      <button className="set-item-main" onClick={onOpen}>
        <ItemContent item={item} songsById={songsById} number={number} />
      </button>
      <button className="btn ghost icon" aria-label="Editar item" onClick={onEdit}>
        <Icon name="more" />
      </button>
    </li>
  );
}

function SetMenu({
  first,
  last,
  onRename,
  onMove,
  onDelete,
}: {
  first: boolean;
  last: boolean;
  onRename: () => void;
  onMove: (d: number) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn ghost sm icon" aria-label="Opções do set" onClick={() => setOpen(true)}>
        <Icon name="more" />
      </button>
      {open && (
        <Modal title="Opções do set" onClose={() => setOpen(false)}>
          <button className="btn" onClick={() => (setOpen(false), onRename())}>
            <Icon name="edit" /> Renomear
          </button>
          <button className="btn" disabled={first} onClick={() => (setOpen(false), onMove(-1))}>
            <Icon name="up" /> Mover para cima
          </button>
          <button className="btn" disabled={last} onClick={() => (setOpen(false), onMove(1))}>
            <Icon name="down" /> Mover para baixo
          </button>
          <button className="btn danger" onClick={() => (setOpen(false), onDelete())}>
            <Icon name="trash" /> Excluir set
          </button>
        </Modal>
      )}
    </>
  );
}

function ItemEditor({
  setlist,
  item,
  songsById,
  onSave,
  onClose,
  onOpenStage,
}: {
  setlist: Setlist;
  item: SetItem;
  songsById: Map<string, Song>;
  onSave: (sl: Setlist) => void;
  onClose: () => void;
  onOpenStage: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const [format, setFormat] = useState(item.format);
  const [note, setNote] = useState(item.transitionNote ?? '');
  const c = toContainers(setlist);
  const container = findContainer(c, item.id)!;
  const idx = c[container].findIndex((i) => i.id === item.id);
  const hasNext = idx < c[container].length - 1;

  const textChanged = format !== item.format || note !== (item.transitionNote ?? '');
  const patch = (p: Partial<SetItem>) =>
    onSave(updateItem(setlist, item.id, { format, transitionNote: note.trim() || undefined, ...p }));
  const commitText = () => textChanged && patch({});
  const close = () => {
    commitText();
    onClose();
  };
  const moveSong = (i: number, d: number) => {
    const ids = item.songIds.slice();
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    patch({ songIds: ids });
  };

  return (
    <Modal title={item.songIds.length > 1 ? 'Medley' : 'Item do setlist'} onClose={close}>
      <div className="field">
        <label htmlFor="fmt">Formato</label>
        <input
          id="fmt"
          className="input"
          list="formats"
          value={format}
          onChange={(e) => setFormat(e.target.value)}
          onBlur={commitText}
        />
        <datalist id="formats">
          {FORMATS.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
      </div>
      <div className="field">
        <label htmlFor="tn">Nota de transição</label>
        <textarea
          id="tn"
          className="input"
          rows={2}
          placeholder="Ex: Whisky a Go-Go > Instrumental > Proud Mary > Parada seca"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={commitText}
        />
      </div>

      <div className="label">Músicas {item.songIds.length > 1 && '(na ordem do medley)'}</div>
      <ul className="list">
        {item.songIds.map((sid, i) => {
          const s = songsById.get(sid);
          return (
            <li key={sid + i} className="list-item" style={{ cursor: 'default' }}>
              {s && <StatusDot status={s.status} />}
              <span className="grow title">{s?.title ?? '(removida)'}</span>
              {item.songIds.length > 1 && (
                <>
                  <button className="btn sm icon ghost" aria-label="Subir" disabled={i === 0} onClick={() => moveSong(i, -1)}>
                    <Icon name="up" />
                  </button>
                  <button
                    className="btn sm icon ghost"
                    aria-label="Descer"
                    disabled={i === item.songIds.length - 1}
                    onClick={() => moveSong(i, 1)}
                  >
                    <Icon name="down" />
                  </button>
                </>
              )}
              <button className="btn sm icon ghost" aria-label="Abrir música" onClick={() => navigate(`/musica/${sid}`)}>
                <Icon name="eye" />
              </button>
              {item.songIds.length > 1 && (
                <button
                  className="btn sm icon ghost"
                  aria-label="Tirar do medley"
                  onClick={() => patch({ songIds: item.songIds.filter((_, k) => k !== i) })}
                >
                  <Icon name="x" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="row wrap">
        <button className="btn sm" onClick={() => setPicking(true)}>
          <Icon name="plus" /> Juntar outra música (medley)
        </button>
        {hasNext && (
          <button className="btn sm" onClick={() => onSave(mergeWithNext(setlist, item.id))}>
            <Icon name="merge" /> Juntar com o próximo item
          </button>
        )}
        {item.songIds.length > 1 && (
          <button className="btn sm" onClick={() => (onSave(splitItem(setlist, item.id, () => uid('item-'))), onClose())}>
            <Icon name="split" /> Separar medley
          </button>
        )}
      </div>

      <div className="field">
        <label htmlFor="mv">Mover para</label>
        <select
          id="mv"
          className="input"
          value={container}
          onChange={(e) => onSave(moveItemTo(setlist, item.id, e.target.value))}
        >
          {setlist.sets.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value={EXTRAS}>Músicas adicionais — posição a definir</option>
        </select>
      </div>

      <div className="row wrap">
        <button className="btn primary" onClick={() => (commitText(), onOpenStage())}>
          <Icon name="stage" /> Abrir no palco
        </button>
        <span className="spacer" />
        <button
          className="btn danger"
          onClick={() => {
            if (window.confirm('Remover este item do setlist? As músicas continuam no repertório.')) {
              onSave(removeItem(setlist, item.id));
              onClose();
            }
          }}
        >
          <Icon name="trash" /> Remover
        </button>
      </div>

      {picking && (
        <SongPicker
          title="Adicionar ao medley"
          exclude={item.songIds}
          onClose={() => setPicking(false)}
          onPick={(sid) => {
            const f = format === 'Inteira' ? 'Medley' : format;
            setFormat(f);
            patch({ songIds: [...item.songIds, sid], format: f });
            setPicking(false);
          }}
        />
      )}
    </Modal>
  );
}
