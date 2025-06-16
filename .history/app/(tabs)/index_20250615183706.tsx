import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Button, StyleSheet, Text, TextInput } from 'react-native';
import { CheckBox } from 'react-native-elements';

export default function HomeScreen(): JSX.Element {
  const navigation = useNavigation<any>();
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
                    
      <Text style = {styles.headerText} > Select sensors to track </Text>
                    
      <CheckBox
        title = "Camera"
        checked = {cameraCheck}
        onPress = {() => setCameraCheck(!cameraCheck)}
      />
                  
      <CheckBox
        title = "Acoustic (Microphone)"
        checked = {micCheck}
        onPress = {() => setMicCheck(!micCheck)}
      />
              
      <CheckBox
        title = "Wifi"
        checked = {wifiCheck}
        onPress = {() => setWifiCheck(!wifiCheck)}
      />
              
      <CheckBox
        title = "Light"
        checked = {lightCheck}
        onPress = {() => setLightCheck(!lightCheck)}
      />
    <Button title="submit" onPress={() => {
      const SelectedSensors = [];
      if (lightCheck) SelectedSensors.push('Light');
      if (wifiCheck) SelectedSensors.push('Wifi');
      if (micCheck) SelectedSensors.push('Acoustic');
      if (cameraCheck) SelectedSensors.push('Camera');
      navigation.navigate("DataCollection", {
        trialId: text,
        sensors: SelectedSensors
      })
    }}></Button>
    </ThemedView>
  );
}

function DataCollection(): JSX.Element {
  const route = useRoute<any>();
  const { trialId, sensors } = route.params;
 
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
    textAlign:'center',
    gap: 12,
  },
  headerText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  input: {
    height: 40,
    borderColor: 'white',
    borderWidth: 3,
    color: 'black',
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  text: {
    color: 'white',
  },
});