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

type Phase = 'IDLE' | 'WORK' | 'REST' | 'FINISHED';

const PHASE_COLORS: Record<Phase, string> = {
  IDLE: '#111827',     // dark slate
  WORK: '#15803d',     // green
  REST: '#b91c1c',     // red
  FINISHED: '#1d4ed8', // blue
};

const ITEM_HEIGHT = 40;
const VISIBLE_ITEMS = 3;

// Pre-build the arrays of numbers for each wheel
const ROUND_OPTIONS = Array.from({ length: 20 }, (_, i) => i + 1); // 1 to 20
const MINUTE_OPTIONS = Array.from({ length: 31 }, (_, i) => i);    // 0 to 30
const SECOND_OPTIONS = Array.from({ length: 60 }, (_, i) => i);    // 0 to 59

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function TimerScreen() {
  // Settings
  const [totalRounds, setTotalRounds] = useState(5);
  const [workSeconds, setWorkSeconds] = useState(300); // 5:00 default
  const [restSeconds, setRestSeconds] = useState(60);  // 1:00 default

  // Live timer state
  const [phase, setPhase] = useState<Phase>('IDLE');
  const [currentRound, setCurrentRound] = useState(1);
  const [timeLeft, setTimeLeft] = useState(300);
  const [isRunning, setIsRunning] = useState(false);

  const endTimeRef = useRef<number | null>(null);

  // Split total seconds into minutes & seconds for the wheels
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

      if (remainingMs <= 0) {
        if (phase === 'WORK') {
          if (currentRound < totalRounds) {
            setPhase('REST');
            setTimeLeft(restSeconds);
            endTimeRef.current = Date.now() + restSeconds * 1000;
          } else {
            setPhase('FINISHED');
            setIsRunning(false);
            endTimeRef.current = null;
          }
        } else if (phase === 'REST') {
          setCurrentRound((r) => r + 1);
          setPhase('WORK');
          setTimeLeft(workSeconds);
          endTimeRef.current = Date.now() + workSeconds * 1000;
        }
      }
    }, 200);

    return () => clearInterval(interval);
  }, [isRunning, phase, currentRound, totalRounds, workSeconds, restSeconds]);

  const handleStart = () => {
    if (phase === 'IDLE' || phase === 'FINISHED') {
      setCurrentRound(1);
      setPhase('WORK');
      setTimeLeft(workSeconds);
      endTimeRef.current = Date.now() + workSeconds * 1000;
    } else {
      endTimeRef.current = Date.now() + timeLeft * 1000;
    }
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
    endTimeRef.current = null;
  };

  const handleReset = () => {
    setIsRunning(false);
    setPhase('IDLE');
    setCurrentRound(1);
    setTimeLeft(workSeconds);
    endTimeRef.current = null;
  };

  const updateWork = (mins: number, secs: number) => {
    const next = Math.max(5, mins * 60 + secs); // minimum 5s so timer isn't 00:00
    setWorkSeconds(next);
    if (phase === 'IDLE') setTimeLeft(next);
  };

  const updateRest = (mins: number, secs: number) => {
    const next = Math.max(5, mins * 60 + secs);
    setRestSeconds(next);
  };

  return (
    <View style={[styles.container, { backgroundColor: PHASE_COLORS[phase] }]}>
      <Text style={styles.phaseLabel}>
        {phase === 'IDLE'
          ? 'READY'
          : phase === 'FINISHED'
          ? 'SESSION COMPLETE'
          : `${phase} — ROUND ${currentRound} / ${totalRounds}`}
      </Text>

      <Text style={styles.timerText}>{formatTime(timeLeft)}</Text>

      {phase === 'IDLE' && (
        <View style={styles.settingsBox}>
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
    </View>
  );
}

// Reusable scrollable wheel picker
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

  // Scroll to the starting default value on first load
  useEffect(() => {
    const initialIndex = items.indexOf(selectedValue);
    if (initialIndex >= 0) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: initialIndex * ITEM_HEIGHT,
          animated: false,
        });
      }, 0);
    }
  }, []);

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = e.nativeEvent.contentOffset.y;
    const index = Math.round(offsetY / ITEM_HEIGHT);
    const clampedIndex = Math.max(0, Math.min(items.length - 1, index));
    onValueChange(items[clampedIndex]);
  };

  return (
    <View style={styles.wheelContainer}>
      {/* Center highlight bar */}
      <View pointerEvents="none" style={styles.wheelHighlight} />

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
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
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  phaseLabel: {
    color: '#e5e7eb',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 8,
  },
  timerText: {
    color: '#ffffff',
    fontSize: 96,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginBottom: 24,
  },
  settingsBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginBottom: 28,
    gap: 10,
  },
  wheelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wheelRowLabel: {
    color: '#d1d5db',
    fontSize: 15,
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
  wheelContainer: {
    width: 60,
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
    fontSize: 18,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  wheelTextSelected: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
  },
  button: {
    paddingVertical: 18,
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