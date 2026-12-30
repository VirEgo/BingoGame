const NAME_KEY = 'tb:name';
const SOUND_KEY = 'tb:sound';
const ROOM_KEY_PREFIX = 'tb:room:';

export const ROOM_CODE_LENGTH = 5;

export interface StoredRoomSession {
  token: string;
  playerId: string;
}

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Приватный режим или переполненное хранилище — просто продолжаем без сохранения.
  }
}

function safeRemove(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ничего не делаем.
  }
}

export function normalizeCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function loadName(): string {
  return safeGet(localStorage, NAME_KEY) ?? '';
}

export function saveName(name: string): void {
  safeSet(localStorage, NAME_KEY, name);
}

export function loadSoundEnabled(): boolean {
  return safeGet(localStorage, SOUND_KEY) !== 'off';
}

export function saveSoundEnabled(enabled: boolean): void {
  safeSet(localStorage, SOUND_KEY, enabled ? 'on' : 'off');
}

export function loadRoomSession(code: string): StoredRoomSession | null {
  const raw = safeGet(sessionStorage, `${ROOM_KEY_PREFIX}${code}`);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as StoredRoomSession).token === 'string' &&
      typeof (parsed as StoredRoomSession).playerId === 'string'
    ) {
      return parsed as StoredRoomSession;
    }
  } catch {
    // Повреждённые данные просто игнорируем.
  }
  safeRemove(sessionStorage, `${ROOM_KEY_PREFIX}${code}`);
  return null;
}

export function saveRoomSession(code: string, session: StoredRoomSession): void {
  safeSet(sessionStorage, `${ROOM_KEY_PREFIX}${code}`, JSON.stringify(session));
}

export function clearRoomSession(code: string): void {
  safeRemove(sessionStorage, `${ROOM_KEY_PREFIX}${code}`);
}
