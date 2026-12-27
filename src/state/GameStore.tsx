import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerState } from '../types/game';
import { TypedEventBus } from '../core/eventBus';
import {
  gameSaveManager,
  loadPlayerState,
  refreshClock,
  savePlayerState,
} from './gameState';

export interface AppEventMap {
  'save:migrated': { fromVersion?: number; toVersion?: number };
  'save:tampered': { fromVersion?: number; reason?: string };
  'battle:finished': {
    context: 'city' | 'siege_defend' | 'campaign' | 'duel';
    victory: boolean;
    titleText: string;
    starsEarned: 0 | 1 | 2 | 3;
  };
  'hero:upgraded': {
    heroId: string;
    action: 'level' | 'skill' | 'star' | 'awaken' | 'equip' | 'unequip' | 'enhance' | 'promote' | 'troop' | 'talisman';
  };
  'campaign:swept': { stageName: string; times: 1 | 5 };
  'formation:updated': { mode: 'attack' | 'defense'; count: number };
}

export const appEventBus = new TypedEventBus<AppEventMap>();

export interface GameStoreValue {
  state: PlayerState;
  dispatchUpdate: (updater: (prev: PlayerState) => PlayerState) => void;
  globalToast: string | null;
  showToast: (msg: string) => void;
  clearToast: () => void;
  eventBus: TypedEventBus<AppEventMap>;
}

const GameStoreContext = createContext<GameStoreValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PlayerState>(() => {
    gameSaveManager.setLifecycleListener((event, detail) => {
      if (event === 'migrated') {
        appEventBus.emit('save:migrated', {
          fromVersion: detail?.fromVersion,
          toVersion: detail?.toVersion,
        });
      } else if (event === 'tampered') {
        appEventBus.emit('save:tampered', {
          fromVersion: detail?.fromVersion,
          reason: detail?.reason,
        });
      }
    });
    return refreshClock(loadPlayerState());
  });

  const [globalToast, setGlobalToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    savePlayerState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const dispatchUpdate = useCallback((updater: (prev: PlayerState) => PlayerState) => {
    setState((prev) => updater(refreshClock(prev)));
  }, []);

  const clearToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setGlobalToast(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setGlobalToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setGlobalToast((current) => (current === msg ? null : current));
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  const value = useMemo<GameStoreValue>(
    () => ({
      state,
      dispatchUpdate,
      globalToast,
      showToast,
      clearToast,
      eventBus: appEventBus,
    }),
    [state, dispatchUpdate, globalToast, showToast, clearToast]
  );

  return <GameStoreContext.Provider value={value}>{children}</GameStoreContext.Provider>;
};

export function useGameStore(): GameStoreValue {
  const ctx = useContext(GameStoreContext);
  if (!ctx) {
    throw new Error('useGameStore must be used within a GameProvider');
  }
  return ctx;
}
