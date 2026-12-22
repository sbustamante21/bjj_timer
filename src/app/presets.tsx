import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Preset, useTimerSettings } from '../context/TimerContext';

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

export default function PresetsScreen() {
  const router = useRouter();
  const {
    totalRounds,
    prepSeconds,
    workSeconds,
    restSeconds,
    presets,
    setTotalRounds,
    setPrepSeconds,
    setWorkSeconds,
    setRestSeconds,
    applyPreset,
    addCustomPreset,
    deleteCustomPreset,
  } = useTimerSettings();

  const [newPresetName, setNewPresetName] = useState('');

  const workMin = Math.floor(workSeconds / 60);
  const workSec = workSeconds % 60;
  const restMin = Math.floor(restSeconds / 60);
  const restSec = restSeconds % 60;

  const updateWork = (mins: number, secs: number) => {
    setWorkSeconds(Math.max(5, mins * 60 + secs));
  };

  const updateRest = (mins: number, secs: number) => {
    setRestSeconds(Math.max(5, mins * 60 + secs));
  };

  const handleSelectPreset = (preset: Preset) => {
    applyPreset(preset);
    router.navigate('/');
  };

  const handleSaveCustom = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    addCustomPreset({
      label: trimmed,
      rounds: totalRounds,
      prepSeconds,
      workSeconds,
      restSeconds,
    });
    setNewPresetName('');
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Presets</Text>

        <View style={styles.presetList}>
          {presets.map((preset) => {
            const isActive =
              totalRounds === preset.rounds &&
              prepSeconds === preset.prepSeconds &&
              workSeconds === preset.workSeconds &&
              restSeconds === preset.restSeconds;

            return (
              <View
                key={preset.id}
                style={[styles.presetCard, isActive && styles.presetCardActive]}
              >
                <TouchableOpacity
                  style={styles.presetCardMain}
                  onPress={() => handleSelectPreset(preset)}
                >
                  <Text style={styles.presetTitle}>{preset.label}</Text>
                  <Text style={styles.presetMeta}>
                    {preset.rounds} rounds · {formatTime(preset.workSeconds)} work ·{' '}
                    {formatTime(preset.restSeconds)} rest · {preset.prepSeconds}s prep
                  </Text>
                </TouchableOpacity>

                {preset.isCustom && (
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => deleteCustomPreset(preset.id)}
                  >
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        <Text style={styles.heading}>Custom Builder</Text>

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

        <View style={styles.saveRow}>
          <TextInput
            style={styles.input}
            placeholder="Name this preset (e.g. Shark Tank)"
            placeholderTextColor="#94a3b8"
            value={newPresetName}
            onChangeText={setNewPresetName}
          />
          <TouchableOpacity
            style={[styles.saveButton, !newPresetName.trim() && styles.saveButtonDisabled]}
            onPress={handleSaveCustom}
            disabled={!newPresetName.trim()}
          >
            <Text style={styles.saveButtonText}>SAVE</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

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
    backgroundColor: '#111827',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 36,
  },
  heading: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 12,
    marginTop: 8,
  },
  presetList: {
    gap: 10,
    marginBottom: 20,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  presetCardActive: {
    borderColor: '#22c55e',
    backgroundColor: 'rgba(22,163,74,0.2)',
  },
  presetCardMain: {
    flex: 1,
    padding: 14,
  },
  presetTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  presetMeta: {
    color: '#cbd5e1',
    fontSize: 13,
  },
  deleteButton: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  deleteButtonText: {
    color: '#f87171',
    fontSize: 13,
    fontWeight: '700',
  },
  settingsBox: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginBottom: 16,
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
  saveRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  saveButton: {
    backgroundColor: '#16a34a',
    borderRadius: 12,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.4,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
});