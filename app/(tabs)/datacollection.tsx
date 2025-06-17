import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Video } from 'expo-av';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

export default function DataCollection(): JSX.Element {
  const route = useRoute<any>();
  const { trialId, sensors } = route.params;
  const [video, setVideo] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [postureVerdict, setPostureVerdict] = useState<'Good' | 'Bad' | null>(null);
  const [videoCount, setVideoCount] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to record video.');
      }
    })();
  }, []);

  const analyzePosture = async (videoUri: string) => {
    setIsAnalyzing(true);
    
    try {
      // AI Video Analysis Placeholder - Analyze video frames for posture patterns
      console.log('Analyzing video:', videoUri);
      
      // Simulate analysis time for video processing
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Mock verdict for demo - replace with actual AI analysis
      const mockVerdict = Math.random() > 0.5 ? 'Good' : 'Bad';
      setPostureVerdict(mockVerdict);
      
    } catch (error) {
      Alert.alert('Analysis Error', "Video doesn't have clear posture indication, failed");
      console.error('Posture analysis error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startCountdown = () => {
    setCountdown(3);

    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev === 1) {
          clearInterval(interval);
          setCountdown(null);
          recordVideo();
          return null;
        }
        return prev! - 1;
      });
    }, 1000);
  };

  const recordVideo = async () => {
    try {
      setIsRecording(true);
      setRecordingDuration(0);
      
      // Start duration counter
      const durationInterval = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 0.8,
        videoMaxDuration: 30, // 30 second max duration
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      });

      clearInterval(durationInterval);
      setIsRecording(false);

      if (!result.canceled) {
        const videoUri = result.assets[0].uri;
        setVideo(videoUri);
        setPostureVerdict(null); 
        setVideoCount(prev => prev + 1);
        await analyzePosture(videoUri);
      }
    } catch (error) {
      setIsRecording(false);
      Alert.alert('Camera Error', 'Failed to record video. Please try again.');
      console.error('Camera error:', error);
    }
  };

  const retakeVideo = () => {
    setVideo(null);
    setPostureVerdict(null);
    setRecordingDuration(0);
    recordVideo();
  };

  const saveAndContinue = () => {
    const dataPoint = {
      trialId,
      timestamp: new Date().toISOString(),
      videoUri: video,
      sensors,
      verdict: postureVerdict,
      videoNumber: videoCount,
      duration: recordingDuration
    };
    
    console.log('Saving data point:', dataPoint);
    setVideo(null);
    setPostureVerdict(null);
    setRecordingDuration(0);
    
    Alert.alert('Saved!', 'Video and analysis saved successfully.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <ThemedView style={styles.headerSection}>
        <ThemedText style={styles.headerText}>Posture Data Collection</ThemedText>
        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>Trial ID: {trialId}</Text>
          <Text style={styles.infoText}>Sensors: {sensors.join(', ')}</Text>
          <Text style={styles.infoText}>Videos Recorded: {videoCount}</Text>
        </View>
      </ThemedView>

      <View style={styles.bodySection}>
        {sensors.includes("Camera") && !video ? (
          <View style={styles.captureSection}>
            <View style={styles.instructionContainer}>
              <Text style={styles.instructionText}>
                Position yourself in front of the camera
              </Text>
              <Text style={styles.instructionSubtext}>
                Sit in your normal posture. Video will record for up to 30 seconds to capture your natural movement patterns.
              </Text>
            </View>
            
            {isRecording && (
              <View style={styles.recordingIndicator}>
                <View style={styles.recordingDot} />
                <Text style={styles.recordingText}>Recording... {recordingDuration}s</Text>
              </View>
            )}
            
            {countdown !== null && (
              <Text style={styles.countdownText}>
                {countdown}
              </Text>
            )}
            
            <TouchableOpacity 
              style={[styles.recordButton, isRecording && styles.recordingButton]} 
              onPress={startCountdown}
              disabled={isRecording}
            >
              <Text style={styles.recordButtonText}>
                {isRecording ? 'Recording...' : 'Record Posture Video'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : sensors.includes("Camera") && video ? (
          <View style={styles.reviewSection}>
            <Video
              source={{ uri: video }}
              style={styles.video}
              useNativeControls
              resizeMode="contain"
              shouldPlay={false}
            />
            
            <Text style={styles.videoDuration}>
              Duration: {recordingDuration} seconds
            </Text>
            
            {isAnalyzing ? (
              <View style={styles.analysisContainer}>
                <ActivityIndicator size="large" color="#7C3AED" />
                <Text style={styles.analysisText}>Analyzing posture patterns...</Text>
                <Text style={styles.analysisSubtext}>Processing video frames</Text>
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
                <Text style={styles.verdictSubtext}>
                  Based on movement and position analysis
                </Text>
              </View>
            ) : null}
            
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.retakeButton} onPress={retakeVideo}>
                <Text style={styles.retakeButtonText}>Retake</Text>
              </TouchableOpacity>
              
              {postureVerdict && (
                <TouchableOpacity style={styles.saveButton} onPress={saveAndContinue}>
                  <Text style={styles.saveButtonText}>Save & Continue</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : null}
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
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'white',
  },
  recordingText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  countdownText: {
    fontSize: 40,
    color: 'white',
    fontWeight: 'bold',
  },
  recordButton: {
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
  recordingButton: {
    backgroundColor: '#EF4444',
  },
  recordButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  reviewSection: {
    alignItems: 'center',
    gap: 20,
  },
  video: {
    width: 280,
    height: 350,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#7C3AED',
  },
  videoDuration: {
    color: '#A3A3A3',
    fontSize: 14,
    fontStyle: 'italic',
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
  analysisSubtext: {
    color: '#6B7280',
    fontSize: 14,
  },
  verdictContainer: {
    alignItems: 'center',
    gap: 8,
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
  verdictSubtext: {
    color: '#A3A3A3',
    fontSize: 12,
    textAlign: 'center',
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