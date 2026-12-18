// Installing the app and updating it (PWA). Browser-only.

type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

export interface PwaState {
  /** The browser offered to install (Chrome, Edge, Android). */
  canInstall: boolean;
  /** Already running as an installed app. */
  installed: boolean;
  /** A newer version is ready. */
  updateReady: boolean;
  /** iPhone/iPad: installing is done from the Share menu. */
  ios: boolean;
}

export class Pwa {
  state: PwaState = {
    canInstall: false,
    installed: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
    updateReady: false,
    ios: /iphone|ipad|ipod/i.test(navigator.userAgent),
  };
  private prompt: InstallPrompt | null = null;
  private waiting: ServiceWorker | null = null;

  constructor(private changed: () => void) {
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.prompt = e as InstallPrompt;
      this.state.canInstall = true;
      this.changed();
    });
    addEventListener('appinstalled', () => {
      this.state = { ...this.state, installed: true, canInstall: false };
      this.changed();
    });
  }

  /** Registers the service worker (production builds only). */
  register(): void {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    void navigator.serviceWorker.register('./sw.js').then((reg) => {
      const watch = (w: ServiceWorker | null) => {
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            this.waiting = w;
            this.state.updateReady = true;
            this.changed();
          }
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) {
        this.waiting = reg.waiting;
        this.state.updateReady = true;
        this.changed();
      }
      reg.addEventListener('updatefound', () => watch(reg.installing));
    });
  }

  async install(): Promise<void> {
    if (!this.prompt) return;
    await this.prompt.prompt();
    await this.prompt.userChoice;
    this.prompt = null;
    this.state.canInstall = false;
    this.changed();
  }

  /** Switches to the new version (the life is saved first by the caller). */
  update(): void {
    if (!this.waiting) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    this.waiting.postMessage('update');
  }
}
