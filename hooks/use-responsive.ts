/**
 * Responsive system — the React Native equivalent of CSS media queries.
 *
 * Drives layout off the live window size (`useWindowDimensions` updates on
 * rotation / split-view / web resize) plus a small set of breakpoints, so the
 * same screens read "neat" on a phone and scale up on tablet / web.
 *
 *   const r = useResponsive();
 *   r.isPhone            // < 600dp
 *   r.columns(160)       // how many cards of ~160dp min-width fit a row
 *   r.scale(16)          // size that grows gently with screen width
 *   r.gutter             // page horizontal padding for the current size
 */
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export const BREAKPOINTS = { phone: 0, tablet: 600, desktop: 900, wide: 1200 };
export type Breakpoint = keyof typeof BREAKPOINTS;

const BASE_WIDTH = 390; // iPhone 14/15 logical width — the design baseline

export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const isPhone = width < BREAKPOINTS.tablet;
    const isTablet = width >= BREAKPOINTS.tablet && width < BREAKPOINTS.desktop;
    const isDesktop = width >= BREAKPOINTS.desktop;

    const bp: Breakpoint = isDesktop
      ? width >= BREAKPOINTS.wide
        ? 'wide'
        : 'desktop'
      : isTablet
        ? 'tablet'
        : 'phone';

    // Gentle font/spacing scaling, clamped so phones never look cramped and
    // tablets/web never look ballooned.
    const ratio = Math.min(Math.max(width / BASE_WIDTH, 0.9), 1.35);
    const scale = (n: number) => Math.round(n * ratio);

    // Page gutters grow with the screen.
    const gutter = isPhone ? 16 : isTablet ? 28 : 40;

    // Constrain content on very wide screens (web/tablet landscape).
    const contentMaxWidth = isDesktop ? 1040 : width;

    /** How many ~minItem-wide columns fit the available content row. */
    const columns = (minItem: number, gap = 12, max = 4) => {
      const avail = Math.min(width, contentMaxWidth) - gutter * 2;
      const n = Math.max(1, Math.floor((avail + gap) / (minItem + gap)));
      return Math.min(n, max);
    };

    /** Pixel width of one item given a column count and gap (for FlatList tiles). */
    const itemWidth = (cols: number, gap = 12) => {
      const avail = Math.min(width, contentMaxWidth) - gutter * 2;
      return Math.floor((avail - gap * (cols - 1)) / cols);
    };

    return {
      width,
      height,
      bp,
      isPhone,
      isTablet,
      isDesktop,
      isLandscape: width > height,
      scale,
      gutter,
      contentMaxWidth,
      columns,
      itemWidth,
    };
  }, [width, height]);
}

export type Responsive = ReturnType<typeof useResponsive>;
