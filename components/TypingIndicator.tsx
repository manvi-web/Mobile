import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

export default function TypingIndicator() {
  return (
    <View style={styles.row}>
      <View style={styles.avatarCircle}>
        <Image
          source={require('../assets/images/clovertexFlower.png')}
          style={styles.avatarLogo}
          resizeMode="contain"
        />
      </View>

      <View style={styles.bubble}>
        <Text style={styles.typingText}>Thinking</Text>
        <View style={styles.dots}>
          <View style={[styles.dot, { opacity: 0.35 }]} />
          <View style={[styles.dot, { opacity: 0.65 }]} />
          <View style={[styles.dot, { opacity: 1 }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
  },

  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarLogo: {
    width: 24,
    height: 24,
  },

  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E5F2',
    borderRadius: 14,
    borderBottomLeftRadius: 4,
  },

  typingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#004264',
  },

  dots: {
    flexDirection: 'row',
    gap: 4,
  },

  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#004264',
  },
});