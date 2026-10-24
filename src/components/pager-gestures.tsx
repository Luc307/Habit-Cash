import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';

export const PagerGestureContext = createContext<(enabled: boolean) => void>(() => {});

/** Give charts and horizontal controls ownership of gestures that start inside them. */
export function PagerGestureBoundary({ children }: { children: ReactNode }) {
  const setEnabled = useContext(PagerGestureContext);
  const active = useRef(false);
  const release = () => { if (active.current) { active.current = false; setEnabled(true); } };
  useEffect(() => () => { if (active.current) setEnabled(true); }, [setEnabled]);
  return <View testID="pager-gesture" onTouchStart={() => { active.current = true; setEnabled(false); }}
    onTouchEnd={event => { if (!event.nativeEvent.touches.length) release(); }} onTouchCancel={release}>{children}</View>;
}
