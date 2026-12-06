// Tipos mínimos do Google Identity Services usados pelo app.
interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken(overrides?: { prompt?: string }): void;
}

interface Window {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient(config: {
          client_id: string;
          scope: string;
          callback: (resp: GoogleTokenResponse) => void;
          error_callback?: (err: { type: string }) => void;
        }): GoogleTokenClient;
        revoke(token: string, done: () => void): void;
      };
    };
  };
}

declare const __APP_VERSION__: string;
