import { useAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

type Cue = 'tap' | 'success' | 'error' | 'fall' | 'impact' | 'stopIntro';
const Context = createContext<(cue: Cue) => void>(() => {});
export const useFeedback = () => useContext(Context);

export function FeedbackProvider({ children, sounds = true, haptics = true }: { children: ReactNode; sounds?: boolean; haptics?: boolean }) {
  const success = useAudioPlayer(require('../../assets/sounds/success.wav'));
  const error = useAudioPlayer(require('../../assets/sounds/error.wav'));
  const fall = useAudioPlayer(require('../../assets/sounds/fall.wav'));
  const impact = useAudioPlayer(require('../../assets/sounds/impact.wav'));
  useEffect(() => {
    // Respect the silent switch and keep the user's music playing.
    void setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  }, []);
  useEffect(() => {
    const players = [success, error, fall, impact];
    const stop = () => players.forEach(player => player.pause());
    if (!sounds) stop();
    const subscription = AppState.addEventListener('change', value => { if (value !== 'active') stop(); });
    return () => subscription.remove();
  }, [sounds, success, error, fall, impact]);
  const feedback = useCallback((cue: Cue) => {
    if (cue === 'stopIntro') { fall.pause(); impact.pause(); return; }
    if (AppState.currentState && AppState.currentState !== 'active') return;
    const canPlay = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive);
    if (sounds && cue !== 'tap' && canPlay) {
      const player = { success, error, fall, impact }[cue];
      // A failed/blocked audio device must never interrupt a user action.
      try {
        if (player.isLoaded) {
          player.volume = .6;
          void player.seekTo(0).then(() => {
            if (!AppState.currentState || AppState.currentState === 'active') player.play();
          }).catch(() => {});
        }
      } catch { /* Audio is optional, including browser autoplay restrictions. */ }
    }
    if (!haptics || cue === 'fall') return;
    const vibration = Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(cue === 'tap' ? Haptics.AndroidHaptics.Context_Click : cue === 'error' || cue === 'impact' ? Haptics.AndroidHaptics.Reject : Haptics.AndroidHaptics.Confirm)
      : cue === 'impact' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
        : cue === 'tap' ? Haptics.selectionAsync()
          : Haptics.notificationAsync(cue === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    void vibration.catch(() => {});
  }, [sounds, haptics, success, error, fall, impact]);
  return <Context.Provider value={feedback}>{children}</Context.Provider>;
}
