// Modelo de dados do Headstock

export type SongStatus = 'pronta' | 'ensaiando' | 'a_definir';

export interface Song {
  id: string;
  title: string;
  artist?: string;
  originalKey?: string; // tom original, ex: "G"
  bandKey?: string; // tom que a banda toca, ex: "A"
  bpm?: number;
  capo?: number;
  singer?: string; // quem canta
  tuning?: string; // ex: "Padrão", "Meio tom abaixo"
  durationSec?: number; // duração estimada
  status: SongStatus;
  notes?: string; // observações livres
  chordpro: string; // letra + cifra no formato ChordPro
  scrollSpeed?: number; // velocidade da rolagem automática salva por música
  updatedAt: string; // ISO
}

export interface SetItem {
  id: string;
  songIds: string[]; // 1 música = "inteira"; 2+ = medley (exibido em página única)
  format: string; // "Abertura", "Inteira", "Medley", "Final", "Bis", "A definir"...
  transitionNote?: string; // nota de transição exibida antes/depois do item
}

export interface SetBlock {
  id: string;
  name: string; // ex: "SET 1 — ABERTURA / HAPPY HOUR"
  items: SetItem[];
}

export interface Setlist {
  id: string;
  name: string; // ex: "Show padrão", "Casamento", "Bar"
  sets: SetBlock[];
  extras: SetItem[]; // "Músicas adicionais — posição a definir"
  updatedAt: string;
}

export interface LibraryFile {
  // o arquivo que vai para o Google Drive
  app: 'headstock';
  version: number; // versão do schema
  exportedAt: string;
  songs: Song[];
  setlists: Setlist[];
  deleted?: Record<string, string>; // ids excluídos -> quando (para a sincronização)
}

export const SCHEMA_VERSION = 1;

/* ---------- Dados locais do aparelho (não vão para o Drive) ---------- */

export type AccidentalPref = 'auto' | 'sharp' | 'flat';

export interface Prefs {
  activeSetlistId?: string;
  fontSize: number; // tamanho da fonte da cifra (px)
  stageFontSize: number; // tamanho da fonte no modo palco (px)
  accidentals: AccidentalPref;
  beatsPerBar: number; // metrônomo visual
  showChordsInStage: boolean;
  theme: ThemePref; // claro, escuro ou seguir o aparelho
  simplifyChords: boolean; // mostrar só a tríade (C7M(9) -> C)
  showChordDiagrams: boolean; // desenhos dos acordes no topo da música
}

export type ThemePref = 'claro' | 'escuro' | 'auto';

export const DEFAULT_PREFS: Prefs = {
  fontSize: 18,
  stageFontSize: 26,
  accidentals: 'auto',
  beatsPerBar: 4,
  showChordsInStage: true,
  theme: 'claro',
  simplifyChords: false,
  showChordDiagrams: true,
};

/** Ajustes por música que ficam só neste aparelho. */
export interface SongPrefs {
  songId: string;
  transpose: number; // semitons extras além do tom da banda
}

export interface SyncMeta {
  lastSyncAt?: string; // última sincronização (envio ou download)
  lastSyncKind?: 'upload' | 'download' | 'import' | 'export';
  syncedExportedAt?: string; // exportedAt da versão que está no aparelho
  localDirty: boolean; // há edições locais não enviadas?
  localModifiedAt?: string;
  driveFileId?: string;
  /** Sincronização automática: 'editor' envia e recebe; 'reader' só recebe. */
  auto?: 'editor' | 'reader';
  remoteModifiedAt?: string; // modifiedTime do arquivo no Drive na última sincronização
  deleted?: Record<string, string>; // exclusões ainda não propagadas (id -> quando)
}

export const STATUS_LABEL: Record<SongStatus, string> = {
  pronta: 'Pronta',
  ensaiando: 'Ensaiando',
  a_definir: 'A definir',
};
