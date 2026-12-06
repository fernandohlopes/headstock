import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal, TopBar, useToast } from '../components/ui';
import { useLibrary } from '../store/library';
import { toLibraryFile } from '../lib/library';
import { canShareFiles, exportLibraryFile, libraryFileName, pickLibraryFile } from '../lib/fileio';
import {
  SCOPE_FILE,
  SCOPE_READ,
  downloadLibrary,
  driveConfigured,
  findLibraryFiles,
  findOwnLibraryFile,
  getToken,
  loadGis,
  signOut,
  uploadLibrary,
  type DriveFileInfo,
} from '../lib/drive';
import { decideDownload, remoteHasUnseenVersion } from '../lib/sync';
import { syncNow, useAutoSyncStatus, type AutoSyncStatus } from '../components/AutoSync';
import { formatDateTime } from '../lib/util';
import type { AccidentalPref, LibraryFile } from '../types';

interface Choice {
  label: string;
  value: string;
  kind?: 'primary' | 'danger';
}
interface Ask {
  title: string;
  message: React.ReactNode;
  choices: Choice[];
  resolve: (v: string | null) => void;
}

export function SettingsPage({ section }: { section?: string | null }) {
  const lib = useLibrary();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const syncRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (section === 'sync') syncRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (driveConfigured && navigator.onLine) loadGis().catch(() => {}); // pré-carrega o login
  }, [section]);

  const choose = (title: string, message: React.ReactNode, choices: Choice[]) =>
    new Promise<string | null>((resolve) => setAsk({ title, message, choices, resolve }));

  const localFile = () => toLibraryFile(lib.songs, lib.setlists, lib.meta.deleted);

  async function backupLocal() {
    await exportLibraryFile(localFile(), { name: libraryFileName('headstock-backup') });
  }

  async function run(label: string, fn: () => Promise<void>) {
    if (!navigator.onLine && label !== 'import') {
      toast('Sem internet. Conecte-se para sincronizar.', true);
      return;
    }
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  /** Substitui o repertório local, perguntando antes se houver edições não enviadas. */
  async function applyIncoming(file: LibraryFile, kind: 'download' | 'import', remoteNewer: boolean, conflict: boolean) {
    if (conflict) {
      const v = await choose(
        'Alterações não enviadas',
        <>
          <p style={{ marginTop: 0 }}>
            Este aparelho tem alterações que ainda não foram enviadas
            {lib.meta.localModifiedAt ? ` (última em ${formatDateTime(lib.meta.localModifiedAt)})` : ''}.
          </p>
          <p>
            {remoteNewer
              ? `A versão recebida é mais nova (${formatDateTime(file.exportedAt)}).`
              : `A versão recebida é de ${formatDateTime(file.exportedAt)}.`}{' '}
            Substituir vai apagar as alterações deste aparelho.
          </p>
        </>,
        [
          { label: 'Manter o que está no aparelho', value: 'keep' },
          { label: 'Baixar backup e substituir', value: 'backup', kind: 'primary' },
          { label: 'Substituir', value: 'replace', kind: 'danger' },
        ],
      );
      if (v === 'keep' || v === null) return false;
      if (v === 'backup') await backupLocal();
    }
    await lib.replaceLibrary(file, kind);
    toast(`Repertório atualizado: ${file.songs.length} músicas, ${file.setlists.length} setlist(s).`);
    return true;
  }

  const downloadFromDrive = () =>
    run('download', async () => {
      const token = await getToken(SCOPE_READ);
      const files = await findLibraryFiles(token);
      if (!files.length)
        throw new Error(
          `Arquivo “headstock-repertorio.json” não encontrado no seu Drive. Peça para quem cuida do repertório compartilhar a pasta Headstock com o seu e-mail.`,
        );
      let chosen: DriveFileInfo = files[0];
      if (files.length > 1) {
        const v = await choose(
          'Mais de um arquivo encontrado',
          'Escolha qual repertório baixar:',
          files.slice(0, 5).map((f) => ({
            label: `${f.owners?.[0]?.displayName ?? 'Drive'} — ${formatDateTime(f.modifiedTime)}`,
            value: f.id,
          })),
        );
        if (!v) return;
        chosen = files.find((f) => f.id === v)!;
      }
      const remote = await downloadLibrary(token, chosen.id);
      const { decision, remoteNewer } = decideDownload(lib.meta, remote.exportedAt);
      if (decision === 'up-to-date') {
        const v = await choose('Já está atualizado', `Você já tem a versão de ${formatDateTime(remote.exportedAt)}.`, [
          { label: 'OK', value: 'ok', kind: 'primary' },
          { label: 'Baixar de novo mesmo assim', value: 'again' },
        ]);
        if (v !== 'again') {
          await lib.updateMeta({ lastSyncAt: new Date().toISOString(), lastSyncKind: 'download' });
          return;
        }
      }
      const done = await applyIncoming(remote, 'download', remoteNewer, decision === 'conflict');
      if (done) await lib.updateMeta({ driveFileId: chosen.id });
    });

  const uploadToDrive = () =>
    run('upload', async () => {
      const token = await getToken(SCOPE_FILE);
      const existing = await findOwnLibraryFile(token);
      if (existing) {
        const remote = await downloadLibrary(token, existing.id).catch(() => null);
        if (remote && remoteHasUnseenVersion(lib.meta, remote.exportedAt)) {
          const v = await choose(
            'O Drive tem uma versão mais nova',
            `O arquivo no Drive foi enviado em ${formatDateTime(remote.exportedAt)} e ainda não foi baixado neste aparelho. Enviar agora vai sobrescrevê-lo.`,
            [
              { label: 'Cancelar', value: 'cancel' },
              { label: 'Baixar backup do Drive e enviar', value: 'backup', kind: 'primary' },
              { label: 'Enviar mesmo assim', value: 'send', kind: 'danger' },
            ],
          );
          if (v === 'cancel' || v === null) return;
          if (v === 'backup') await exportLibraryFile(remote, { name: libraryFileName('headstock-drive-backup') });
        }
      }
      const file = localFile();
      const saved = await uploadLibrary(token, file, existing?.id);
      await lib.updateMeta({
        lastSyncAt: new Date().toISOString(),
        lastSyncKind: 'upload',
        syncedExportedAt: file.exportedAt,
        localDirty: false,
        driveFileId: saved.id,
      });
      toast(existing ? 'Repertório atualizado no Drive.' : 'Pasta “Headstock” e arquivo criados no seu Drive.');
    });

  const importFile = () =>
    run('import', async () => {
      const file = await pickLibraryFile();
      if (!file) return;
      const ok = await choose(
        'Importar repertório',
        `O arquivo tem ${file.songs.length} músicas e ${file.setlists.length} setlist(s) (de ${formatDateTime(file.exportedAt)}). Ele vai substituir o repertório deste aparelho.`,
        [
          { label: 'Cancelar', value: 'no' },
          { label: 'Importar', value: 'yes', kind: 'primary' },
        ],
      );
      if (ok !== 'yes') return;
      const { remoteNewer } = decideDownload(lib.meta, file.exportedAt);
      await applyIncoming(file, 'import', remoteNewer, lib.meta.localDirty);
    });

  const exportFile = (share: boolean) =>
    run('export', async () => {
      const file = localFile();
      await exportLibraryFile(file, { share });
      await lib.updateMeta({ lastSyncAt: new Date().toISOString(), lastSyncKind: 'export' });
    });

  async function wipe() {
    if (!window.confirm('Apagar TODOS os dados deste aparelho (músicas, setlists e preferências)?')) return;
    if (lib.meta.localDirty && !window.confirm('Há alterações não enviadas que serão perdidas. Apagar mesmo assim?')) return;
    await lib.resetAll();
    toast('Dados apagados. O repertório inicial foi restaurado.');
  }

  const p = lib.prefs;
  return (
    <div className="screen">
      <TopBar title="Ajustes" back={false} />
      <div className="stack">
        <section className="card stack">
          <h2>Exibição</h2>
          <div className="field">
            <span className="label">Tema</span>
            <div className="chips" role="group" aria-label="Tema">
              {(
                [
                  ['claro', 'Claro'],
                  ['escuro', 'Escuro'],
                  ['auto', 'Igual ao aparelho'],
                ] as const
              ).map(([v, label]) => (
                <button key={v} className={'chip' + (p.theme === v ? ' on' : '')} onClick={() => lib.setPrefs({ theme: v })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="fs">Tamanho da fonte da cifra: {p.fontSize}px</label>
            <input id="fs" type="range" min={12} max={40} value={p.fontSize} onChange={(e) => lib.setPrefs({ fontSize: Number(e.target.value) })} />
          </div>
          <div className="field">
            <label htmlFor="sfs">Tamanho da fonte no modo palco: {p.stageFontSize}px</label>
            <input
              id="sfs"
              type="range"
              min={16}
              max={64}
              value={p.stageFontSize}
              onChange={(e) => lib.setPrefs({ stageFontSize: Number(e.target.value) })}
            />
          </div>
          <div className="grid-fields">
            <div className="field">
              <label htmlFor="acc">Acidentes</label>
              <select
                id="acc"
                className="input"
                value={p.accidentals}
                onChange={(e) => lib.setPrefs({ accidentals: e.target.value as AccidentalPref })}
              >
                <option value="auto">Automático (pelo tom)</option>
                <option value="sharp">Sustenidos (♯)</option>
                <option value="flat">Bemóis (♭)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="bpb">Tempos por compasso</label>
              <select id="bpb" className="input" value={p.beatsPerBar} onChange={(e) => lib.setPrefs({ beatsPerBar: Number(e.target.value) })}>
                {[2, 3, 4, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="card stack" ref={syncRef} id="sync">
          <h2>Sincronização</h2>
          <p className="small" style={{ margin: 0 }}>
            Última sincronização: <b>{formatDateTime(lib.meta.lastSyncAt)}</b>
            {lib.meta.syncedExportedAt && <> · versão de {formatDateTime(lib.meta.syncedExportedAt)}</>}
          </p>
          {lib.meta.localDirty && <div className="notice">Há alterações neste aparelho que ainda não foram enviadas.</div>}

          {driveConfigured && <AutoSyncPanel />}

          {driveConfigured ? (
            <details className="manual-sync">
              <summary>Opções manuais</summary>
              <div className="stack" style={{ marginTop: 12 }}>
              <button className="btn" disabled={!!busy} onClick={downloadFromDrive}>
                <Icon name="download" /> {busy === 'download' ? 'Baixando…' : 'Atualizar do Google Drive'}
              </button>
              <p className="small faint" style={{ margin: 0 }}>
                Baixa o repertório mais recente que foi compartilhado com você. Depois disso tudo funciona sem internet.
              </p>
              <button className="btn" disabled={!!busy} onClick={uploadToDrive}>
                <Icon name="upload" /> {busy === 'upload' ? 'Enviando…' : 'Enviar para o Google Drive'}
              </button>
              <p className="small faint" style={{ margin: 0 }}>
                Só para quem mantém o repertório. Na primeira vez o app cria a pasta “Headstock” no seu Drive; depois é só
                compartilhar essa pasta com os músicos.
              </p>
              <button className="btn ghost sm" onClick={() => (signOut(), toast('Desconectado do Google.'))}>
                Sair da conta Google
              </button>
              </div>
            </details>
          ) : (
            <div className="notice warn">
              O Google Drive não foi configurado nesta versão do app (falta o Client ID). Use exportar/importar arquivo
              abaixo, ou veja o SETUP.md.
            </div>
          )}

          <div className="label" style={{ marginTop: 8 }}>
            Sem login (arquivo)
          </div>
          <div className="row wrap">
            <button className="btn" disabled={!!busy} onClick={() => exportFile(false)}>
              <Icon name="file" /> Exportar arquivo
            </button>
            {canShareFiles && (
              <button className="btn" disabled={!!busy} onClick={() => exportFile(true)}>
                <Icon name="upload" /> Compartilhar arquivo
              </button>
            )}
            <button className="btn" disabled={!!busy} onClick={importFile}>
              <Icon name="download" /> Importar arquivo
            </button>
          </div>
          <p className="small faint" style={{ margin: 0 }}>
            No celular, o seletor de arquivos já mostra o Google Drive: dá para salvar e abrir o .json direto de lá.
          </p>
        </section>

        <section className="card stack">
          <h2>Dados do aparelho</h2>
          <p className="small muted" style={{ margin: 0 }}>
            {lib.songs.length} músicas e {lib.setlists.length} setlist(s) guardados neste aparelho.
          </p>
          <button className="btn danger" onClick={wipe}>
            <Icon name="trash" /> Apagar dados locais
          </button>
        </section>

        <p className="center faint small">Headstock v{__APP_VERSION__}</p>
      </div>

      {ask && (
        <Modal
          title={ask.title}
          onClose={() => {
            ask.resolve(null);
            setAsk(null);
          }}
          footer={ask.choices.map((c) => (
            <button
              key={c.value}
              className={'btn' + (c.kind ? ' ' + c.kind : '')}
              onClick={() => {
                ask.resolve(c.value);
                setAsk(null);
              }}
            >
              {c.label}
            </button>
          ))}
        >
          <div>{ask.message}</div>
        </Modal>
      )}
    </div>
  );
}

/* ---------------- Sincronização automática ---------------- */

const STATUS_TEXT: Record<AutoSyncStatus, string> = {
  off: '',
  idle: 'Em dia',
  syncing: 'Sincronizando…',
  'needs-login': 'O Google pediu para reconectar. Toque em “Sincronizar agora”.',
  offline: 'Sem internet. Sincroniza sozinho quando a conexão voltar.',
  'no-file':
    'Ainda não há repertório no Drive. Quem cuida do repertório precisa ligar a sincronização como “Eu cuido do repertório” e compartilhar a pasta Headstock com você.',
  error: 'Não foi possível sincronizar.',
};

function AutoSyncPanel() {
  const lib = useLibrary();
  const toast = useToast();
  const st = useAutoSyncStatus();
  const role = lib.meta.auto;

  async function enable(r: 'editor' | 'reader') {
    try {
      // abre o login do Google ainda dentro do toque
      await getToken(r === 'editor' ? SCOPE_FILE : SCOPE_READ);
    } catch (e) {
      toast((e as Error).message, true);
      return;
    }
    await lib.updateMeta({ auto: r, remoteModifiedAt: undefined });
    toast('Sincronização automática ligada');
  }

  if (!role) {
    return (
      <div className="auto-sync off stack">
        <b>Sincronização automática</b>
        <p className="small muted" style={{ margin: 0 }}>
          Ligue uma vez e o app envia e recebe as mudanças sozinho, sempre que estiver aberto com internet.
        </p>
        <button className="btn primary" onClick={() => enable('editor')}>
          <Icon name="sync" /> Ligar: eu cuido do repertório
        </button>
        <p className="small faint" style={{ margin: 0 }}>
          Para quem cadastra músicas e cifras. Use a mesma conta Google em todos os seus aparelhos.
        </p>
        <button className="btn" onClick={() => enable('reader')}>
          <Icon name="download" /> Ligar: só recebo as atualizações
        </button>
        <p className="small faint" style={{ margin: 0 }}>
          Para os músicos: recebe o repertório da pasta Headstock compartilhada com você.
        </p>
      </div>
    );
  }

  return (
    <div className="auto-sync on stack">
      <div className="row" style={{ gap: 8 }}>
        <span className={'sync-pill' + (st.status === 'idle' ? '' : ' warn')}>
          <Icon name={st.status === 'idle' ? 'check' : 'sync'} size={14} /> Automática ligada
        </span>
        <span className="small muted">{role === 'editor' ? 'envia e recebe' : 'só recebe'}</span>
      </div>
      <p className="small" style={{ margin: 0 }}>
        {STATUS_TEXT[st.status]}
        {st.status === 'error' && st.error ? ` (${st.error})` : ''}
        {st.status === 'idle' && lib.meta.lastSyncAt ? ` · última verificação ${formatDateTime(lib.meta.lastSyncAt)}` : ''}
      </p>
      {lib.meta.localDirty && role === 'editor' && st.status !== 'syncing' && (
        <p className="small faint" style={{ margin: 0 }}>Há alterações esperando para enviar.</p>
      )}
      <div className="row wrap">
        <button className="btn primary" disabled={st.status === 'syncing'} onClick={() => syncNow(true)}>
          <Icon name="sync" /> Sincronizar agora
        </button>
        <button
          className="btn ghost"
          onClick={async () => {
            await lib.updateMeta({ auto: undefined });
            toast('Sincronização automática desligada');
          }}
        >
          Desligar
        </button>
      </div>
    </div>
  );
}
