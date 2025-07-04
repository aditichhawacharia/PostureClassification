// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';
import { decode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system';

const supabaseUrl = 'https://pkrsocztzsbmglwshvbs.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBrcnNvY3p0enNibWdsd3NodmJzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA4MTM1NzMsImV4cCI6MjA2NjM4OTU3M30.a_SIOmaadzQC8Zl4dqYS9KwMyQDLgO4KMjgB-Lfo7g8';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Updated interface to match your actual implementation
export interface DetailedPostureLabels {
  hunched_shoulders: 0 | 1 | 0.5;
  forward_neck: 0 | 1 | 0.5;
  straight_back: 0 | 1 | 0.5;
  looking_down: 0 | 1 | 0.5;
  looking_up: 0 | 1 | 0.5;
  head_tilt: 0 | 1 | 0.5;
  rounded_shoulders: 0 | 1 | 0.5;
  slouching: 0 | 1 | 0.5;
}

export interface PostureData {
  id: string;
  trial_id: string;
  timestamp: string;
  researcher_id: string;
  sensor_type: 'Camera' | 'Acoustic';
  filename: string;
  file_url: string;
  overall_posture: 0 | 1 | 0.5; // Separate field for overall posture
  detailed_posture_labels: DetailedPostureLabels; // Detailed labels in separate object
  confidence: number;
  photo_number?: number;
  device_info: { platform: string };
  created_at: string;
  notes?: string;
}

export interface DatabaseDataPoint {
  sensor_type: string;
  overall_posture: 0 | 1 | 0.5;
  detailed_posture_labels: DetailedPostureLabels;
  confidence: number;
  created_at: string;
  file_url: string;
}

export class PostureDataService {
  // Upload image file to Supabase storage
  static async uploadImageFile(imageUri: string, filename: string): Promise<string> {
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
  }

  // Upload audio file to Supabase storage
  static async uploadAudioFile(audioUri: string, filename: string): Promise<string> {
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
  }

  // Save camera data with image upload
  static async saveCameraData(
    imageUri: string,
    trialId: string,
    researcherId: string,
    overallPosture: 0 | 1 | 0.5,
    detailedPostureLabels: DetailedPostureLabels,
    confidence: number,
    photoNumber: number,
    notes?: string
  ): Promise<{ success: boolean; error?: string; data?: PostureData }> {
    try {
      const timestamp = new Date().toISOString();
      const filename = `posture_${trialId}_${photoNumber}_${Date.now()}.jpg`;
      
      console.log('Starting image upload process...');
      
      const fileUrl = await this.uploadImageFile(imageUri, filename);
      
      const dataPoint: PostureData = {
        id: `${trialId}_${photoNumber}_${Date.now()}`,
        trial_id: trialId,
        timestamp,
        researcher_id: researcherId,
        sensor_type: 'Camera',
        filename,
        file_url: fileUrl,
        overall_posture: overallPosture,
        detailed_posture_labels: detailedPostureLabels,
        confidence,
        photo_number: photoNumber,
        device_info: { platform: 'mobile' },
        created_at: timestamp,
        notes: notes || ''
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

      return { success: true, data: dataPoint };
    } catch (error) {
      console.error('Error saving camera data:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Save acoustic data with audio upload
  static async saveAcousticData(
    audioUri: string,
    trialId: string,
    researcherId: string,
    overallPosture: 0 | 1 | 0.5,
    detailedPostureLabels: DetailedPostureLabels,
    confidence: number,
    notes?: string
  ): Promise<{ success: boolean; error?: string; data?: PostureData }> {
    try {
      const timestamp = new Date().toISOString();
      const filename = `audio_${trialId}_${Date.now()}.m4a`;

      console.log('Starting audio upload process...');
      
      const fileUrl = await this.uploadAudioFile(audioUri, filename);

      const dataPoint: PostureData = {
        id: `${trialId}_audio_${Date.now()}`,
        trial_id: trialId,
        timestamp,
        researcher_id: researcherId,
        sensor_type: 'Acoustic',
        filename,
        file_url: fileUrl,
        overall_posture: overallPosture,
        detailed_posture_labels: detailedPostureLabels,
        confidence,
        device_info: { platform: 'mobile' },
        created_at: timestamp,
        notes: notes || ''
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

      return { success: true, data: dataPoint };
    } catch (error) {
      console.error('Error saving acoustic data:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  // Get all data for a specific trial
  static async getTrialData(trialId: string): Promise<PostureData[]> {
    const { data, error } = await supabase
      .from('posture_data')
      .select('*')
      .eq('trial_id', trialId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching trial data:', error);
      return [];
    }

    return data || [];
  }

  // Get data summary for a trial
  static async getTrialSummary(trialId: string): Promise<{
    total: number;
    camera: number;
    acoustic: number;
    goodPosture: number;
    badPosture: number;
    unknownPosture: number;
    recentEntries: DatabaseDataPoint[];
  }> {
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

      const summary = {
        total: data.length,
        camera: data.filter(d => d.sensor_type === 'Camera').length,
        acoustic: data.filter(d => d.sensor_type === 'Acoustic').length,
        goodPosture: data.filter(d => d.overall_posture === 1).length,
        badPosture: data.filter(d => d.overall_posture === 0).length,
        unknownPosture: data.filter(d => d.overall_posture === 0.5).length,
        recentEntries: data
      };

      return summary;
    } catch (error) {
      console.error('Error fetching trial summary:', error);
      return {
        total: 0,
        camera: 0,
        acoustic: 0,
        goodPosture: 0,
        badPosture: 0,
        unknownPosture: 0,
        recentEntries: []
      };
    }
  }

  // Export data for ML training
  static async exportMLData(trialId?: string, sensorType?: 'Camera' | 'Acoustic') {
    let query = supabase
      .from('posture_data')
      .select('*')
      .order('created_at', { ascending: true });

    if (trialId) {
      query = query.eq('trial_id', trialId);
    }

    if (sensorType) {
      query = query.eq('sensor_type', sensorType);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error exporting ML data:', error);
      return null;
    }

    // Format for ML training
    const mlData = data?.map(item => ({
      file_url: item.file_url,
      overall_posture: item.overall_posture,
      detailed_labels: item.detailed_posture_labels,
      confidence: item.confidence / 10, // Normalize to 0-1
      sensor_type: item.sensor_type,
      trial_id: item.trial_id,
      researcher_id: item.researcher_id,
      timestamp: item.timestamp,
      filename: item.filename
    }));

    return mlData;
  }

  // Get export summary for a trial
  static async getExportSummary(trialId: string) {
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
        total_data_points: data.length,
        sensor_breakdown: {
          camera: data.filter(d => d.sensor_type === 'Camera').length,
          acoustic: data.filter(d => d.sensor_type === 'Acoustic').length,
        },
        posture_breakdown: {
          good_overall: data.filter(d => d.overall_posture === 1).length,
          bad_overall: data.filter(d => d.overall_posture === 0).length,
          unknown_overall: data.filter(d => d.overall_posture === 0.5).length,
        },
        data_points: data
      };

      return exportSummary;
    } catch (error) {
      console.error('Export error:', error);
      return null;
    }
  }

  // Helper method to get posture statistics
  static async getPostureStats(trialId?: string) {
    let query = supabase
      .from('posture_data')
      .select('overall_posture, detailed_posture_labels, confidence, sensor_type');

    if (trialId) {
      query = query.eq('trial_id', trialId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching posture stats:', error);
      return null;
    }

    // Calculate statistics
    const stats = {
      total_samples: data?.length || 0,
      overall_posture: {
        good: data?.filter(d => d.overall_posture === 1).length || 0,
        bad: data?.filter(d => d.overall_posture === 0).length || 0,
        unknown: data?.filter(d => d.overall_posture === 0.5).length || 0,
      },
      sensor_breakdown: {
        camera: data?.filter(d => d.sensor_type === 'Camera').length || 0,
        acoustic: data?.filter(d => d.sensor_type === 'Acoustic').length || 0,
      },
      avg_confidence: data?.reduce((sum, d) => sum + d.confidence, 0) / (data?.length || 1) || 0,
      detailed_posture_stats: {
        hunched_shoulders: {
          good: data?.filter(d => d.detailed_posture_labels?.hunched_shoulders === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.hunched_shoulders === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.hunched_shoulders === 0.5).length || 0,
        },
        forward_neck: {
          good: data?.filter(d => d.detailed_posture_labels?.forward_neck === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.forward_neck === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.forward_neck === 0.5).length || 0,
        },
        straight_back: {
          good: data?.filter(d => d.detailed_posture_labels?.straight_back === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.straight_back === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.straight_back === 0.5).length || 0,
        },
        looking_down: {
          good: data?.filter(d => d.detailed_posture_labels?.looking_down === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.looking_down === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.looking_down === 0.5).length || 0,
        },
        looking_up: {
          good: data?.filter(d => d.detailed_posture_labels?.looking_up === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.looking_up === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.looking_up === 0.5).length || 0,
        },
        head_tilt: {
          good: data?.filter(d => d.detailed_posture_labels?.head_tilt === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.head_tilt === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.head_tilt === 0.5).length || 0,
        },
        rounded_shoulders: {
          good: data?.filter(d => d.detailed_posture_labels?.rounded_shoulders === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.rounded_shoulders === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.rounded_shoulders === 0.5).length || 0,
        },
        slouching: {
          good: data?.filter(d => d.detailed_posture_labels?.slouching === 1).length || 0,
          bad: data?.filter(d => d.detailed_posture_labels?.slouching === 0).length || 0,
          unknown: data?.filter(d => d.detailed_posture_labels?.slouching === 0.5).length || 0,
        },
      }
    };

    return stats;
  }
}