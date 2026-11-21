import { Platform } from 'react-native';

export const decorativeSvgProps = Platform.OS === 'web'
  ? { 'aria-hidden': true }
  : { accessible: false };
