import { useAudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTimerSettings } from '../context/TimerContext';

type Phase = 'IDLE' | 'PREP' | 'WORK' | 'REST' | 'FINISHED';

const PHASE_COLORS: Record<Phase, string> = {
  IDLE: '#111827',     // dark slate
  PREP: '#d97706',     // amber (get ready)
  WORK: '#15803d',     // green
  REST: '#b91c1c',     // red
  FINISHED: '#1d4ed8', // blue
};

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function TimerScreen() {
  useKeepAwake();

  const {
    totalRounds,
    prepSeconds,
    workSeconds,
    restSeconds,
    isMuted,
    toggleMute,
  } = useTimerSettings();

  const [phase, setPhase] = useState<Phase>('IDLE');
  const [currentRound, setCurrentRound] = useState(1);
  const [timeLeft, setTimeLeft] = useState(workSeconds);
  const [isRunning, setIsRunning] = useState(false);

  const bellPlayer = useAudioPlayer(require('../../assets/sounds/bell.wav'));
  const warningPlayer = useAudioPlayer(require('../../assets/sounds/warning.wav'));
  const beepPlayer = useAudioPlayer(require('../../assets/sounds/beep.wav'));

  const endTimeRef = useRef<number | null>(null);
  const warningPlayedRef = useRef(false);
  const warningTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastBeepSecRef = useRef<number | null>(null);

  // Keep the IDLE clock synced when settings/presets change in the Presets tab
  useEffect(() => {
    if (phase === 'IDLE') {
      setTimeLeft(workSeconds);
    }
  }, [workSeconds, phase]);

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
    const gapMs = 250;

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

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      if (endTimeRef.current === null) return;

      const remainingMs = endTimeRef.current - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      setTimeLeft(remainingSec);

      // Existing 10-second triple warning (WORK only)
      if (
        phase === 'WORK' &&
        remainingSec === 10 &&
        workSeconds > 10 &&
        !warningPlayedRef.current
      ) {
        warningPlayedRef.current = true;
        playWarningTriple();
      }

      // 3-2-1 countdown beep (end of WORK, end of PREP, and end of REST)
      if (
        (phase === 'WORK' || phase === 'PREP' || phase === 'REST') &&
        remainingSec >= 1 &&
        remainingSec <= 3 &&
        lastBeepSecRef.current !== remainingSec
      ) {
        lastBeepSecRef.current = remainingSec;
        playSound(beepPlayer);
      }

      if (remainingMs <= 0) {
        if (phase === 'PREP') {
          warningPlayedRef.current = false;
          lastBeepSecRef.current = null;
          playSound(bellPlayer);
          setPhase('WORK');
          setTimeLeft(workSeconds);
          endTimeRef.current = Date.now() + workSeconds * 1000;
        } else if (phase === 'WORK') {
          lastBeepSecRef.current = null;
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
          lastBeepSecRef.current = null;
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

  const handleStart = () => {
    if (phase === 'IDLE' || phase === 'FINISHED') {
      warningPlayedRef.current = false;
      lastBeepSecRef.current = null;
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
    lastBeepSecRef.current = null;
    clearWarningTimeouts();
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: PHASE_COLORS[phase] }]}
    >
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.muteButton}
          onPress={() => {
            if (!isMuted) clearWarningTimeouts();
            toggleMute();
          }}
        >
          <Text style={styles.muteButtonText}>
            {isMuted ? 'SOUND OFF' : 'SOUND ON'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.centerContent}>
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
          <Text style={styles.summaryText}>
            {totalRounds} rounds · {formatTime(workSeconds)} work · {formatTime(restSeconds)} rest · {prepSeconds}s prep
          </Text>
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
    </SafeAreaView>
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
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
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
    marginBottom: 16,
  },
  summaryText: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 32,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
  },
  button: {
    paddingVertical: 18,
    paddingHorizontal: 40,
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