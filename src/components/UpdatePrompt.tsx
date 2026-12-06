import { useRegisterSW } from 'virtual:pwa-register/react';

/** Mostra "Nova versão disponível" quando o service worker baixa uma atualização. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // verifica atualizações a cada hora enquanto o app está aberto
      if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    },
  });

  if (needRefresh) {
    return (
      <div className="banner" role="alert">
        <span>Nova versão disponível.</span>
        <button className="btn primary sm" onClick={() => updateServiceWorker(true)}>
          Atualizar
        </button>
        <button className="btn ghost sm" onClick={() => setNeedRefresh(false)}>
          Depois
        </button>
      </div>
    );
  }
  if (offlineReady) {
    return (
      <div className="banner" role="status">
        <span>App pronto para funcionar sem internet.</span>
        <button className="btn ghost sm" onClick={() => setOfflineReady(false)}>
          OK
        </button>
      </div>
    );
  }
  return null;
}
