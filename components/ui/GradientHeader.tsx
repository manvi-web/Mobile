/**
 * Premium app header — mirrors the website's light gradient header
 * (#f8fbff → #e6f7ff) with the "Numen | Clovertex" lockup on the left and
 * optional actions on the right. Respects the safe-area top inset.
 */
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Numen } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

type Props = {
  title?: string;
  right?: React.ReactNode;
  showBrand?: boolean;
};

export function GradientHeader({ title, right, showBrand = true }: Props) {
  const insets = useSafeAreaInsets();
  const r = useResponsive();

  return (
    <LinearGradient
      colors={Numen.headerGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[styles.wrap, { paddingTop: insets.top + 8, paddingHorizontal: r.gutter }]}
    >
      <View style={styles.row}>
        <View style={styles.left}>
          {showBrand ? (
            <View style={styles.brand}>
              <Text style={[styles.numen, { fontSize: r.scale(20) }]}>Numen</Text>
              <View style={styles.divider} />
              <Image
                source={require('../../assets/images/clovertexLogo.png')}
                style={{ width: r.scale(120), height: r.scale(26) }}
                contentFit="contain"
              />
            </View>
          ) : (
            <Text style={[styles.screenTitle, { fontSize: r.scale(20) }]} numberOfLines={1}>
              {title}
            </Text>
          )}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>

      {showBrand && title ? (
        <Text style={[styles.subTitle, { fontSize: r.scale(13) }]}>{title}</Text>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Numen.color.borderHair,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  left: { flexShrink: 1, minWidth: 0 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { flexDirection: 'row', alignItems: 'center' },
  numen: { color: Numen.color.brandBlue, fontWeight: '800', letterSpacing: 0.2 },
  divider: { width: 1, height: 24, backgroundColor: 'rgba(0,66,100,0.18)', marginHorizontal: 12 },
  screenTitle: { color: Numen.color.heading, fontWeight: '800' },
  subTitle: { marginTop: 6, color: Numen.color.textMuted, fontWeight: '600' },
});
