import React, { useEffect, useState, useRef } from 'react';
import { View, Text, Button, StyleSheet, Animated } from 'react-native';
import { Audio } from 'expo-av';

interface AudioCaptureProps {
  onAudioRecorded: (uri: string) => void;
}

export default function AudioCapture({ onAudioRecorded }: AudioCaptureProps) {
  const [countdown, setCountdown] = useState<number | null>(null);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [recordedURI, setRecordedURI] = useState<string | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  const pulseAnimRecording = useRef(new Animated.Value(1)).current;

  // Countdown effect
  useEffect(() => {
    if (countdown === null) return;

    if (countdown === 0) {
      startRecording();
      setCountdown(null);
      return;
    }

    countdownRef.current = setTimeout(() => {
      setCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => {
      if (countdownRef.current) clearTimeout(countdownRef.current);
    };
  }, [countdown]);

  // Pulsing animation during recording
  useEffect(() => {
    if (recording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimRecording, {
            toValue: 1.6,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnimRecording, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnimRecording.setValue(1);
    }
  }, [recording]);

  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        alert('Permission to access microphone is required!');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // 🔊 Play 1kHz.wav ONCE as developer signal
      const confirmationTone = new Audio.Sound();
      await confirmationTone.loadAsync(require('../assets/1kHz.wav'));
      await confirmationTone.playAsync();
      await new Promise(resolve => setTimeout(resolve, 2000)); // wait 2s
      await confirmationTone.unloadAsync();

      // 🔁 Play chirp.wav in a loop
      const soundObject = new Audio.Sound();
      await soundObject.loadAsync(require('../assets/chirp.wav'));
      await soundObject.setIsLoopingAsync(true);
      await soundObject.playAsync();
      setSound(soundObject);

      // 🎙️ Start audio recording
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
    } catch (err) {
      console.error('Failed to start recording:', err);
    }
  };

  const stopRecording = async () => {
    try {
      if (recording) {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        setRecording(null);
        setRecordedURI(uri);
        if (uri) onAudioRecorded(uri);
      }

      // Stop and unload the sound
      if (sound) {
        await sound.stopAsync();
        await sound.unloadAsync();
        setSound(null);
      }
    } catch (err) {
      console.error('Failed to stop recording:', err);
    }
  };

  // UI

  if (countdown !== null) {
    return (
      <View style={styles.container}>
        <Text style={styles.countdown}>{countdown}</Text>
        <Text>Get ready to record audio...</Text>
      </View>
    );
  }

  if (recording) {
    return (
      <View style={styles.container}>
        <View style={styles.recordingRow}>
          <Animated.View
            style={[
              styles.redDot,
              {
                transform: [{ scale: pulseAnimRecording }],
                opacity: pulseAnimRecording.interpolate({
                  inputRange: [1, 1.6],
                  outputRange: [1, 0.4],
                }),
              },
            ]}
          />
          <Text style={styles.recordingText}>
            Recording... press stop when ready
          </Text>
        </View>
        <Button title="Stop Recording" onPress={stopRecording} />
      </View>
    );
  }

  if (recordedURI) {
    return (
      <View style={styles.container}>
        <Text>Recording complete!</Text>
        <Button
          title="Record Again"
          onPress={() => {
            setRecordedURI(null);
            setCountdown(3);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Button title="Start Recording" onPress={() => setCountdown(3)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    alignItems: 'center',
  },
  countdown: {
    fontSize: 48,
    fontWeight: 'bold',
    color: 'white',
  },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  redDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'red',
    marginRight: 10,
  },
  recordingText: {
    fontSize: 16,
    color: 'white',
  },
});