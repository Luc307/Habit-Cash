import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

type Cue = 'tap' | 'success' | 'error' | 'fall' | 'impact' | 'arrival' | 'stopIntro';
const audioSources = {
  success: require('../../assets/sounds/success.wav'),
  error: require('../../assets/sounds/error.wav'),
  fall: require('../../assets/sounds/fall.wav'),
  impact: require('../../assets/sounds/impact.wav'),
  arrival: require('../../assets/sounds/arrival.wav'),
};
const Context = createContext<(cue: Cue) => void>(() => {});
export const useFeedback = () => useContext(Context);

export function FeedbackProvider({ children, sounds = true, haptics = true }: { children: ReactNode; sounds?: boolean; haptics?: boolean }) {
  const players = useRef<Partial<Record<keyof typeof audioSources, AudioPlayer>>>({});
  useEffect(() => {
    // Web audio needs browser APIs that are unavailable during static rendering.
    const active: typeof players.current = {};
    for (const key of Object.keys(audioSources) as (keyof typeof audioSources)[]) {
      try { active[key] = createAudioPlayer(audioSources[key]); }
      catch { /* Audio is optional. */ }
    }
    players.current = active;
    // Respect the silent switch and keep the user's music playing.
    void setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    return () => { players.current = {}; Object.values(active).forEach(player => player.release()); };
  }, []);
  useEffect(() => {
    const stop = () => Object.values(players.current).forEach(player => player.pause());
    if (!sounds) stop();
    const subscription = AppState.addEventListener('change', value => { if (value !== 'active') stop(); });
    return () => subscription.remove();
  }, [sounds]);
  const feedback = useCallback((cue: Cue) => {
    if (cue === 'stopIntro') { players.current.fall?.pause(); players.current.impact?.pause(); return; }
    if (AppState.currentState && AppState.currentState !== 'active') return;
    const canPlay = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive);
    if (sounds && cue !== 'tap' && canPlay) {
      const player = players.current[cue];
      // A failed/blocked audio device must never interrupt a user action.
      try {
        if (player?.isLoaded) {
          player.volume = cue === 'arrival' ? .22 : .6;
          void player.seekTo(0).then(() => {
            if (players.current[cue] === player && (!AppState.currentState || AppState.currentState === 'active')) player.play();
          }).catch(() => {});
        }
      } catch { /* Audio is optional, including browser autoplay restrictions. */ }
    }
    if (!haptics || cue === 'fall' || cue === 'arrival') return;
    const vibration = Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(cue === 'tap' ? Haptics.AndroidHaptics.Context_Click : cue === 'error' || cue === 'impact' ? Haptics.AndroidHaptics.Reject : Haptics.AndroidHaptics.Confirm)
      : cue === 'impact' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
        : cue === 'tap' ? Haptics.selectionAsync()
          : Haptics.notificationAsync(cue === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    void vibration.catch(() => {});
  }, [sounds, haptics]);
  return <Context.Provider value={feedback}>{children}</Context.Provider>;
}
