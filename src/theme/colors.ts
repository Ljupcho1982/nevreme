import type { HazardLevel } from '../types/weather';

export type AppTheme = {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  heroStart: string;
  heroEnd: string;
  heroGlow: string;
  heroText: string;
  heroMuted: string;
  warning: Record<HazardLevel, { surface: string; border: string; accent: string; text: string; icon: string }>;
};

const warningTones: AppTheme['warning'] = {
  none: { surface: '#112B26', border: '#245B4D', accent: '#45B98B', text: '#D5F5E9', icon: '#FFFFFF' },
  yellow: { surface: '#332A16', border: '#77602D', accent: '#E4B84D', text: '#FFF0C2', icon: '#201A0D' },
  orange: { surface: '#382417', border: '#88512D', accent: '#F19A55', text: '#FFE0C4', icon: '#24170E' },
  red: { surface: '#3A1F25', border: '#8D424A', accent: '#F17D83', text: '#FFDADD', icon: '#2A1116' },
};

export const APP_THEMES: Record<'dark' | 'light', AppTheme> = {
  dark: {
    background: '#0B1218',
    surface: '#121D26',
    surfaceRaised: '#1A2934',
    border: '#2B3B47',
    text: '#F2F6F8',
    muted: '#A8B6C0',
    accent: '#83D4E8',
    accentSoft: '#183642',
    accentText: '#10232B',
    heroStart: '#152A39',
    heroEnd: '#24485A',
    heroGlow: '#7DD5E5',
    heroText: '#F3FAFC',
    heroMuted: '#C4D8E1',
    warning: warningTones,
  },
  light: {
    background: '#F2F5F6',
    surface: '#FFFFFF',
    surfaceRaised: '#E8EEF1',
    border: '#D7E0E5',
    text: '#172630',
    muted: '#526571',
    accent: '#087E9A',
    accentSoft: '#D9F0F5',
    accentText: '#FFFFFF',
    heroStart: '#DDECEF',
    heroEnd: '#C4DDE1',
    heroGlow: '#FFFFFF',
    heroText: '#18343E',
    heroMuted: '#476671',
    warning: {
      none: { surface: '#E6F4EE', border: '#B9DFCC', accent: '#167A56', text: '#164A37', icon: '#FFFFFF' },
      yellow: { surface: '#FFF5D9', border: '#EAD18C', accent: '#9A6B00', text: '#59420E', icon: '#FFFFFF' },
      orange: { surface: '#FFF0E2', border: '#E9BE99', accent: '#A44D12', text: '#67330F', icon: '#FFFFFF' },
      red: { surface: '#FCEAEC', border: '#E8B5BA', accent: '#A62F3A', text: '#69242B', icon: '#FFFFFF' },
    },
  },
};
