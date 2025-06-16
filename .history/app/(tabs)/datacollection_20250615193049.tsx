import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';

export default function DataCollection(): JSX.Element {
  const route = useRoute<any>();
  const { trialId, sensors } = route.params;
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [postureVerdict, setPostureVerdict] = useState<'Good' | 'Bad' | null>(null);
  const [photoCount, setPhotoCount] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isCountingDown, setIsCountingDown] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to take a photo.');
      }
    })();
  }, []);

  const analyzePosture = async (imageUri: string) => {
    setIsAnalyzing(true);
    
    try {
      // TODO: Add your AI API integration here
      // const response = await fetch('your-ai-api-endpoint', {
      //   method: 'POST',
      //   body: formData,
      //   headers: { ... }
      // });
      // const result = await response.json();
      // setPostureVerdict(result.verdict);
      
      // Placeholder for now
      console.log('Analyzing image:', imageUri);
      
    } catch (error) {
      Alert.alert('Analysis Error', 'Failed to analyze posture. Please try again.');
      console.error('Posture analysis error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startCountdown = () => {
    setIsCountingDown(true);
    setCountdown(3);
    
    const countdownInterval = setInterval(() => {
      setCountdown(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(countdownInterval);
          setIsCountingDown(false);
          setCountdown(null);
          capturePhoto();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const capturePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [3, 4], // Portrait orientation for posture
        quality: 0.8,
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
      });

      if (!result.canceled) {
        const imageUri = result.assets[0].uri;
        setImage(imageUri);
        setPostureVerdict(null); // Reset previous verdict
        setPhotoCount(prev => prev + 1);
        
        // Trigger posture analysis
        await analyzePosture(imageUri);
      }
    } catch (error) {
      Alert.alert('Camera Error', 'Failed to take photo. Please try again.');
      console.error('Camera error:', error);
      setIsCountingDown(false);
      setCountdown(null);
    }
  };

  const retakePhoto = () => {
    setImage(null);
    setPostureVerdict(null);
    retakePhoto();
  };

  const saveAndContinue = () => {
    // TODO: Save the data point
    const dataPoint = {
      trialId,
      timestamp: new Date().toISOString(),
      imageUri: image,
      sensors,
      verdict: postureVerdict,
      photoNumber: photoCount
    };
    
    console.log('Saving data point:', dataPoint);
    
    // Reset for next photo
    setImage(null);
    setPostureVerdict(null);
    
    Alert.alert('Saved!', 'Photo and analysis saved successfully.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <ThemedView style={styles.headerSection}>
        <ThemedText style={styles.headerText}>Posture Data Collection</ThemedText>
        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>Trial ID: {trialId}</Text>
          <Text style={styles.infoText}>Sensors: {sensors.join(', ')}</Text>
          <Text style={styles.infoText}>Photos Taken: {photoCount}</Text>
        </View>
      </ThemedView>

      <View style={styles.bodySection}>
        {!image ? (
          <View style={styles.captureSection}>
            <View style={styles.instructionContainer}>
              <Text style={styles.instructionText}>
                📋 Position yourself in front of the camera
              </Text>
              <Text style={styles.instructionSubtext}>
                Stand naturally, ensure good lighting, and keep your full torso visible
              </Text>
            </View>
            
            <TouchableOpacity style={styles.photoButton} onPress={retakePhoto}>
              <Text style={styles.photoButtonText}>📸 Capture Posture</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.reviewSection}>
            <Image source={{ uri: image }} style={styles.image} />
            
            {isAnalyzing ? (
              <View style={styles.analysisContainer}>
                <ActivityIndicator size="large" color="#7C3AED" />
                <Text style={styles.analysisText}>Analyzing posture...</Text>
              </View>
            ) : postureVerdict ? (
              <View style={styles.verdictContainer}>
                <View style={[
                  styles.verdictBadge,
                  { backgroundColor: postureVerdict === 'Good' ? '#10B981' : '#EF4444' }
                ]}>
                  <Text style={styles.verdictText}>
                    {postureVerdict === 'Good' ? '✅' : '❌'} {postureVerdict} Posture
                  </Text>
                </View>
              </View>
            ) : null}
            
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.retakeButton} onPress={retakePhoto}>
                <Text style={styles.retakeButtonText}>🔄 Retake</Text>
              </TouchableOpacity>
              
              {postureVerdict && (
                <TouchableOpacity style={styles.saveButton} onPress={saveAndContinue}>
                  <Text style={styles.saveButtonText}>💾 Save & Continue</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  contentContainer: {
    padding: 20,
    minHeight: '100%',
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 30,
    paddingVertical: 20,
  },
  headerText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 15,
  },
  infoContainer: {
    backgroundColor: '#1F1F1F',
    padding: 15,
    borderRadius: 12,
    width: '100%',
  },
  infoText: {
    color: '#E5E5E5',
    fontSize: 14,
    marginBottom: 5,
  },
  bodySection: {
    flex: 1,
    justifyContent: 'center',
  },
  captureSection: {
    alignItems: 'center',
    gap: 30,
  },
  instructionContainer: {
    backgroundColor: '#1F1F1F',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  instructionText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  instructionSubtext: {
    color: '#A3A3A3',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  photoButton: {
    backgroundColor: '#7C3AED',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    shadowColor: '#7C3AED',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 8,
  },
  photoButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  reviewSection: {
    alignItems: 'center',
    gap: 20,
  },
  image: {
    width: 280,
    height: 350,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#7C3AED',
  },
  analysisContainer: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 20,
  },
  analysisText: {
    color: '#A3A3A3',
    fontSize: 16,
  },
  verdictContainer: {
    alignItems: 'center',
  },
  verdictBadge: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  verdictText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 15,
    marginTop: 10,
  },
  retakeButton: {
    backgroundColor: '#6B7280',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  retakeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#10B981',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});