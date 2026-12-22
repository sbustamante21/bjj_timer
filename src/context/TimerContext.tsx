import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

export type Preset = {
  id: string;
  label: string;
  rounds: number;
  prepSeconds: number;
  workSeconds: number;
  restSeconds: number;
  isCustom?: boolean;
};

export const DEFAULT_PRESETS: Preset[] = [
  { id: 'ibjjf', label: 'IBJJF', rounds: 5, prepSeconds: 5, workSeconds: 300, restSeconds: 60 },
  { id: 'positional', label: 'Positional', rounds: 6, prepSeconds: 5, workSeconds: 180, restSeconds: 30 },
  { id: 'openmat', label: 'Open Mat', rounds: 6, prepSeconds: 5, workSeconds: 360, restSeconds: 60 },
];

type SavedData = {
  totalRounds: number;
  prepSeconds: number;
  workSeconds: number;
  restSeconds: number;
  isMuted: boolean;
  customPresets: Preset[];
};

const STORAGE_KEY = '@bjj_timer_data_v2';

type TimerContextValue = {
  totalRounds: number;
  prepSeconds: number;
  workSeconds: number;
  restSeconds: number;
  isMuted: boolean;
  presets: Preset[];
  settingsLoaded: boolean;
  setTotalRounds: (val: number) => void;
  setPrepSeconds: (val: number) => void;
  setWorkSeconds: (val: number) => void;
  setRestSeconds: (val: number) => void;
  toggleMute: () => void;
  applyPreset: (preset: Preset) => void;
  addCustomPreset: (preset: Omit<Preset, 'id' | 'isCustom'>) => void;
  deleteCustomPreset: (id: string) => void;
};

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [totalRounds, setTotalRounds] = useState(5);
  const [prepSeconds, setPrepSeconds] = useState(5);
  const [workSeconds, setWorkSeconds] = useState(300);
  const [restSeconds, setRestSeconds] = useState(60);
  const [isMuted, setIsMuted] = useState(false);
  const [customPresets, setCustomPresets] = useState<Preset[]>([]);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  // Load saved settings & custom presets once on startup
  useEffect(() => {
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: Partial<SavedData> = JSON.parse(raw);
          if (typeof parsed.totalRounds === 'number') setTotalRounds(parsed.totalRounds);
          if (typeof parsed.prepSeconds === 'number') setPrepSeconds(parsed.prepSeconds);
          if (typeof parsed.workSeconds === 'number') setWorkSeconds(parsed.workSeconds);
          if (typeof parsed.restSeconds === 'number') setRestSeconds(parsed.restSeconds);
          if (typeof parsed.isMuted === 'boolean') setIsMuted(parsed.isMuted);
          if (Array.isArray(parsed.customPresets)) setCustomPresets(parsed.customPresets);
        }
      } catch (err) {
        console.warn('Failed to load timer data:', err);
      } finally {
        setSettingsLoaded(true);
      }
    };
    load();
  }, []);

  // Persist changes automatically
  useEffect(() => {
    if (!settingsLoaded) return;
    const save = async () => {
      try {
        const payload: SavedData = {
          totalRounds,
          prepSeconds,
          workSeconds,
          restSeconds,
          isMuted,
          customPresets,
        };
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (err) {
        console.warn('Failed to save timer data:', err);
      }
    };
    save();
  }, [settingsLoaded, totalRounds, prepSeconds, workSeconds, restSeconds, isMuted, customPresets]);

  const toggleMute = () => setIsMuted((prev) => !prev);

  const applyPreset = (preset: Preset) => {
    setTotalRounds(preset.rounds);
    setPrepSeconds(preset.prepSeconds);
    setWorkSeconds(preset.workSeconds);
    setRestSeconds(preset.restSeconds);
  };

  const addCustomPreset = (preset: Omit<Preset, 'id' | 'isCustom'>) => {
    const newPreset: Preset = {
      ...preset,
      id: `custom_${Date.now()}`,
      isCustom: true,
    };
    setCustomPresets((prev) => [...prev, newPreset]);
    applyPreset(newPreset);
  };

  const deleteCustomPreset = (id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <TimerContext.Provider
      value={{
        totalRounds,
        prepSeconds,
        workSeconds,
        restSeconds,
        isMuted,
        presets: [...DEFAULT_PRESETS, ...customPresets],
        settingsLoaded,
        setTotalRounds,
        setPrepSeconds,
        setWorkSeconds,
        setRestSeconds,
        toggleMute,
        applyPreset,
        addCustomPreset,
        deleteCustomPreset,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimerSettings() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimerSettings must be used inside TimerProvider');
  return ctx;
}