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
    TextInput,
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

interface DataPoint {
  id: string;
  trial_id: string;
  timestamp: string;
  researcher_id: string;
  sensor_type: string;
  filename: string;
  file_url: string;
  label: string;
  confidence: number;
  notes: string;
  photo_number?: number;
  device_info: { platform: string };
  created_at: string;
}

interface DatabaseDataPoint {
  sensor_type: string;
  label: string;
  confidence: number;
  created_at: string;
}

export default function DataCollection(): JSX.Element {
  const route = useRoute<DataCollectionRouteProp>();
  const { trialId, sensors, researcherId } = route.params;
  const [photo, setPhoto] = useState<string | null>(null);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [manualVerdict, setManualVerdict] = useState<'Good' | 'Bad' | null>(null);
  const [confidenceScore, setConfidenceScore] = useState<number>(5);
  const [postureNotes, setPostureNotes] = useState<string>('');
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
        setManualVerdict(null);
        setPostureNotes('');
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

  const retakePhoto = () => {
    setPhoto(null);
    setManualVerdict(null);
    setPostureNotes('');
    startCountdown();
  };

  const uploadImageFile = async (imageUri: string, filename: string): Promise<string> => {
    try {
      console.log('Starting image upload process...');
      console.log('Image URI:', imageUri);
      console.log('Filename:', filename);

      // Read the image file as base64
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      console.log('Base64 length:', base64.length);

      // Convert base64 to ArrayBuffer
      const arrayBuffer = decode(base64);
      
      console.log('ArrayBuffer size:', arrayBuffer.byteLength);

      // Upload the ArrayBuffer to Supabase Storage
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

      // Get public URL for the uploaded image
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
    if (!manualVerdict) {
      Alert.alert('Missing Label', 'Please select Good or Bad posture before saving.');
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
        label: manualVerdict,
        confidence: confidenceScore,
        notes: postureNotes,
        photo_number: photoCount,
        device_info: { platform: 'mobile' },
        created_at: timestamp
      };

      console.log('Saving to database:', {
        trial_id: dataPoint.trial_id,
        sensor_type: dataPoint.sensor_type,
        label: dataPoint.label,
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
        `Image uploaded and data saved!\n\nLabel: ${manualVerdict}\nConfidence: ${confidenceScore}/10\nFile: ${filename}\n\nTotal saved: ${savedCount + 1}`,
        [
          {
            text: 'View Data',
            onPress: () => showDataSummary()
          },
          {
            text: 'Take Another',
            onPress: () => {
              setPhoto(null);
              setManualVerdict(null);
              setPostureNotes('');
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
    if (!manualVerdict || !audioUri) {
      Alert.alert('Missing Label or Audio', 'Please label the posture and ensure audio is recorded.');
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
        label: manualVerdict,
        confidence: confidenceScore,
        notes: postureNotes,
        device_info: { platform: 'mobile' },
        created_at: timestamp
      };

      console.log('Saving audio to database:', {
        trial_id: dataPoint.trial_id,
        sensor_type: dataPoint.sensor_type,
        label: dataPoint.label,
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
      setManualVerdict(null);
      setPostureNotes('');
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
        .select('sensor_type, label, confidence, created_at, file_url')
        .eq('trial_id', trialId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        throw error;
      }

      const summary = data.map((item: DatabaseDataPoint & { file_url: string }) => 
        `• ${item.sensor_type}: ${item.label} (${item.confidence}/10)`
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
        label_breakdown: {
          good: data.filter((d: DataPoint) => d.label === 'Good').length,
          bad: data.filter((d: DataPoint) => d.label === 'Bad').length,
        },
        data_points: data
      };
      
      Alert.alert(
        'Export Summary',
        `✅ Data is stored in cloud database!\n\n` +
        `📊 Trial: ${trialId}\n` +
        `📷 Camera samples: ${exportSummary.sensor_breakdown.camera}\n` +
        `🎤 Audio samples: ${exportSummary.sensor_breakdown.acoustic}\n` +
        `✅ Good posture: ${exportSummary.label_breakdown.good}\n` +
        `❌ Bad posture: ${exportSummary.label_breakdown.bad}\n\n` +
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

  return (
    <ScrollView 
      style={styles.container} 
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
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

      <ScrollView 
        style={styles.bodySection}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Upload Status Indicator */}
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

            {/* Manual Labeling Section */}
            <View style={styles.labelingContainer}>
              <Text style={styles.labelingTitle}>🏷️ Manual Label (Required)</Text>
              
              <View style={styles.verdictButtons}>
                <TouchableOpacity
                  style={[
                    styles.verdictButton,
                    styles.goodButton,
                    manualVerdict === 'Good' && styles.selectedButton
                  ]}
                  onPress={() => setManualVerdict('Good')}
                >
                  <Text style={styles.verdictButtonText}>✅ Good Posture</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.verdictButton,
                    styles.badButton,
                    manualVerdict === 'Bad' && styles.selectedButton
                  ]}
                  onPress={() => setManualVerdict('Bad')}
                >
                  <Text style={styles.verdictButtonText}>❌ Bad Posture</Text>
                </TouchableOpacity>
              </View>

              {manualVerdict && (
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
                    How sure are you about this label?
                  </Text>
                </View>
              )}

              <TextInput
                style={styles.notesInput}
                placeholder="Optional notes about posture..."
                placeholderTextColor="#666"
                value={postureNotes}
                onChangeText={setPostureNotes}
                multiline
                numberOfLines={3}
              />
            </View>
            
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.retakeButton} onPress={retakePhoto}>
                <Text style={styles.retakeButtonText}>Retake</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.saveButton, (!manualVerdict || isSaving) && styles.disabledButton]} 
                onPress={saveDataPoint}
                disabled={!manualVerdict || isSaving}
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
                  <View style={styles.labelingContainer}>
                    <Text style={styles.labelingTitle}>🏷️ Manual Label for Audio (Required)</Text>

                    <View style={styles.verdictButtons}>
                      <TouchableOpacity
                        style={[
                          styles.verdictButton,
                          styles.goodButton,
                          manualVerdict === 'Good' && styles.selectedButton
                        ]}
                        onPress={() => setManualVerdict('Good')}
                      >
                        <Text style={styles.verdictButtonText}>✅ Good Posture</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.verdictButton,
                          styles.badButton,
                          manualVerdict === 'Bad' && styles.selectedButton
                        ]}
                        onPress={() => setManualVerdict('Bad')}
                      >
                        <Text style={styles.verdictButtonText}>❌ Bad Posture</Text>
                      </TouchableOpacity>
                    </View>

                    {manualVerdict && (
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
                          How sure are you about this label?
                        </Text>
                      </View>
                    )}

                    <TextInput
                      style={styles.notesInput}
                      placeholder="Optional notes about posture..."
                      placeholderTextColor="#666"
                      value={postureNotes}
                      onChangeText={setPostureNotes}
                      multiline
                      numberOfLines={3}
                    />
                  </View>

                  <View style={styles.actionButtons}>
                    <TouchableOpacity
                      style={styles.retakeButton}
                      onPress={() => {
                        setAudioUri(null);
                        setManualVerdict(null);
                        setPostureNotes('');
                      }}
                    >
                      <Text style={styles.retakeButtonText}>Retake</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.saveButton,
                        (!manualVerdict || isSaving) && styles.disabledButton
                      ]}
                      onPress={saveAudioDataPoint}
                      disabled={!manualVerdict || isSaving}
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
  bodySection: {
    flex: 1,
  },
  captureSection: {
    alignItems: 'center',
    gap: 30,
    paddingVertical: 20,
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
  countdownContainer: {
    alignItems: 'center',
    gap: 8,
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
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    shadowColor: '#7C3AED',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 8,
  },
  capturingButton: {
    backgroundColor: '#6B46C1',
    opacity: 0.7,
  },
  captureButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  reviewSection: {
    alignItems: 'center',
    gap: 20,
    paddingBottom: 40,
  },
  photo: {
    width: 280,
    height: 350,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#7C3AED',
  },
  labelingContainer: {
    backgroundColor: '#1F1F1F',
    padding: 16,
    borderRadius: 12,
    width: '100%',
  },
  labelingTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  verdictButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  verdictButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  goodButton: {
    backgroundColor: '#065F46',
  },
  badButton: {
    backgroundColor: '#7F1D1D',
  },
  selectedButton: {
    borderColor: '#7C3AED',
    shadowColor: '#7C3AED',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  verdictButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  confidenceContainer: {
    marginBottom: 16,
  },
  confidenceLabel: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },
  confidenceSlider: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  confidenceDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#6B7280',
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
  notesInput: {
    backgroundColor: '#374151',
    color: 'white',
    padding: 12,
    borderRadius: 8,
    fontSize: 14,
    textAlignVertical: 'top',
    minHeight: 60,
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
    flex: 1,
  },
  retakeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  saveButton: {
    backgroundColor: '#10B981',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    flex: 2,
  },
  disabledButton: {
    backgroundColor: '#4B5563',
    opacity: 0.6,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  viewFilesButton: {
    backgroundColor: '#7C3AED',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 10,
    alignSelf: 'center',
  },
  viewFilesText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
});