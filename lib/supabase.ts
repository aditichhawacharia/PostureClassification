// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pkrsocztzsbmglwshvbs.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBrcnNvY3p0enNibWdsd3NodmJzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA4MTM1NzMsImV4cCI6MjA2NjM4OTU3M30.a_SIOmaadzQC8Zl4dqYS9KwMyQDLgO4KMjgB-Lfo7g8';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface PostureData {
  id: string;
  trial_id: string;
  timestamp: string;
  researcher_id: string;
  sensor_type: 'Camera' | 'Acoustic';
  filename: string;
  file_url: string;
  label: 'Good' | 'Bad';
  confidence: number;
  notes?: string;
  photo_number?: number;
  device_info?: any;
  created_at?: string;
}

export class PostureDataService {
  // Save camera data with image upload
  static async saveCameraData(
    imageUri: string,
    trialId: string,
    researcherId: string,
    label: 'Good' | 'Bad',
    confidence: number,
    photoNumber: number,
    notes?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Generate unique filename
      const timestamp = new Date().toISOString();
      const filename = `${trialId}_camera_${photoNumber}_${Date.now()}.jpg`;
      
      // Convert image to blob for upload
      const response = await fetch(imageUri);
      const blob = await response.blob();
      
      // Upload image to Supabase storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('posture-images')
        .upload(filename, blob, {
          contentType: 'image/jpeg',
          upsert: false
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      // Get public URL for the uploaded image
      const { data: urlData } = supabase.storage
        .from('posture-images')
        .getPublicUrl(filename);

      // Save metadata to database
      const postureData: Omit<PostureData, 'created_at'> = {
        id: `${trialId}_${photoNumber}_${Date.now()}`,
        trial_id: trialId,
        timestamp,
        researcher_id: researcherId,
        sensor_type: 'Camera',
        filename,
        file_url: urlData.publicUrl,
        label,
        confidence,
        photo_number: photoNumber,
        notes: notes || '',
        device_info: {
          platform: 'mobile',
          timestamp: new Date().toISOString()
        }
      };

      const { error: dbError } = await supabase
        .from('posture_data')
        .insert([postureData]);

      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      return { success: true };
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
    label: 'Good' | 'Bad',
    confidence: number,
    notes?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Generate unique filename
      const timestamp = new Date().toISOString();
      const filename = `${trialId}_audio_${Date.now()}.m4a`;
      
      // Convert audio to blob for upload
      const response = await fetch(audioUri);
      const blob = await response.blob();
      
      // Upload audio to Supabase storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('posture-audio')
        .upload(filename, blob, {
          contentType: 'audio/m4a',
          upsert: false
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      // Get public URL for the uploaded audio
      const { data: urlData } = supabase.storage
        .from('posture-audio')
        .getPublicUrl(filename);

      // Save metadata to database
      const postureData: Omit<PostureData, 'created_at'> = {
        id: `${trialId}_audio_${Date.now()}`,
        trial_id: trialId,
        timestamp,
        researcher_id: researcherId,
        sensor_type: 'Acoustic',
        filename,
        file_url: urlData.publicUrl,
        label,
        confidence,
        notes: notes || '',
        device_info: {
          platform: 'mobile',
          timestamp: new Date().toISOString()
        }
      };

      const { error: dbError } = await supabase
        .from('posture_data')
        .insert([postureData]);

      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      return { success: true };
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

  // Export data for ML training
  static async exportMLData(sensorType?: 'Camera' | 'Acoustic') {
    let query = supabase
      .from('posture_data')
      .select('*')
      .order('created_at', { ascending: false });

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
      label: item.label === 'Good' ? 1 : 0, // Binary classification
      confidence: item.confidence / 10, // Normalize to 0-1
      sensor_type: item.sensor_type,
      trial_id: item.trial_id,
      researcher_id: item.researcher_id,
      timestamp: item.timestamp
    }));

    return mlData;
  }
}