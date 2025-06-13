import React, { useState } from 'react';
import { TextInput, Platform, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { HelloWave } from '@/components/HelloWave';
import ParallaxScrollView from '@/components/ParallaxScrollView';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import {CheckBox } from 'react-native-elements';


export default function HomeScreen(): JSX.Element {
  const [text, setText] = useState('');
  const [cameraCheck,setCameraCheck] = useState(false);
  const [micCheck,setMicCheck] = useState(false);
  const [wifiCheck,setWifiCheck] = useState(false);
  const [lightCheck,setLightCheck] = useState(false);
  return (
    <ThemedView style={styles.container}>
      <ThemedText style={styles.headerText}>Posture Classification Data</ThemedText>
      <TextInput
        style={styles.input}
        placeholder="Type in Trial's Unique ID Here!"
        onChangeText={newText => setText(newText)}
        value={text}
      />
      
      <Text> style = {styles.headerText} Select sensors to track </Text>
      
      <CheckBox
        style={styles.checkBoxes}
        title = "Camera"
        checked = {cameraCheck}
        onPress = {() => setCameraCheck(!cameraCheck)}
      />
    
      <CheckBox
        style={styles.checkBoxes}
        title = "Acoustic (Microphone)"
        checked = {micCheck}
        onPress = {() => setMicCheck(!micCheck)}
      />

      <CheckBox
        style={styles.checkBoxes}
        title = "Wifi"
        checked = {wifiCheck}
        onPress = {() => setWifiCheck(!wifiCheck)}
      />

      <CheckBox
        style={styles.checkBoxes}
        title = "Light"
        checked = {lightCheck}
        onPress = {() => setLightCheck(!lightCheck)}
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
    color: 'black',
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  checkBoxes: {
    borderRadius: 8,
    padding: 10,
  }
});
