/**
 * Sincronização com o Google Drive (somente front-end).
 * - Login: Google Identity Services (token client).
 * - Enviar (administrador): escopo drive.file — o app cria/atualiza a pasta "Headstock" e o arquivo.
 * - Atualizar (todos): escopo drive.readonly — encontra o arquivo pelo nome, inclusive compartilhado.
 */
import { parseLibraryFile } from './library';
import type { LibraryFile } from '../types';

export const DRIVE_FILE_NAME = 'headstock-repertorio.json';
export const DRIVE_FOLDER_NAME = 'Headstock';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
export const driveConfigured = !!CLIENT_ID;

export const SCOPE_FILE = 'https://www.googleapis.com/auth/drive.file';
export const SCOPE_READ = 'https://www.googleapis.com/auth/drive.readonly';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

/* ---------------- Google Identity Services ---------------- */

let gisPromise: Promise<void> | null = null;

export function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        gisPromise = null;
        reject(new Error('Não foi possível carregar o login do Google. Verifique a internet.'));
      };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

const tokens = new Map<string, { token: string; expires: number }>();
const TOKEN_KEY = (scope: string) => 'headstock-gtoken:' + scope;

/** Token ainda válido para o escopo, sem abrir janela (guardado entre aberturas do app). */
export function getCachedToken(scope: string): string | null {
  let t = tokens.get(scope);
  if (!t) {
    try {
      const raw = localStorage.getItem(TOKEN_KEY(scope));
      if (raw) t = JSON.parse(raw);
      if (t) tokens.set(scope, t);
    } catch {
      /* ignora */
    }
  }
  return t && t.expires > Date.now() + 60_000 ? t.token : null;
}

function clearTokens() {
  for (const scope of tokens.keys()) localStorage.removeItem(TOKEN_KEY(scope));
  for (const s of [SCOPE_FILE, SCOPE_READ]) localStorage.removeItem(TOKEN_KEY(s));
  tokens.clear();
}

/** Obtém um token de acesso para o escopo (abre a janela de login/consentimento se preciso). */
export async function getToken(scope: string): Promise<string> {
  if (!CLIENT_ID) throw new Error('Google Drive não configurado neste app (falta o Client ID).');
  const cached = getCachedToken(scope);
  if (cached) return cached;
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Login cancelado.'));
          return;
        }
        const t = { token: resp.access_token, expires: Date.now() + Number(resp.expires_in ?? 3600) * 1000 };
        tokens.set(scope, t);
        try {
          localStorage.setItem(TOKEN_KEY(scope), JSON.stringify(t));
        } catch {
          /* modo privado */
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.type === 'popup_closed' ? 'Login cancelado.' : 'Falha no login do Google (' + err.type + ').'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function signOut() {
  for (const { token } of tokens.values()) window.google?.accounts.oauth2.revoke(token, () => {});
  clearTokens();
}

/* ---------------- Chamadas REST ---------------- */

async function api<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  if (res.status === 401) {
    clearTokens();
    throw new Error('Sessão do Google expirou. Tente de novo.');
  }
  if (!res.ok) {
    let msg = `Erro ${res.status} do Google Drive`;
    try {
      const j = await res.json();
      if (j?.error?.message) msg += ': ' + j.error.message;
    } catch {
      /* ignora */
    }
    throw new Error(msg);
  }
  const ct = res.headers.get('content-type') ?? '';
  return (ct.includes('json') ? res.json() : res.text()) as Promise<T>;
}

export interface DriveFileInfo {
  id: string;
  name: string;
  modifiedTime: string;
  owners?: { displayName?: string; emailAddress?: string }[];
}

const q = (s: string) => encodeURIComponent(s);

async function listFiles(token: string, query: string): Promise<DriveFileInfo[]> {
  const url =
    `${API}/files?q=${q(query)}` +
    `&fields=${q('files(id,name,modifiedTime,owners(displayName,emailAddress))')}` +
    `&orderBy=${q('modifiedTime desc')}&pageSize=20&supportsAllDrives=true&includeItemsFromAllDrives=true`;
  const r = await api<{ files: DriveFileInfo[] }>(url, token);
  return r.files ?? [];
}

/** Procura o arquivo do repertório (meus arquivos e compartilhados comigo). */
export async function findLibraryFiles(token: string): Promise<DriveFileInfo[]> {
  return listFiles(token, `name = '${DRIVE_FILE_NAME}' and trashed = false`);
}

export async function downloadLibrary(token: string, fileId: string): Promise<LibraryFile> {
  const raw = await api<unknown>(`${API}/files/${fileId}?alt=media&supportsAllDrives=true`, token);
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return parseLibraryFile(data);
}

/** Localiza (ou cria) a pasta "Headstock" criada pelo app. */
async function ensureFolder(token: string): Promise<string> {
  const found = await listFiles(
    token,
    `name = '${DRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
  );
  if (found[0]) return found[0].id;
  const created = await api<{ id: string }>(`${API}/files?fields=id`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }),
  });
  return created.id;
}

/** Arquivo do repertório criado por este app (visível com o escopo drive.file). */
export async function findOwnLibraryFile(token: string): Promise<DriveFileInfo | undefined> {
  const files = await findLibraryFiles(token);
  return files[0];
}

/** Envia o repertório: atualiza o arquivo existente ou cria pasta + arquivo. */
export async function uploadLibrary(token: string, file: LibraryFile, existingId?: string): Promise<DriveFileInfo> {
  const body = JSON.stringify(file, null, 1);
  if (existingId) {
    return api<DriveFileInfo>(
      `${UPLOAD}/files/${existingId}?uploadType=media&fields=id,name,modifiedTime&supportsAllDrives=true`,
      token,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body },
    );
  }
  const folderId = await ensureFolder(token);
  const boundary = 'headstock' + Math.random().toString(36).slice(2);
  const meta = { name: DRIVE_FILE_NAME, parents: [folderId], mimeType: 'application/json' };
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  return api<DriveFileInfo>(`${UPLOAD}/files?uploadType=multipart&fields=id,name,modifiedTime`, token, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
}
