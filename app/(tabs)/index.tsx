import React, { useState } from 'react';
import { TextInput, Platform, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { HelloWave } from '@/components/HelloWave';
import ParallaxScrollView from '@/components/ParallaxScrollView';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';

export default function HomeScreen() {
  const [text, setText] = useState('');
  return (
    <ThemedView style={styles.container}>
      <ThemedText style={styles.headerText}>Posture Classification Data</ThemedText>
      <TextInput
        style={styles.input}
        placeholder="Type in Trial's Unique ID Here!"
        onChangeText={newText => setText(newText)}
        value={text}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    flex: 1,
    justifyContent: 'center',
    textAlign:'center',
    gap: 12,
  },
  headerText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  input: {
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    color: 'white',
    paddingHorizontal: 10,
    borderRadius: 6,
  },
});