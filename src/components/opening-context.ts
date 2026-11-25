import { createContext } from 'react';

export const OpeningVisible = createContext(false);
export const CelebrationVisible = createContext(false);

export const HomeWaveLayout = createContext<((top: number) => void) | null>(null);
