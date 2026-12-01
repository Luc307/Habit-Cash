import { router, useIsFocused, type Href } from 'expo-router';
import { Children, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Animated, Image, Platform, Pressable, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useStore } from '../data/store';
import { useCompetitive } from '../data/competitive';
import { useFeedback } from './feedback';

import { useTheme } from './theme';
import { glassInk, glassWhite, GlassSurface } from './glass-surface';
import { usePageEntrance, useReducedMotion } from './motion';
import { actionPurple, nightInk } from './app-palette';
import { headerRowHeight, headerTopPadding, screenGutter, WaveLayout, WaveTab, waveHeight, wordmarkStyle } from './wave-seam';
import { TickPerch, type TickFace } from './tick';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export { colors, styles, useTheme } from './theme';
export function Copy({ children, small = false }: { children: ReactNode; small?: boolean }) { const { styles } = useTheme(); return <Text style={small ? styles.small : styles.text}>{children}</Text>; }
export function Heading({ children }: { children: ReactNode }) { const { styles } = useTheme(); return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>; }
export function Divider({ tight = false }: { tight?: boolean }) { const { styles } = useTheme(); return <View style={[styles.divider, tight && { marginVertical: 0 }]} />; }
export function Button({ children, onPress, selected, disabled, quiet = false, primary = false, accentColor, solid, label, style }: { children: ReactNode; onPress: () => void; selected?: boolean; disabled?: boolean; quiet?: boolean; primary?: boolean; accentColor?: string; solid?: { background: string; text: string }; label?: string; style?: ViewStyle }) { const { colors, styles, isDark, isDocument } = useTheme();
  const fill = solid ?? (primary && !isDocument && !accentColor ? { background: actionPurple, text: '#FFFFFF' } : undefined);
  const feedback = useFeedback();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [pressure] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (disabled || reduced) { pressure.stopAnimation(); pressure.setValue(0); }
    return () => pressure.stopAnimation();
  }, [disabled, reduced, pressure]);
  const press = (down: boolean) => {
    if (isDocument) return;
    setPressed(down);
    pressure.stopAnimation();
    if (reduced) { pressure.setValue(0); return; }
    Animated.spring(pressure, {
      toValue: down ? 1 : 0, stiffness: down ? 420 : 300, damping: 28, mass: .7,
      overshootClamping: down, useNativeDriver: Platform.OS !== 'web',
    }).start();
  };
  return <AnimatedPressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected}
    accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }} disabled={disabled}
    onPressIn={() => press(true)} onPressOut={() => press(false)} onPress={() => { feedback('tap'); onPress(); }}
    style={[styles.button, quiet && { minHeight: 44, paddingVertical: 8, paddingHorizontal: 14 }, style, isDocument && !fill && { paddingHorizontal: 0 }, {
      backgroundColor: fill?.background ?? 'transparent', borderWidth: 0, boxShadow: 'none', borderRadius: 999, overflow: 'visible',
      opacity: disabled ? .45 : 1,
      transform: [{ scale: pressure.interpolate({ inputRange: [0, 1], outputRange: [1, .965] }) }],
    }]}>
    {!isDocument && !fill && <GlassSurface interactive tinted={primary || selected} tintColor={accentColor} selected={pressed} style={StyleSheet.absoluteFill} />}
    <Text style={[styles.buttonText,
      fill ? { color: fill.text, textAlign: 'center' }
        : isDocument ? { color: colors.text, textDecorationLine: 'underline' }
        : { color: primary || selected ? accentColor ?? colors.accent : isDark ? glassWhite : glassInk, textAlign: 'center' },
      (primary || selected) && { fontWeight: '700' }]}>{children}</Text>
  </AnimatedPressable>;
}
export function CreateButton({ onPress }: { onPress: () => void }) {
  return <Button primary
    style={{ alignSelf: 'center', width: '60%', minHeight: 58 }} onPress={onPress}>Create</Button>;
}
export function FieldError({ children }: { children?: string }) {
  const { colors, styles } = useTheme();
  return children ? <InlineMessage text={children} style={[styles.small, { color: colors.highlight }]} /> : null;
}

function InlineMessage({ text, style }: { text: string; style: TextStyle[] }) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    const reveal = Animated.timing(opacity, {
      toValue: 1, duration: reduced ? 0 : 170, useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    reveal.start();
    return () => reveal.stop();
  }, [opacity, reduced]);
  return <Animated.Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[...style, { opacity }]}>{text}</Animated.Text>;
}
export function Input({ style, onFocus, onBlur, 'aria-invalid': invalid, ...props }: TextInputProps & { 'aria-invalid'?: boolean }) {
  const { colors, styles } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = focused ? colors.mint : invalid ? colors.highlight : undefined;
  return <TextInput placeholderTextColor={colors.secondary} selectionColor={colors.mint} underlineColorAndroid="transparent" aria-invalid={invalid} {...props}
    onFocus={event => { setFocused(true); onFocus?.(event); }}
    onBlur={event => { setFocused(false); onBlur?.(event); }}
    style={[styles.input, style, borderColor && { borderColor }]} />;
}
export function Field({ label, labelStyle, error, ...props }: TextInputProps & { label: string; labelStyle?: TextStyle; error?: string }) {
  const { styles } = useTheme();
  return <View style={{ gap: 8 }}>
    <Text style={[styles.text, labelStyle]}>{label}</Text>
    <FieldError>{error}</FieldError>
    <Input accessibilityLabel={label} aria-invalid={!!error || undefined} {...props} />
  </View>;
}
type ScreenProps = {
  children?: ReactNode;
  title?: string;
  back?: boolean;
  backFallback?: Href;
  fill?: boolean;
  showAccount?: boolean;
  scrollEnabled?: boolean;
  bounces?: boolean;
  scrollRef?: Ref<ScrollView>;
  hero?: ReactNode;
  overlay?: ReactNode;
  viewportRef?: Ref<View>;
  tick?: { perch: Ref<View>; face: TickFace; hidden: boolean; active: boolean };
  onScrollOffsetChange?: (offset: number) => void;
  onWorkspaceLayout?: (event: LayoutChangeEvent) => void;
  workspaceSpacing?: number;
};

export const tabBarGutter = 16;

export function Screen({
  children, title, back = false, backFallback = '/', fill = false, showAccount = true, scrollEnabled = true,
  bounces, scrollRef, hero, overlay, viewportRef, tick, onScrollOffsetChange, onWorkspaceLayout, workspaceSpacing,
}: ScreenProps) {
  const { colors, styles, isDocument } = useTheme();
  const { bottom, top } = useSafeAreaInsets();
  const { state, error, busy, retry, clearError } = useStore();
  const focused = useIsFocused();
  const wave = useContext(WaveLayout);
  const sharedHeader = isDocument || !showAccount ? null : wave;
  const waveTab = useContext(WaveTab);
  const headerHeight = useRef(0);
  const offset = useRef(0);
  const placeHeader = useCallback((height: number) => {
    if (!sharedHeader || height <= 0) return;
    const layout = { bottom: top + height, scrollOffset: offset, back, tabIndex: waveTab };
    if (waveTab !== null) sharedHeader.measureTab(waveTab, layout);
    if (focused) sharedHeader.place(layout);
  }, [back, focused, sharedHeader, top, waveTab]);
  useLayoutEffect(() => {
    placeHeader(headerHeight.current);
  }, [placeHeader]);
  const observeScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextOffset = Math.max(0, event.nativeEvent.contentOffset.y);
    if (Platform.OS === 'web' && focused) sharedHeader?.scrollY.setValue(nextOffset);
    if (nextOffset !== offset.current) onScrollOffsetChange?.(nextOffset);
    offset.current = nextOffset;
  }, [focused, onScrollOffsetChange, sharedHeader]);
  const nativeScroll = useMemo(() => Platform.OS !== 'web' && focused && sharedHeader
    // Animated.event stores the listener and invokes it only when the scroll view emits an event.
    // eslint-disable-next-line react-hooks/refs
    ? Animated.event([{ nativeEvent: { contentOffset: { y: sharedHeader.scrollY } } }], { useNativeDriver: true, listener: observeScroll })
    : null, [focused, observeScroll, sharedHeader]);
  const account = useCompetitive();
  const needsAttention = account.conflict || (!!state?.cloud && (!account.signedIn || account.offline || !!account.error));
  const profile = account.signedIn ? state?.profilePicture : undefined;
  const arrival = usePageEntrance(!isDocument && (!!state || !!error));
  const { width } = useWindowDimensions();
  const gutter = screenGutter(width);
  let stage = 1;
  const sections = Children.toArray(children).map(child => {
    if (isValidElement<ComponentProps<typeof View>>(child) && child.type === View) {
      return <Animated.View key={child.key} {...child.props} style={[child.props.style, arrival(stage++)]} />;
    }
    if (isValidElement<ComponentProps<typeof Text>>(child) && child.type === Text) {
      return <Animated.Text key={child.key} {...child.props} style={[child.props.style, arrival(stage++)]} />;
    }
    if (isValidElement(child) && [Button, Copy, Heading, Empty].some(type => type === child.type)) {
      return <Animated.View key={child.key} style={arrival(stage++)}>{child}</Animated.View>;
    }
    if (isValidElement(child) && !fill) {
      return <Animated.View key={child.key} style={arrival(stage++)}>{child}</Animated.View>;
    }
    return child;
  });
  const control: ViewStyle = {
    width: 44, minHeight: headerRowHeight, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22,
  };

  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: isDocument ? colors.background : sharedHeader ? 'transparent' : nightInk }}>
    {isDocument && focused && <StatusBar barStyle='dark-content' backgroundColor={colors.background} />}
    <View ref={viewportRef} collapsable={viewportRef ? false : undefined} style={{ flex: 1 }}>
      <Animated.ScrollView ref={scrollRef} style={{ flex: 1, minHeight: 0 }} scrollEnabled={scrollEnabled}
        scrollEventThrottle={1} onScroll={nativeScroll ?? observeScroll} bounces={bounces} alwaysBounceVertical={bounces === false ? false : undefined}
        nestedScrollEnabled showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={(fill || isDocument) && { flexGrow: 1 }}>
        <View style={{ backgroundColor: isDocument ? colors.background : sharedHeader ? 'transparent' : nightInk }}
          onLayout={({ nativeEvent: { layout } }) => {
            headerHeight.current = layout.height;
            placeHeader(layout.height);
          }}>
          <Animated.View style={[styles.content, { paddingHorizontal: gutter, paddingTop: headerTopPadding, paddingBottom: hero ? 5 : 12, gap: 11 }, arrival(0)]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: headerRowHeight }}>
              {back && <Pressable accessibilityRole="button" accessibilityLabel="Go back"
                onPress={() => router.canGoBack() ? router.back() : router.replace(backFallback)}
                style={({ pressed }) => [control, isDocument && { width: 'auto', flexDirection: 'row', gap: 3 }, { opacity: pressed ? .7 : 1 }]}>
                {!isDocument && <GlassSurface interactive onDark style={StyleSheet.absoluteFill} />}
                <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" color={isDocument ? colors.text : glassWhite} size={20} /></View>
                {isDocument && <Text style={styles.text}>Back</Text>}
              </Pressable>}
              {!isDocument && <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, justifyContent: back ? 'flex-end' : 'flex-start' }}>
                {!back && <TickPerch anchor={tick?.perch} active={!!tick?.active} face={tick?.face} hidden={tick?.hidden} />}
                {(!sharedHeader || waveTab !== null) && <Text testID={waveTab !== null && focused ? "app-wordmark" : undefined} numberOfLines={1} style={[wordmarkStyle, { flexShrink: 1 }]}>Habit Cash</Text>}
              </View>}
              {!isDocument && !back && showAccount && <Pressable accessibilityRole="button" accessibilityLabel={needsAttention ? 'Account needs your attention' : 'Open your account'}
                onPress={() => router.navigate('/account')} style={({ pressed }) => [control, { opacity: pressed ? .7 : 1 }]}>
                <GlassSurface interactive onDark style={StyleSheet.absoluteFill} />
                {profile ? <Image source={{ uri: profile }} style={{ width: 42, height: 42, borderRadius: 21 }} /> : <Icon name="Account" color={glassWhite} />}
                {needsAttention && <View pointerEvents="none" style={{ position: 'absolute', right: -2, top: -2, width: 17, height: 17, borderRadius: 9, backgroundColor: glassWhite, borderWidth: 2, borderColor: nightInk, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: nightInk, fontSize: 10, fontWeight: '800' }}>!</Text></View>}
              </Pressable>}
            </View>
            {title && <Text accessibilityRole="header" style={[styles.title, {
              color: isDocument ? colors.text : '#FFF9F1', fontSize: isDocument ? 30 : width < 360 ? 34 : 40, letterSpacing: isDocument ? -.5 : -1.15,
              marginTop: 8, marginBottom: 4,
            }]}>{title}</Text>}
            {hero}
          </Animated.View>
        </View>
        {!isDocument && <View pointerEvents="none" style={{ height: waveHeight }} />}
        <View style={{ flexGrow: fill || isDocument ? 1 : undefined, backgroundColor: sharedHeader ? undefined : colors.background }}>
        <View onLayout={onWorkspaceLayout} style={[styles.content, {
          flexGrow: fill ? 1 : undefined, paddingHorizontal: gutter, paddingTop: workspaceSpacing ?? (isDocument ? 12 : hero ? 28 : 22),
          gap: workspaceSpacing ?? (hero ? 22 : 28),
          paddingBottom: back ? Math.max(bottom, 18) + 24 : bottom + tabBarGutter + 96,
        }]}>
          {error ? <View accessibilityRole="alert" style={styles.tile}><Copy>{error}</Copy><View style={styles.row}><Button onPress={retry}>Retry</Button><Button quiet onPress={clearError}>Dismiss</Button></View></View> : null}
          {!state ? <View style={{ gap: 15 }}><ActivityIndicator color={colors.mint} /><Copy>Opening your data…</Copy></View> : sections}
          {busy && <Text accessibilityLiveRegion="polite" style={styles.small}>Saving…</Text>}
        </View>
        </View>
      </Animated.ScrollView>
      {overlay}
    </View>
  </SafeAreaView>;
}
export function Empty({ title, children }: { title: string; children: ReactNode }) { const { styles } = useTheme(); return <View style={{ gap: 10, paddingVertical: 22 }}><Text style={styles.subheading}>{title}</Text><Copy>{children}</Copy></View>; }
export function Confirm({ title, children, action, disabled, solid, onCancel, onConfirm }: { title: string; children: ReactNode; action: string; disabled?: boolean; solid?: ComponentProps<typeof Button>['solid']; onCancel: () => void; onConfirm: () => void }) {
  const { styles } = useTheme();
  const reduced = useReducedMotion();
  const [reveal] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) { reveal.setValue(1); return; }
    const animation = Animated.timing(reveal, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [reduced, reveal]);
  return <View style={{ gap: 10 }}>
    <Animated.View style={{ opacity: reveal, gap: 6 }}><Heading>{title}</Heading><Copy>{children}</Copy></Animated.View>
    <View style={styles.row}><Button solid={solid} disabled={disabled} onPress={onConfirm}>{action}</Button><Button quiet disabled={disabled} onPress={onCancel}>Cancel</Button></View>
  </View>;
}
export function Icon({ name, color: suppliedColor, size = 22 }: { name: string; color?: string; size?: number }) { const { colors } = useTheme(); const color = suppliedColor ?? colors.text;
  const paths: Record<string, string> = { Close: 'M6 6L18 18M18 6L6 18', Image: 'M3 3H21V21H3ZM3 16L9 10L15 16L18 13L21 16M17 7H17.01', Camera: 'M3 7H7L9 4H15L17 7H21V21H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13', Flag: 'M5 22V3M5 4C9 1 13 7 19 3V14C13 18 9 11 5 15', Lock: 'M7 10V7A5 5 0 0 1 17 7V10M5 10H19V21H5ZM12 14V17', Sun: 'M12 3V1M12 23V21M3 12H1M23 12H21M5.6 5.6L4.2 4.2M19.8 19.8L18.4 18.4M5.6 18.4L4.2 19.8M19.8 4.2L18.4 5.6M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12', Moon: 'M21 13A9 9 0 1 1 11 3A7 7 0 0 0 21 13', Finish: 'M5 22V3M5 4C9 1 13 7 19 3V14C13 18 9 11 5 15', Edit: 'M16 3L21 8M4 20L9 19L21 7L17 3L5 15ZM4 20L5 15L9 19', Account: 'M20 21V19C20 15 16 14 12 14C8 14 4 15 4 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7', Check: 'M5 12L10 17L20 7', Biceps: 'M7 14L5 9L7 3H12L13 6L10 7L9 10C12 8 15 9 16 12C19 11 21 13 21 16C21 20 15 22 10 21L3 18L2 13L5 11', Lamp: 'M9 18H15M10 22H14M8 14C3 9 6 2 12 2C18 2 21 9 16 14L15 17H9ZM12 12V17', Book: 'M12 5C9 3 5 3 2 4V20C6 19 9 19 12 21C15 19 18 19 22 20V4C18 3 15 3 12 5ZM12 5V21', Shield: 'M12 2L21 6V12C21 17 17 20 12 22C7 20 3 17 3 12V6Z', Chevron: 'M9 5L16 12L9 19', Plan: 'M4 6H20V21H4ZM4 10H20M8 3V8M16 3V8', Goals: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 12H12.02', Home: 'M3 10L12 3L21 10V21H15V14H9V21H3Z', Habits: 'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15Z', Tracking: 'M3 3V21H22M6 16L11 11L15 13L21 5', Community: 'M4 20V18C4 14 14 14 14 18V20M18 20V18C18 15 21 15 22 18V20M13 7A4 4 0 1 1 5 7A4 4 0 0 1 13 7M21 9A3 3 0 1 1 15 9A3 3 0 0 1 21 9', Competitive: 'M7 3H17V12L12 16L7 12ZM7 5H3V10L7 12M17 5H21V10L17 12M12 16V21M8 21H16' };
  return <Svg style={{ zIndex: 1 }} width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
}
