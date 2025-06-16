import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import { Alert, Button, Image, StyleSheet, Text, View } from 'react-native';

export default function DataCollection(): JSX.Element {
  const route = useRoute<any>();
  const { trialId, sensors } = route.params;
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to take a photo.');
      }
    })();
  }, []);

  const takePhoto = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  return (
    <>
      <ThemedView style={styles.container}>
        <ThemedText style={styles.headerText}>Data Collection Page</ThemedText>
        <Text style={styles.text}>Trial ID: {trialId}</Text>
        <Text style={styles.text}>Selected Sensors: {sensors.join(', ')}</Text>
      </ThemedView>

      <View style={styles.container}>
        <Button title="Take a Photo" onPress={takePhoto} />
        {image && <Image source={{ uri: image }} style={styles.image} />}
      </View>
    </>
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
  image: {
    width: 200,
    height: 150,
    borderRadius: 10,
    marginTop: 10,
  },
});
