import { useAudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Phase = 'IDLE' | 'PREP' | 'WORK' | 'REST' | 'FINISHED';

type Preset = {
  id: string;
  label: string;
  rounds: number;
  prepSeconds: number;
  workSeconds: number;
  restSeconds: number;
};

const PRESETS: Preset[] = [
  { id: 'ibjjf', label: 'IBJJF', rounds: 5, prepSeconds: 5, workSeconds: 300, restSeconds: 60 },
  { id: 'positional', label: 'Positional', rounds: 6, prepSeconds: 5, workSeconds: 180, restSeconds: 30 },
  { id: 'openmat', label: 'Open Mat', rounds: 6, prepSeconds: 5, workSeconds: 360, restSeconds: 60 },
];

const PHASE_COLORS: Record<Phase, string> = {
  IDLE: '#111827',     // dark slate
  PREP: '#d97706',     // amber (get ready)
  WORK: '#15803d',     // green
  REST: '#b91c1c',     // red
  FINISHED: '#1d4ed8', // blue
};

const ITEM_HEIGHT = 38;
const VISIBLE_ITEMS = 3;

const ROUND_OPTIONS = Array.from({ length: 20 }, (_, i) => i + 1); // 1 to 20
const MINUTE_OPTIONS = Array.from({ length: 31 }, (_, i) => i);    // 0 to 30
const SECOND_OPTIONS = Array.from({ length: 60 }, (_, i) => i);    // 0 to 59

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function TimerScreen() {
  useKeepAwake();

  // Settings
  const [totalRounds, setTotalRounds] = useState(5);
  const [prepSeconds, setPrepSeconds] = useState(5);   // 0:05 default
  const [workSeconds, setWorkSeconds] = useState(300); // 5:00 default
  const [restSeconds, setRestSeconds] = useState(60);  // 1:00 default
  const [isMuted, setIsMuted] = useState(false);

  // Live timer state
  const [phase, setPhase] = useState<Phase>('IDLE');
  const [currentRound, setCurrentRound] = useState(1);
  const [timeLeft, setTimeLeft] = useState(300);
  const [isRunning, setIsRunning] = useState(false);

  // Audio players (.wav)
  const bellPlayer = useAudioPlayer(require('../../assets/sounds/bell.wav'));
  const warningPlayer = useAudioPlayer(require('../../assets/sounds/warning.wav'));

  // Refs
  const endTimeRef = useRef<number | null>(null);
  const warningPlayedRef = useRef(false);
  const warningTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearWarningTimeouts = () => {
    warningTimeoutsRef.current.forEach(clearTimeout);
    warningTimeoutsRef.current = [];
  };

  const playSound = (player: ReturnType<typeof useAudioPlayer>) => {
    if (isMuted) return;
    player.seekTo(0);
    player.play();
  };

  const playWarningTriple = () => {
    if (isMuted) return;
    clearWarningTimeouts();

    const beeps = 3;
    const gapMs = 250; // adjust if your warning.wav is longer/shorter

    for (let i = 0; i < beeps; i++) {
      const id = setTimeout(() => {
        warningPlayer.seekTo(0);
        warningPlayer.play();
      }, i * gapMs);
      warningTimeoutsRef.current.push(id);
    }
  };

  useEffect(() => {
    return () => clearWarningTimeouts();
  }, []);

  const workMin = Math.floor(workSeconds / 60);
  const workSec = workSeconds % 60;
  const restMin = Math.floor(restSeconds / 60);
  const restSec = restSeconds % 60;

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      if (endTimeRef.current === null) return;

      const remainingMs = endTimeRef.current - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      setTimeLeft(remainingSec);

      if (
        phase === 'WORK' &&
        remainingSec === 10 &&
        workSeconds > 10 &&
        !warningPlayedRef.current
      ) {
        warningPlayedRef.current = true;
        playWarningTriple();
      }

      if (remainingMs <= 0) {
        if (phase === 'PREP') {
          warningPlayedRef.current = false;
          playSound(bellPlayer);
          setPhase('WORK');
          setTimeLeft(workSeconds);
          endTimeRef.current = Date.now() + workSeconds * 1000;
        } else if (phase === 'WORK') {
          if (currentRound < totalRounds) {
            playSound(bellPlayer);
            setPhase('REST');
            setTimeLeft(restSeconds);
            endTimeRef.current = Date.now() + restSeconds * 1000;
          } else {
            playSound(bellPlayer);
            setPhase('FINISHED');
            setIsRunning(false);
            endTimeRef.current = null;
          }
        } else if (phase === 'REST') {
          warningPlayedRef.current = false;
          playSound(bellPlayer);
          setCurrentRound((r) => r + 1);
          setPhase('WORK');
          setTimeLeft(workSeconds);
          endTimeRef.current = Date.now() + workSeconds * 1000;
        }
      }
    }, 200);

    return () => clearInterval(interval);
  }, [isRunning, phase, currentRound, totalRounds, workSeconds, restSeconds, isMuted]);

  const applyPreset = (preset: Preset) => {
    setTotalRounds(preset.rounds);
    setPrepSeconds(preset.prepSeconds);
    setWorkSeconds(preset.workSeconds);
    setRestSeconds(preset.restSeconds);
    setTimeLeft(preset.workSeconds);
  };

  const handleStart = () => {
    if (phase === 'IDLE' || phase === 'FINISHED') {
      warningPlayedRef.current = false;
      clearWarningTimeouts();
      setCurrentRound(1);

      if (prepSeconds > 0) {
        setPhase('PREP');
        setTimeLeft(prepSeconds);
        endTimeRef.current = Date.now() + prepSeconds * 1000;
      } else {
        playSound(bellPlayer);
        setPhase('WORK');
        setTimeLeft(workSeconds);
        endTimeRef.current = Date.now() + workSeconds * 1000;
      }
    } else {
      endTimeRef.current = Date.now() + timeLeft * 1000;
    }
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
    endTimeRef.current = null;
    clearWarningTimeouts();
  };

  const handleReset = () => {
    setIsRunning(false);
    setPhase('IDLE');
    setCurrentRound(1);
    setTimeLeft(workSeconds);
    endTimeRef.current = null;
    warningPlayedRef.current = false;
    clearWarningTimeouts();
  };

  const updateWork = (mins: number, secs: number) => {
    const next = Math.max(5, mins * 60 + secs);
    setWorkSeconds(next);
    if (phase === 'IDLE') setTimeLeft(next);
  };

  const updateRest = (mins: number, secs: number) => {
    const next = Math.max(5, mins * 60 + secs);
    setRestSeconds(next);
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: PHASE_COLORS[phase] }]}
    >
      {/* Top header bar (no more absolute overlap!) */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.muteButton}
          onPress={() => {
            setIsMuted((prev) => {
              if (!prev) clearWarningTimeouts();
              return !prev;
            });
          }}
        >
          <Text style={styles.muteButtonText}>
            {isMuted ? 'SOUND OFF' : 'SOUND ON'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={styles.phaseLabel}>
          {phase === 'IDLE'
            ? 'READY'
            : phase === 'PREP'
            ? 'GET READY'
            : phase === 'FINISHED'
            ? 'SESSION COMPLETE'
            : `${phase} — ROUND ${currentRound} / ${totalRounds}`}
        </Text>

        <Text style={styles.timerText}>{formatTime(timeLeft)}</Text>

        {phase === 'IDLE' && (
          <>
            {/* One-Tap Presets */}
            <View style={styles.presetRow}>
              {PRESETS.map((preset) => {
                const isActive =
                  totalRounds === preset.rounds &&
                  prepSeconds === preset.prepSeconds &&
                  workSeconds === preset.workSeconds &&
                  restSeconds === preset.restSeconds;

                return (
                  <TouchableOpacity
                    key={preset.id}
                    style={[styles.presetChip, isActive && styles.presetChipActive]}
                    onPress={() => applyPreset(preset)}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        isActive && styles.presetChipTextActive,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.settingsBox}>
              <View style={styles.wheelRow}>
                <Text style={styles.wheelRowLabel}>PREP TIME</Text>
                <View style={styles.timeWheelPair}>
                  <WheelPicker
                    items={SECOND_OPTIONS}
                    selectedValue={prepSeconds}
                    onValueChange={setPrepSeconds}
                    padZero
                  />
                  <Text style={styles.unitLabel}>s</Text>
                </View>
              </View>

              <View style={styles.wheelRow}>
                <Text style={styles.wheelRowLabel}>ROUNDS</Text>
                <WheelPicker
                  items={ROUND_OPTIONS}
                  selectedValue={totalRounds}
                  onValueChange={setTotalRounds}
                />
              </View>

              <View style={styles.wheelRow}>
                <Text style={styles.wheelRowLabel}>ROUND TIME</Text>
                <View style={styles.timeWheelPair}>
                  <WheelPicker
                    items={MINUTE_OPTIONS}
                    selectedValue={workMin}
                    onValueChange={(m) => updateWork(m, workSec)}
                    padZero
                  />
                  <Text style={styles.colon}>:</Text>
                  <WheelPicker
                    items={SECOND_OPTIONS}
                    selectedValue={workSec}
                    onValueChange={(s) => updateWork(workMin, s)}
                    padZero
                  />
                </View>
              </View>

              <View style={styles.wheelRow}>
                <Text style={styles.wheelRowLabel}>REST TIME</Text>
                <View style={styles.timeWheelPair}>
                  <WheelPicker
                    items={MINUTE_OPTIONS}
                    selectedValue={restMin}
                    onValueChange={(m) => updateRest(m, restSec)}
                    padZero
                  />
                  <Text style={styles.colon}>:</Text>
                  <WheelPicker
                    items={SECOND_OPTIONS}
                    selectedValue={restSec}
                    onValueChange={(s) => updateRest(restMin, s)}
                    padZero
                  />
                </View>
              </View>
            </View>
          </>
        )}

        <View style={styles.buttonRow}>
          {!isRunning ? (
            <TouchableOpacity style={[styles.button, styles.startButton]} onPress={handleStart}>
              <Text style={styles.buttonText}>
                {phase === 'IDLE' || phase === 'FINISHED' ? 'START' : 'RESUME'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.button, styles.pauseButton]} onPress={handlePause}>
              <Text style={styles.buttonText}>PAUSE</Text>
            </TouchableOpacity>
          )}

          {phase !== 'IDLE' && (
            <TouchableOpacity style={[styles.button, styles.resetButton]} onPress={handleReset}>
              <Text style={styles.buttonText}>RESET</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Reusable scrollable wheel picker (syncs automatically when selectedValue changes)
function WheelPicker({
  items,
  selectedValue,
  onValueChange,
  padZero = false,
}: {
  items: number[];
  selectedValue: number;
  onValueChange: (val: number) => void;
  padZero?: boolean;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const index = items.indexOf(selectedValue);
    if (index >= 0) {
      const animated = hasMountedRef.current;
      hasMountedRef.current = true;
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: index * ITEM_HEIGHT,
          animated,
        });
      }, 0);
    }
  }, [selectedValue, items]);

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = e.nativeEvent.contentOffset.y;
    const index = Math.round(offsetY / ITEM_HEIGHT);
    const clampedIndex = Math.max(0, Math.min(items.length - 1, index));
    onValueChange(items[clampedIndex]);
  };

  return (
    <View style={styles.wheelContainer}>
      <View pointerEvents="none" style={styles.wheelHighlight} />
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT }}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollEndDrag={handleScrollEnd}
      >
        {items.map((item) => {
          const isSelected = item === selectedValue;
          return (
            <View key={item} style={styles.wheelItem}>
              <Text style={[styles.wheelText, isSelected && styles.wheelTextSelected]}>
                {padZero ? String(item).padStart(2, '0') : item}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  muteButton: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  muteButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32, // keeps START button comfortably above the tab bar
  },
  phaseLabel: {
    color: '#e5e7eb',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 4,
  },
  timerText: {
    color: '#ffffff',
    fontSize: 78,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginBottom: 14,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  presetChip: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  presetChipActive: {
    backgroundColor: '#16a34a',
    borderColor: '#22c55e',
  },
  presetChipText: {
    color: '#e5e7eb',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  presetChipTextActive: {
    color: '#ffffff',
  },
  settingsBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginBottom: 20,
    gap: 6,
  },
  wheelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wheelRowLabel: {
    color: '#d1d5db',
    fontSize: 14,
    fontWeight: '700',
  },
  timeWheelPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  colon: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
  },
  unitLabel: {
    color: '#d1d5db',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 2,
  },
  wheelContainer: {
    width: 58,
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
    overflow: 'hidden',
    position: 'relative',
  },
  wheelHighlight: {
    position: 'absolute',
    top: ITEM_HEIGHT,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 8,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  wheelText: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  wheelTextSelected: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 36,
    borderRadius: 14,
  },
  startButton: {
    backgroundColor: '#16a34a',
  },
  pauseButton: {
    backgroundColor: '#ca8a04',
  },
  resetButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
});