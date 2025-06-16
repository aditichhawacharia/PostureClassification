import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    Image,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';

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
      const imageUri = result.assets[0].uri;
      setImage(imageUri);

      // 🔮 Placeholder: Save and Analyze
      // await saveImageToStorage(imageUri);
      // const postureData = await analyzePostureWithAI(imageUri);
      // await uploadToSpreadsheet(postureData);
    }
  };

  return (
    <View style={styles.wrapper}>
      <ThemedView style={styles.headerSection}>
        <ThemedText style={styles.headerText}>🧠 Data Collection</ThemedText>
        <Text style={styles.text}>Trial ID: {trialId}</Text>
        <Text style={styles.text}>Sensors: {sensors.join(', ')}</Text>
      </ThemedView>

      <View style={styles.bodySection}>
        <TouchableOpacity style={styles.photoButton} onPress={takePhoto}>
          <Text style={styles.photoButtonText}>📸 Take a Photo</Text>
        </TouchableOpacity>

        {image && (
          <Image source={{ uri: image }} style={styles.image} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
    justifyContent: 'center',
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 30,
  },
  headerText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 10,
  },
  text: {
    color: 'white',
    fontSize: 14,
  },
  bodySection: {
    alignItems: 'center',
    gap: 20,
  },
  photoButton: {
    backgroundColor: '#7C3AED',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 5,
    elevation: 6,
  },
  photoButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  image: {
    width: 250,
    height: 180,
    borderRadius: 12,
    marginTop: 10,
    borderWidth: 2,
    borderColor: '#7C3AED',
  },
});
