const KEY = 'pickuply.admin.lastRestaurant';

/** Per-browser convenience only; never trusted for access (the API checks every request). */
export const lastRestaurant = {
  get: (): string | null => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set: (id: string) => {
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* ignore */
    }
  },
};
