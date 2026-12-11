/** The three entry points of the site. */
export type Route =
  | { app: 'host' }
  | { app: 'controller'; room: string | null }
  | { app: 'legacy2025' };

/** Room codes are 4 letters. Trim, upper-case, and drop anything else. */
export function cleanRoomCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  return code.length === 4 ? code : null;
}

export function parseRoute(pathname: string, search: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  const parts = path.split('/').filter(Boolean);
  const head = (parts[0] ?? '').toLowerCase();

  if (head === '2025') return { app: 'legacy2025' };
  if (head === 'join') {
    const fromPath = cleanRoomCode(parts[1]);
    const fromQuery = cleanRoomCode(new URLSearchParams(search).get('room'));
    return { app: 'controller', room: fromPath ?? fromQuery };
  }
  return { app: 'host' };
}
