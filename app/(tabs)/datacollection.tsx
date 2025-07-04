import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { RouteProp, useRoute } from '@react-navigation/native';
import { decode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { supabase } from '../../lib/supabase';
import AudioCapture from '../audiocapture';

interface RouteParams {
  trialId: string;
  sensors: string[];
  researcherId: string;
}

type RootStackParamList = {
  DataCollection: RouteParams;
};

type DataCollectionRouteProp = RouteProp<RootStackParamList, 'DataCollection'>;

// Separated detailed posture labels (without overall_posture)
interface DetailedPostureLabels {
  hunched_shoulders: 0 | 1 | 0.5; // 0 = bad, 1 = good, 0.5 = don't know
  forward_neck: 0 | 1 | 0.5;
  straight_back: 0 | 1 | 0.5;
  looking_down: 0 | 1 | 0.5;
  looking_up: 0 | 1 | 0.5;
  head_tilt: 0 | 1 | 0.5;
  rounded_shoulders: 0 | 1 | 0.5;
  slouching: 0 | 1 | 0.5;
}

interface DataPoint {
  id: string;
  trial_id: string;
  timestamp: string;
  researcher_id: string;
  sensor_type: string;
  filename: string;
  file_url: string;
  overall_posture: 0 | 1 | 0.5; // Separate field for overall posture
  detailed_posture_labels: DetailedPostureLabels; // Detailed labels in separate object
  confidence: number;
  photo_number?: number;
  device_info: { platform: string };
  created_at: string;
}

interface DatabaseDataPoint {
  sensor_type: string;
  overall_posture: 0 | 1 | 0.5;
  detailed_posture_labels: DetailedPostureLabels;
  confidence: number;
  created_at: string;
}

// Updated categories without overall_posture
const postureCategories = [
  { key: 'hunched_shoulders', label: 'Hunched Shoulders', icon: '🤷' },
  { key: 'forward_neck', label: 'Forward Neck', icon: '🦢' },
  { key: 'straight_back', label: 'Straight Back', icon: '📏' },
  { key: 'looking_down', label: 'Looking Down', icon: '👇' },
  { key: 'looking_up', label: 'Looking Up', icon: '👆' },
  { key: 'head_tilt', label: 'Head Tilt', icon: '🔄' },
  { key: 'rounded_shoulders', label: 'Rounded Shoulders', icon: '🔄' },
  { key: 'slouching', label: 'Slouching', icon: '💺' },
] as const;

export default function DataCollection(): JSX.Element {
  const route = useRoute<DataCollectionRouteProp>();
  const { trialId, sensors, researcherId } = route.params;
  const [photo, setPhoto] = useState<string | null>(null);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  
  // Separate state for overall posture
  const [overallPosture, setOverallPosture] = useState<0 | 1 | 0.5>(0.5);
  
  // Separate state for detailed posture labels
  const [detailedPostureLabels, setDetailedPostureLabels] = useState<DetailedPostureLabels>({
    hunched_shoulders: 0.5,
    forward_neck: 0.5,
    straight_back: 0.5,
    looking_down: 0.5,
    looking_up: 0.5,
    head_tilt: 0.5,
    rounded_shoulders: 0.5,
    slouching: 0.5,
  });
  
  const [confidenceScore, setConfidenceScore] = useState<number>(5);
  const [photoCount, setPhotoCount] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to take photos.');
      }
    })();
  }, []);

  const startCountdown = () => {
    setCountdown(3);
    setIsCapturing(true);

    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev === 1) {
          clearInterval(interval);
          setCountdown(null);
          takePhoto();
          return null;
        }
        return prev! - 1;
      });
    }, 1000);
  };

  const takePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        aspect: [3, 4],
      });

      setIsCapturing(false);

      if (!result.canceled) {
        const photoUri = result.assets[0].uri;
        setPhoto(photoUri);
        resetLabels();
        setPhotoCount(prev => prev + 1);
      } else {
        setIsCapturing(false);
      }
    } catch (error) {
      setIsCapturing(false);
      Alert.alert('Camera Error', 'Failed to take photo. Please try again.');
      console.error('Camera error:', error);
    }
  };

  const resetLabels = () => {
    setOverallPosture(0.5);
    setDetailedPostureLabels({
      hunched_shoulders: 0.5,
      forward_neck: 0.5,
      straight_back: 0.5,
      looking_down: 0.5,
      looking_up: 0.5,
      head_tilt: 0.5,
      rounded_shoulders: 0.5,
      slouching: 0.5,
    });
  };

  const retakePhoto = () => {
    setPhoto(null);
    resetLabels();
    startCountdown();
  };

  const updateDetailedPostureLabel = (key: keyof DetailedPostureLabels, value: 0 | 1 | 0.5) => {
    setDetailedPostureLabels(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const uploadImageFile = async (imageUri: string, filename: string): Promise<string> => {
    try {
      console.log('Starting image upload process...');
      console.log('Image URI:', imageUri);
      console.log('Filename:', filename);

      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      console.log('Base64 length:', base64.length);

      const arrayBuffer = decode(base64);
      
      console.log('ArrayBuffer size:', arrayBuffer.byteLength);

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('posture-images')
        .upload(filename, arrayBuffer, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      console.log('Upload data:', uploadData);

      const { data: { publicUrl } } = supabase.storage
        .from('posture-images')
        .getPublicUrl(filename);

      console.log('Upload successful, public URL:', publicUrl);
      return publicUrl;
      
    } catch (error) {
      console.error('Image upload error:', error);
      throw error;
    }
  };

  const saveDataPoint = async () => {
    if (overallPosture === 0.5) {
      Alert.alert('Missing Overall Posture', 'Please set the overall posture label before saving.');
      return;
    }

    setIsSaving(true);
    setIsUploading(true);

    try {
      const timestamp = new Date().toISOString();
      const filename = `posture_${trialId}_${photoCount}_${Date.now()}.jpg`;
      
      console.log('Starting image upload process...');
      
      const fileUrl = await uploadImageFile(photo!, filename);
      
      const dataPoint: DataPoint = {
        id: `${trialId}_${photoCount}_${Date.now()}`,
        trial_id: trialId,
        timestamp,
        researcher_id: researcherId,
        sensor_type: 'Camera',
        filename,
        file_url: fileUrl,
        overall_posture: overallPosture, // Separate field
        detailed_posture_labels: detailedPostureLabels, // Separate object
        confidence: confidenceScore,
        photo_number: photoCount,
        device_info: { platform: 'mobile' },
        created_at: timestamp
      };

      console.log('Saving to database:', {
        trial_id: dataPoint.trial_id,
        sensor_type: dataPoint.sensor_type,
        overall_posture: dataPoint.overall_posture,
        detailed_posture_labels: dataPoint.detailed_posture_labels,
        file_url: dataPoint.file_url
      });

      const { error: dbError } = await supabase
        .from('posture_data')
        .insert([dataPoint]);

      if (dbError) {
        console.error('Database error:', dbError);
        throw new Error(`Database save failed: ${dbError.message}`);
      }

      setSavedCount(prev => prev + 1);
      
      Alert.alert(
        'Saved Successfully!', 
        `Image uploaded and data saved!\n\nOverall Posture: ${overallPosture}\nConfidence: ${confidenceScore}/10\nFile: ${filename}\n\nTotal saved: ${savedCount + 1}`,
        [
          {
            text: 'View Data',
            onPress: () => showDataSummary()
          },
          {
            text: 'Take Another',
            onPress: () => {
              setPhoto(null);
              resetLabels();
            }
          }
        ]
      );
      
    } catch (error) {
      console.error('Save error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      Alert.alert('Save Error', `Failed to save data: ${errorMessage}\n\nPlease check your internet connection and try again.`);
    } finally {
      setIsSaving(false);
      setIsUploading(false);
    }
  };

  const uploadAudioFile = async (audioUri: string, filename: string): Promise<string> => {
    try {
      console.log('Starting audio upload process...');
      console.log('Audio URI:', audioUri);
      console.log('Filename:', filename);

      const base64 = await FileSystem.readAsStringAsync(audioUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      console.log('Audio base64 length:', base64.length);

      const arrayBuffer = decode(base64);
      
      console.log('Audio ArrayBuffer size:', arrayBuffer.byteLength);

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('posture-audio')
        .upload(filename, arrayBuffer, {
          contentType: 'audio/m4a',
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.error('Audio upload error:', uploadError);
        throw new Error(`Audio upload failed: ${uploadError.message}`);
      }

      console.log('Audio upload data:', uploadData);

      const { data: { publicUrl } } = supabase.storage
        .from('posture-audio')
        .getPublicUrl(filename);

      console.log('Audio upload successful, public URL:', publicUrl);
      return publicUrl;
      
    } catch (error) {
      console.error('Audio upload error:', error);
      throw error;
    }
  };

  const saveAudioDataPoint = async () => {
    if (overallPosture === 0.5 || !audioUri) {
      Alert.alert('Missing Data', 'Please set the overall posture label and ensure audio is recorded.');
      return;
    }

    setIsSaving(true);
    setIsUploading(true);

    try {
      const timestamp = new Date().toISOString();
      const filename = `audio_${trialId}_${Date.now()}.m4a`;

      console.log('Starting audio upload process...');
      
      const fileUrl = await uploadAudioFile(audioUri, filename);

      const dataPoint: DataPoint = {
        id: `${trialId}_audio_${Date.now()}`,
        trial_id: trialId,
        timestamp,
        researcher_id: researcherId,
        sensor_type: 'Acoustic',
        filename,
        file_url: fileUrl,
        overall_posture: overallPosture, // Separate field
        detailed_posture_labels: detailedPostureLabels, // Separate object
        confidence: confidenceScore,
        device_info: { platform: 'mobile' },
        created_at: timestamp
      };

      console.log('Saving audio to database:', {
        trial_id: dataPoint.trial_id,
        sensor_type: dataPoint.sensor_type,
        overall_posture: dataPoint.overall_posture,
        detailed_posture_labels: dataPoint.detailed_posture_labels,
        file_url: dataPoint.file_url
      });

      const { error: dbError } = await supabase
        .from('posture_data')
        .insert([dataPoint]);

      if (dbError) {
        console.error('Database error:', dbError);
        throw new Error(`Database save failed: ${dbError.message}`);
      }

      setSavedCount(prev => prev + 1);
      Alert.alert('Audio Saved!', `Audio uploaded and data saved!\nFile: ${filename}`);
      
      setAudioUri(null);
      resetLabels();
    } catch (error) {
      console.error('Error saving audio:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      Alert.alert('Error', `Failed to save audio data: ${errorMessage}\n\nPlease check your internet connection and try again.`);
    } finally {
      setIsSaving(false);
      setIsUploading(false);
    }
  };

  const showDataSummary = async () => {
    try {
      const { data, error } = await supabase
        .from('posture_data')
        .select('sensor_type, overall_posture, detailed_posture_labels, confidence, created_at, file_url')
        .eq('trial_id', trialId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        throw error;
      }

      const summary = data.map((item: DatabaseDataPoint & { file_url: string }) => 
        `• ${item.sensor_type}: Overall=${item.overall_posture} (${item.confidence}/10)`
      ).join('\n');
      
      Alert.alert(
        'Recent Data Points',
        `Trial: ${trialId}\nTotal Saved: ${data.length}\n\nRecent entries:\n${summary}`,
        [
          {
            text: 'Test Image URL',
            onPress: () => {
              if (data.length > 0 && data[0].file_url) {
                Alert.alert('Latest Image URL', data[0].file_url);
              }
            }
          },
          {
            text: 'Export All Data',
            onPress: () => exportTrialData()
          },
          { text: 'OK' }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Could not fetch data summary');
      console.error('Summary error:', error);
    }
  };

  const exportTrialData = async () => {
    try {
      const { data, error } = await supabase
        .from('posture_data')
        .select('*')
        .eq('trial_id', trialId)
        .order('created_at', { ascending: true });

      if (error) {
        throw error;
      }

      const exportSummary = {
        export_date: new Date().toISOString(),
        trial_id: trialId,
        researcher_id: researcherId,
        total_data_points: data.length,
        sensor_breakdown: {
          camera: data.filter((d: DataPoint) => d.sensor_type === 'Camera').length,
          acoustic: data.filter((d: DataPoint) => d.sensor_type === 'Acoustic').length,
        },
        posture_breakdown: {
          good_overall: data.filter((d: DataPoint) => d.overall_posture === 1).length,
          bad_overall: data.filter((d: DataPoint) => d.overall_posture === 0).length,
          unknown_overall: data.filter((d: DataPoint) => d.overall_posture === 0.5).length,
        },
        data_points: data
      };
      
      Alert.alert(
        'Export Summary',
        `✅ Data is stored in cloud database!\n\n` +
        `📊 Trial: ${trialId}\n` +
        `📷 Camera samples: ${exportSummary.sensor_breakdown.camera}\n` +
        `🎤 Audio samples: ${exportSummary.sensor_breakdown.acoustic}\n` +
        `✅ Good posture: ${exportSummary.posture_breakdown.good_overall}\n` +
        `❌ Bad posture: ${exportSummary.posture_breakdown.bad_overall}\n` +
        `❓ Unknown: ${exportSummary.posture_breakdown.unknown_overall}\n\n` +
        `All files with URLs are ready for ML training!`,
        [
          {
            text: 'Test Image Access',
            onPress: () => {
              const cameraData = data.filter(d => d.sensor_type === 'Camera');
              if (cameraData.length > 0) {
                Alert.alert('Test Image URL', `Copy this URL to test:\n\n${cameraData[0].file_url}`);
              }
            }
          },
          { text: 'Great!' }
        ]
      );
      
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Export Error', 'Failed to export data summary');
    }
  };

  const renderOverallPostureSelector = () => (
    <View style={styles.overallPostureContainer}>
      <Text style={styles.overallPostureTitle}>🎯 Overall Posture Assessment (Required)</Text>
      <View style={styles.overallPostureButtons}>
        <TouchableOpacity
          style={[
            styles.overallPostureButton,
            styles.badPostureButton,
            overallPosture === 0 && styles.selectedOverallButton
          ]}
          onPress={() => setOverallPosture(0)}
        >
          <Text style={styles.overallPostureButtonText}>❌ Bad</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.overallPostureButton,
            styles.unknownPostureButton,
            overallPosture === 0.5 && styles.selectedOverallButton
          ]}
          onPress={() => setOverallPosture(0.5)}
        >
          <Text style={styles.overallPostureButtonText}>❓ Unknown</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.overallPostureButton,
            styles.goodPostureButton,
            overallPosture === 1 && styles.selectedOverallButton
          ]}
          onPress={() => setOverallPosture(1)}
        >
          <Text style={styles.overallPostureButtonText}>✅ Good</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderDetailedPostureLabeling = () => (
    <View style={styles.labelingContainer}>
      <Text style={styles.labelingTitle}>🔍 Detailed Posture Analysis (Optional)</Text>
      
      <ScrollView style={styles.labelsScrollView} showsVerticalScrollIndicator={false}>
        {postureCategories.map((category) => (
          <View key={category.key} style={styles.labelRow}>
            <Text style={styles.labelText}>
              {category.icon} {category.label}
            </Text>
            <View style={styles.labelButtons}>
              <TouchableOpacity
                style={[
                  styles.labelButton,
                  styles.badLabelButton,
                  detailedPostureLabels[category.key] === 0 && styles.selectedLabelButton
                ]}
                onPress={() => updateDetailedPostureLabel(category.key, 0)}
              >
                <Text style={styles.labelButtonText}>❌</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.labelButton,
                  styles.unknownLabelButton,
                  detailedPostureLabels[category.key] === 0.5 && styles.selectedLabelButton
                ]}
                onPress={() => updateDetailedPostureLabel(category.key, 0.5)}
              >
                <Text style={styles.labelButtonText}>❓</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.labelButton,
                  styles.goodLabelButton,
                  detailedPostureLabels[category.key] === 1 && styles.selectedLabelButton
                ]}
                onPress={() => updateDetailedPostureLabel(category.key, 1)}
              >
                <Text style={styles.labelButtonText}>✅</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.confidenceContainer}>
        <Text style={styles.confidenceLabel}>
          Confidence Level: {confidenceScore}/10
        </Text>
        <View style={styles.confidenceSlider}>
          {[...Array(10)].map((_, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.confidenceDot,
                i < confidenceScore && styles.activeDot
              ]}
              onPress={() => setConfidenceScore(i + 1)}
            />
          ))}
        </View>
        <Text style={styles.confidenceHint}>
          How confident are you in your labeling?
        </Text>
      </View>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <ThemedView style={styles.headerSection}>
        <ThemedText style={styles.headerText}>Posture Data Collection</ThemedText>
        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>Trial ID: {trialId}</Text>
          <Text style={styles.infoText}>Researcher: {researcherId}</Text>
          <Text style={styles.infoText}>Sensors: {sensors.join(', ')}</Text>
          <Text style={styles.infoText}>Photos Collected: {photoCount}</Text>
          <Text style={styles.infoText}>☁️ Cloud Saved: {savedCount}</Text>
          {savedCount > 0 && (
            <TouchableOpacity 
              style={styles.viewFilesButton} 
              onPress={showDataSummary}
            >
              <Text style={styles.viewFilesText}>📊 View Data Summary ({savedCount})</Text>
            </TouchableOpacity>
          )}
        </View>
      </ThemedView>

      {isUploading && (
        <View style={styles.uploadingContainer}>
          <Text style={styles.uploadingText}>☁️ Uploading to cloud...</Text>
        </View>
      )}

      {sensors.includes("Camera") && !photo ? (
        <View style={styles.captureSection}>
          <View style={styles.instructionContainer}>
            <Text style={styles.instructionText}>
              Position yourself in front of the camera
            </Text>
            <Text style={styles.instructionSubtext}>
              Sit in your normal posture. Photo will be taken automatically after countdown.
            </Text>
          </View>
          
          {countdown !== null && (
            <View style={styles.countdownContainer}>
              <Text style={styles.countdownText}>{countdown}</Text>
              <Text style={styles.countdownSubtext}>Get ready...</Text>
            </View>
          )}
          
          <TouchableOpacity 
            style={[styles.captureButton, isCapturing && styles.capturingButton]} 
            onPress={startCountdown}
            disabled={isCapturing}
          >
            <Text style={styles.captureButtonText}>
              {isCapturing ? 'Capturing...' : 'Take Posture Photo'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : sensors.includes("Camera") && photo ? (
        <View style={styles.reviewSection}>
          <Image
            source={{ uri: photo }}
            style={styles.photo}
            resizeMode="contain"
          />

          {renderOverallPostureSelector()}
          {renderDetailedPostureLabeling()}
          
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.retakeButton} onPress={retakePhoto}>
              <Text style={styles.retakeButtonText}>Retake</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.saveButton, (overallPosture === 0.5 || isSaving) && styles.disabledButton]} 
              onPress={saveDataPoint}
              disabled={overallPosture === 0.5 || isSaving}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? 'Uploading...' : 'Save to Cloud'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {sensors.includes("Acoustic") && (
        <View style={{ marginVertical: 20, paddingHorizontal: 16 }}>
          <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold', marginBottom: 10 }}>
            Acoustic (Microphone) Recording
          </Text>
          <AudioCapture onAudioRecorded={uri => setAudioUri(uri)} />
          {audioUri && (
            <View style={{ marginTop: 20 }}>
              {renderOverallPostureSelector()}
              {renderDetailedPostureLabeling()}

              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={styles.retakeButton}
                  onPress={() => {
                    setAudioUri(null);
                    resetLabels();
                  }}
                >
                  <Text style={styles.retakeButtonText}>Retake</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    (overallPosture === 0.5 || isSaving) && styles.disabledButton
                  ]}
                  onPress={saveAudioDataPoint}
                  disabled={overallPosture === 0.5 || isSaving}
                >
                  <Text style={styles.saveButtonText}>
                    {isSaving ? 'Uploading...' : 'Save to Cloud'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  contentContainer: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 100,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 20,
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
  uploadingContainer: {
    backgroundColor: '#7C3AED',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  uploadingText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
  },
  captureSection: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  instructionContainer: {
    backgroundColor: '#1F1F1F',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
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
  countdownContainer: {
    alignItems: 'center',
    marginBottom: 8, // replacing gap
  },
  countdownText: {
    fontSize: 60,
    color: '#7C3AED',
    fontWeight: 'bold',
  },
  countdownSubtext: {
    color: '#A3A3A3',
    fontSize: 16,
    fontWeight: '500',
  },
  captureButton: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    minWidth: 200,
  },
  capturingButton: {
    backgroundColor: '#5B21B6',
    opacity: 0.7,
  },
  captureButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  reviewSection: {
    marginVertical: 20, // replacing gap
  },
  photo: {
    width: '100%',
    height: 400,
    borderRadius: 12,
    backgroundColor: '#1F1F1F',
  },
  overallPostureContainer: {
    backgroundColor: '#1F1F1F',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  overallPostureTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  overallPostureButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overallPostureButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    marginHorizontal: 6, // simulate gap
  },
  selectedOverallButton: {
    borderColor: '#7C3AED',
    backgroundColor: '#7C3AED20',
  },
  badPostureButton: {
    backgroundColor: '#DC262620',
  },
  unknownPostureButton: {
    backgroundColor: '#F59E0B20',
  },
  goodPostureButton: {
    backgroundColor: '#10B98120',
  },
  overallPostureButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  labelingContainer: {
    backgroundColor: '#1F1F1F',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  labelingTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  labelsScrollView: {
    maxHeight: 300,
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  labelText: {
    color: '#E5E5E5',
    fontSize: 14,
    flex: 1,
  },
  labelButtons: {
    flexDirection: 'row',
  },
  labelButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    marginHorizontal: 4,
  },
  selectedLabelButton: {
    borderColor: '#7C3AED',
    backgroundColor: '#7C3AED20',
  },
  badLabelButton: {
    backgroundColor: '#DC262620',
  },
  unknownLabelButton: {
    backgroundColor: '#F59E0B20',
  },
  goodLabelButton: {
    backgroundColor: '#10B98120',
  },
  labelButtonText: {
    fontSize: 12,
  },
  confidenceContainer: {
    alignItems: 'center',
    marginTop: 16,
  },
  confidenceLabel: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  confidenceSlider: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  confidenceDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#333',
    borderWidth: 1,
    borderColor: '#666',
    marginHorizontal: 4,
  },
  activeDot: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  confidenceHint: {
    color: '#A3A3A3',
    fontSize: 12,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    marginTop: 16,
  },
  retakeButton: {
    flex: 1,
    backgroundColor: '#374151',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 6,
  },
  retakeButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    flex: 2,
    backgroundColor: '#7C3AED',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginLeft: 6,
  },
  disabledButton: {
    backgroundColor: '#666',
    opacity: 0.5,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  viewFilesButton: {
    backgroundColor: '#7C3AED20',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 8,
    alignItems: 'center',
  },
  viewFilesText: {
    color: '#7C3AED',
    fontSize: 12,
    fontWeight: '500',
  },
});
