import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { useRoute } from '@react-navigation/native';
import AudioCapture from '../audiocapture';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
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

export default function DataCollection(): JSX.Element {
  const route = useRoute<any>();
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
  const [savedFiles, setSavedFiles] = useState<string[]>([]);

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
        allowsEditing: true,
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

  const saveDataPoint = async () => {
    if (!manualVerdict) {
      Alert.alert('Missing Label', 'Please select Good or Bad posture before saving.');
      return;
    }

    setIsSaving(true);

    try {
      const timestamp = new Date().toISOString();
      const filename = `posture_${trialId}_${timestamp.replace(/[:.]/g, '-')}.jpg`;
      
      const dataPoint = {
        id: `${trialId}_${photoCount}_${Date.now()}`,
        trialId,
        timestamp,
        researcherId,
        photoFilename: filename,
        originalPhotoUri: photo,
        sensors,
        
        label: manualVerdict, 
        confidence: confidenceScore, 
        notes: postureNotes,
        
        photoNumber: photoCount,
        deviceInfo: {
          platform: 'mobile'
        }
      };

      const dataDir = `${FileSystem.documentDirectory}posture_data/`;
      const dataDirInfo = await FileSystem.getInfoAsync(dataDir);
      
      if (!dataDirInfo.exists) {
        await FileSystem.makeDirectoryAsync(dataDir, { intermediates: true });
      }

      const imagePath = `${dataDir}${filename}`;
      await FileSystem.copyAsync({
        from: photo!,
        to: imagePath
      });

      const metadataFile = `${dataDir}metadata_${filename.replace('.jpg', '.json')}`;
      await FileSystem.writeAsStringAsync(metadataFile, JSON.stringify(dataPoint, null, 2));

      setSavedFiles(prev => [...prev, filename]);

      console.log('Saved data point:', dataPoint);
      console.log('Data directory:', dataDir);
      console.log('Image saved to:', imagePath);
      console.log('Metadata saved to:', metadataFile);
      
      Alert.alert(
        'Saved Successfully!', 
        `Photo and labels saved to:\n${dataDir}\n\nFile: ${filename}\nLabel: ${manualVerdict}\nConfidence: ${confidenceScore}/10\n\nTotal files saved: ${photoCount + 1}`,
        [
          {
            text: 'View Files',
            onPress: () => showSavedFiles()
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
      Alert.alert('Save Error', 'Failed to save data. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const saveAudioDataPoint = async () => {
    if (!manualVerdict || !audioUri) {
      Alert.alert('Missing Label or Audio', 'Please label the posture and ensure audio is recorded.');
      return;
    }

    setIsSaving(true);
    try {
      const timestamp = new Date().toISOString();
      const filename = `audio_${trialId}_${timestamp.replace(/[:.]/g, '-')}.m4a`;

      const dataPoint = {
        id: `${trialId}_audio_${Date.now()}`,
        trialId,
        timestamp,
        researcherId,
        audioFilename: filename,
        originalAudioUri: audioUri,
        sensors,
        label: manualVerdict,
        confidence: confidenceScore,
        notes: postureNotes,
        deviceInfo: {
          platform: 'mobile',
        },
      };

      const dataDir = `${FileSystem.documentDirectory}posture_data/`;
      const dirInfo = await FileSystem.getInfoAsync(dataDir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(dataDir, { intermediates: true });
      }

      const audioPath = `${dataDir}${filename}`;
      await FileSystem.copyAsync({ from: audioUri, to: audioPath });

      const metadataFile = `${dataDir}metadata_${filename.replace('.m4a', '.json')}`;
      await FileSystem.writeAsStringAsync(metadataFile, JSON.stringify(dataPoint, null, 2));

      setSavedFiles(prev => [...prev, filename]);

      Alert.alert('Audio Saved!', `Saved audio file: ${filename}`);
      setAudioUri(null);
      setManualVerdict(null);
      setPostureNotes('');
    } catch (error) {
      console.error('Error saving audio:', error);
      Alert.alert('Error', 'Failed to save audio data.');
    } finally {
      setIsSaving(false);
    }
  };


  const showSavedFiles = async () => {
    try {
      const dataDir = `${FileSystem.documentDirectory}posture_data/`;
      const files = await FileSystem.readDirectoryAsync(dataDir);
      
      const fileList = files.map(file => `• ${file}`).join('\n');
      
      Alert.alert(
        'Saved Files',
        `Location: ${dataDir}\n\nFiles (${files.length}):\n${fileList}`,
        [
          {
            text: 'Export Data',
            onPress: () => exportAllData()
          },
          {
            text: 'Copy Path',
            onPress: () => {
              console.log('Data directory path:', dataDir);
            }
          },
          { text: 'OK' }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Could not read saved files directory');
    }
  };

  const exportAllData = async () => {
    try {
      const dataDir = `${FileSystem.documentDirectory}posture_data/`;
      const files = await FileSystem.readDirectoryAsync(dataDir);
      
      let allData = [];
      const jsonFiles = files.filter(f => f.endsWith('.json'));
      
      for (const jsonFile of jsonFiles) {
        const content = await FileSystem.readAsStringAsync(`${dataDir}${jsonFile}`);
        allData.push(JSON.parse(content));
      }
      
      const exportSummary = {
        exportDate: new Date().toISOString(),
        totalFiles: files.length,
        totalDataPoints: allData.length,
        trialId: trialId,
        researcherId: researcherId,
        dataPoints: allData,
        fileList: files
      };
      
      const exportPath = `${FileSystem.documentDirectory}posture_export_${Date.now()}.json`;
      await FileSystem.writeAsStringAsync(exportPath, JSON.stringify(exportSummary, null, 2));
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(exportPath, {
          mimeType: 'application/json',
          dialogTitle: 'Export Posture Data'
        });
      } else {
        Alert.alert(
          'Export Created',
          `Data exported to: ${exportPath}\n\nTotal data points: ${allData.length}\n\nYou can find this file in your app's documents folder.`
        );
      }
      
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Export Error', 'Failed to export data');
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
          {savedFiles.length > 0 && (
            <TouchableOpacity 
              style={styles.viewFilesButton} 
              onPress={showSavedFiles}
            >
              <Text style={styles.viewFilesText}>📁 View Saved Files ({savedFiles.length})</Text>
            </TouchableOpacity>
          )}
        </View>
      </ThemedView>

      <ScrollView 
        style={styles.bodySection}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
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
                  {isSaving ? 'Saving...' : 'Save & Continue'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* AUDIO CAPTURE SECTION */}
        {sensors.includes("Acoustic") && (
          <View style={{ marginVertical: 20, paddingHorizontal: 16 }}>
            <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold', marginBottom: 10 }}>
              Acoustic (Microphone) Recording
            </Text>
            <AudioCapture onAudioRecorded={uri => setAudioUri(uri)} />
              {audioUri && (
                <View style={{ marginTop: 20 }}>
                  {/* Manual Labeling Section for Audio */}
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

                  {/* Retake + Save Button */}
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
                        {isSaving ? 'Saving...' : 'Save & Continue'}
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