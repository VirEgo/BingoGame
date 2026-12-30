import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PeekResponse,
  PublicPlayer,
  PublicRoom,
  RoomPhase,
} from '@shared/types';
import { socket } from '../lib/socket';
import {
  clearRoomSession,
  loadRoomSession,
  normalizeCode,
  saveName,
  saveRoomSession,
} from '../lib/storage';

export type EntryStatus = 'loading' | 'gate' | 'joined' | 'not-found' | 'error';

export interface GateInfo {
  code: string;
  hostName: string;
  playersCount: number;
  phase: RoomPhase;
  canJoin: boolean;
}

export interface RoomSession {
  status: EntryStatus;
  gate: GateInfo | null;
  room: PublicRoom | null;
  playerId: string | null;
  me: PublicPlayer | null;
  opponent: PublicPlayer | null;
  connected: boolean;
  joining: boolean;
  drawing: boolean;
  joinError: string | null;
  actionError: string | null;
  join: (name: string) => void;
  ready: (value: boolean) => void;
  draw: () => void;
  mark: (itemId: string) => void;
  rematch: () => void;
  leave: () => void;
  retry: () => void;
  clearActionError: () => void;
}

function toGate(code: string, response: PeekResponse): GateInfo | null {
  if (!response.ok || !response.exists) return null;
  return {
    code,
    hostName: response.hostName ?? 'Гость',
    playersCount: response.playersCount ?? 0,
    phase: response.phase ?? 'lobby',
    canJoin: Boolean(response.canJoin),
  };
}

export function useRoomSession(codeParam: string | undefined): RoomSession {
  const code = normalizeCode(codeParam ?? '');

  const [status, setStatus] = useState<EntryStatus>('loading');
  const [gate, setGate] = useState<GateInfo | null>(null);
  const [room, setRoomState] = useState<PublicRoom | null>(null);
  const [playerId, setPlayerIdState] = useState<string | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const [joining, setJoining] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const joinedRef = useRef(false);
  const tokenRef = useRef<string | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (!code) {
      setStatus('not-found');
      return;
    }

    let cancelled = false;
    let settled = false;
    joinedRef.current = false;
    tokenRef.current = null;
    playerIdRef.current = null;
    setStatus('loading');
    setGate(null);
    setRoomState(null);
    setPlayerIdState(null);
    setJoining(false);
    setJoinError(null);
    setActionError(null);
    setDrawing(false);
    drawingRef.current = false;

    const slowTimer = window.setTimeout(() => {
      if (!cancelled && !settled) setStatus('error');
    }, 8000);

    const peek = () => {
      socket.emit('room:peek', { code }, (response) => {
        if (cancelled) return;
        settled = true;
        window.clearTimeout(slowTimer);
        if (!response.ok) {
          setStatus('error');
          return;
        }
        if (!response.exists) {
          setStatus('not-found');
          return;
        }
        setGate(toGate(code, response));
        setStatus('gate');
      });
    };

    const resume = (token: string) => {
      socket.emit('room:resume', { code, token }, (response) => {
        if (cancelled) return;
        settled = true;
        window.clearTimeout(slowTimer);
        if (response.ok) {
          joinedRef.current = true;
          tokenRef.current = token;
          playerIdRef.current = response.playerId;
          setRoomState(response.room);
          setPlayerIdState(response.playerId);
          setStatus('joined');
          return;
        }
        if (response.code === 'ROOM_NOT_FOUND') {
          clearRoomSession(code);
          setStatus('not-found');
          return;
        }
        clearRoomSession(code);
        tokenRef.current = null;
        peek();
      });
    };

    const handleUpdate = (next: PublicRoom) => {
      if (!joinedRef.current || next.code !== code) return;
      setRoomState(next);
    };

    const handleConnect = () => {
      setConnected(true);
      const token = tokenRef.current;
      if (!joinedRef.current || !token) return;
      socket.emit('room:resume', { code, token }, (response) => {
        if (cancelled) return;
        if (response.ok) {
          setRoomState(response.room);
          return;
        }
        if (response.code === 'ROOM_NOT_FOUND') {
          joinedRef.current = false;
          clearRoomSession(code);
          setRoomState(null);
          setStatus('not-found');
          return;
        }
        joinedRef.current = false;
        clearRoomSession(code);
        tokenRef.current = null;
        setRoomState(null);
        peek();
      });
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    socket.on('room:update', handleUpdate);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    setConnected(socket.connected);

    const session = loadRoomSession(code);
    if (session) {
      tokenRef.current = session.token;
      resume(session.token);
    } else {
      peek();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(slowTimer);
      socket.off('room:update', handleUpdate);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, [code, attempt]);

  useEffect(() => {
    if (status !== 'gate' || !code) return;
    const poll = window.setInterval(() => {
      socket.emit('room:peek', { code }, (response) => {
        const next = toGate(code, response);
        if (next) setGate(next);
      });
    }, 5000);
    return () => window.clearInterval(poll);
  }, [status, code]);

  useEffect(() => {
    return () => {
      if (!joinedRef.current) return;
      joinedRef.current = false;
      socket.emit('room:leave', { code, token: tokenRef.current ?? undefined }, () => {});
    };
  }, [code]);

  const join = useCallback(
    (rawName: string) => {
      if (!code || joining) return;
      const name = rawName.trim().slice(0, 18);
      setJoining(true);
      setJoinError(null);
      socket.emit('room:join', { code, name }, (response) => {
        setJoining(false);
        if (response.ok) {
          tokenRef.current = response.token;
          playerIdRef.current = response.playerId;
          joinedRef.current = true;
          saveRoomSession(code, { token: response.token, playerId: response.playerId });
          saveName(name || 'Гость');
          setRoomState(response.room);
          setPlayerIdState(response.playerId);
          setGate(null);
          setStatus('joined');
          return;
        }
        setJoinError(response.error);
        if (response.code === 'ROOM_NOT_FOUND') {
          setStatus('not-found');
          return;
        }
        if (response.code === 'ROOM_FULL' || response.code === 'ROOM_UNAVAILABLE') {
          setGate((previous) =>
            previous
              ? {
                  ...previous,
                  canJoin: false,
                  playersCount: response.code === 'ROOM_FULL' ? 2 : previous.playersCount,
                  phase: response.code === 'ROOM_UNAVAILABLE' ? 'playing' : previous.phase,
                }
              : previous,
          );
        }
      });
    },
    [code, joining],
  );

  const ready = useCallback((value: boolean) => {
    setActionError(null);
    socket.emit('room:ready', { ready: value }, (response) => {
      if (!response.ok) setActionError(response.error);
    });
  }, []);

  const draw = useCallback(() => {
    if (drawingRef.current) return;
    drawingRef.current = true;
    setDrawing(true);
    setActionError(null);

    let finished = false;
    const guard = window.setTimeout(() => {
      if (finished) return;
      drawingRef.current = false;
      setDrawing(false);
      setActionError('Связь немного задумалась. Попробуйте открыть карточку ещё раз.');
    }, 3500);

    socket.emit('game:draw', {}, (response) => {
      finished = true;
      window.clearTimeout(guard);
      drawingRef.current = false;
      setDrawing(false);
      if (response.ok) {
        setActionError(null);
      } else {
        setActionError(response.error);
      }
    });
  }, []);

  const mark = useCallback((itemId: string) => {
    if (typeof itemId !== 'string' || itemId.length === 0) return;
    socket.emit('game:mark', { itemId }, (response) => {
      if (response.ok) return;
      if (response.code === 'SEARCH_ENDED' || response.code === 'WRONG_CARD') return;
      setActionError(response.error);
    });
  }, []);

  const rematch = useCallback(() => {
    setActionError(null);
    socket.emit('game:rematch', {}, (response) => {
      if (!response.ok) setActionError(response.error);
    });
  }, []);

  const leave = useCallback(() => {
    if (joinedRef.current) {
      joinedRef.current = false;
      socket.emit('room:leave', { code, token: tokenRef.current ?? undefined }, () => {});
    }
    clearRoomSession(code);
    tokenRef.current = null;
    playerIdRef.current = null;
  }, [code]);

  const retry = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const me = room && playerId ? room.players.find((player) => player.id === playerId) ?? null : null;
  const opponent = room && playerId ? room.players.find((player) => player.id !== playerId) ?? null : null;

  return {
    status,
    gate,
    room,
    playerId,
    me,
    opponent,
    connected,
    joining,
    drawing,
    joinError,
    actionError,
    join,
    ready,
    draw,
    mark,
    rematch,
    leave,
    retry,
    clearActionError,
  };
}
