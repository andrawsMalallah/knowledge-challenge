/**
 * Hash routing for the question-bank admin pages (#/admin/login, #/admin).
 * The GitHub token lives only in this object's memory and is dropped whenever
 * the admin pages are left; it is never persisted or logged.
 */
import type { Snapshot as AdminSnapshot } from '../services/admin';

const LOGIN_ROUTE = '#/admin/login';
const PANEL_ROUTE = '#/admin';

export class AdminRoute {
  route = $state(window.location.hash);
  token = $state('');
  snapshot = $state.raw<AdminSnapshot>();

  readonly isAdminRoute = $derived(this.route === LOGIN_ROUTE || this.route === PANEL_ROUTE);
  readonly showsPanel = $derived(this.route === PANEL_ROUTE && !!this.token && !!this.snapshot);

  constructor() {
    $effect(() => {
      const update = () => {
        let route = window.location.hash;
        // The panel needs a token and loaded bank; without them, send the host to login.
        if (route === PANEL_ROUTE && (!this.token || !this.snapshot)) {
          route = LOGIN_ROUTE;
          window.history.replaceState(null, '', route);
        }
        if (route !== PANEL_ROUTE && route !== LOGIN_ROUTE) {
          this.token = '';
          this.snapshot = undefined;
        }
        this.route = route;
      };
      update();
      window.addEventListener('hashchange', update);
      return () => window.removeEventListener('hashchange', update);
    });
  }

  navigate(route: string): void {
    window.location.hash = route;
    this.route = route;
  }

  openLogin(): void {
    this.navigate(LOGIN_ROUTE);
  }

  login(token: string, snapshot: AdminSnapshot): void {
    this.token = token;
    this.snapshot = snapshot;
    this.navigate(PANEL_ROUTE);
  }

  logout(): void {
    this.token = '';
    this.snapshot = undefined;
    this.navigate('#/');
  }
}
