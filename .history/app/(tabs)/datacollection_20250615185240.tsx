import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useRoute } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

export default function DataCollection(): JSX.Element {
  const route = useRoute<any>();
  const { trialId, sensors } = route.params;
  const { CameraPermission, requestCameraPermission } = useCameraPermission()
  const { MicrophonePermission, requestMicrophonePermission } = useMicrophonePermission()
 
  return (
    <ThemedView style={styles.container}>
      <ThemedText style={styles.headerText}>Data Collection Page</ThemedText>
             
      <Text style={styles.text}>Trial ID: {trialId}</Text>
      <Text style={styles.text}>Selected Sensors: {sensors.join(', ')}</Text>
           
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center', 
    gap: 12,
  },
  headerText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  text: {
    color: 'white',
  },
});