
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Alert } from 'react-native';
import { EmergencyContact } from './database';

export interface DetectionCallback {
  (isDetected: boolean): void;
}

export interface VoiceRecordingResult {
  uri: string;
  base64?: string;
  duration?: number;
}

class AudioDetectionService {
  private recording: Audio.Recording | null = null;
  private isListening: boolean = false;
  private sensitivityThreshold: number = 0.3;
  private detectionCallback: DetectionCallback | null = null;
  private recordedKeywordData: string | null = null;
  private lastTriggerTime: number = 0;
  private cooldownPeriod: number = 10000; // 10 seconds cooldown between triggers
  private isTriggered: boolean = false;

  async initialize(): Promise<void> {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
      playsInSilentModeIOS: true,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      staysActiveInBackground: true,
    });
  }

  setSensitivity(sensitivity: number): void {
    this.sensitivityThreshold = 0.9 - (sensitivity / 100) * 0.8;
  }

  setDetectionCallback(callback: DetectionCallback): void {
    this.detectionCallback = callback;
  }

  async recordVoiceKeyword(): Promise<VoiceRecordingResult | null> {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        console.error('Audio permission not granted');
        return null;
      }

      await this.initialize();

      this.recording = new Audio.Recording();
      await this.recording.prepareToRecordAsync({
        isMeteringEnabled: true,
        android: {
          extension: '.m4a',
          outputFormat: Audio.AndroidOutputFormat.MPEG_4,
          audioEncoder: Audio.AndroidAudioEncoder.AAC,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: '.m4a',
          outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: 'audio/webm',
          bitsPerSecond: 128000,
        },
      });

      await this.recording.startAsync();
      console.log('Recording voice keyword...');
      
      return {
        uri: '',
      };
    } catch (error) {
      console.error('Error recording voice keyword:', error);
      return null;
    }
  }

  async stopRecordingKeyword(): Promise<VoiceRecordingResult | null> {
    if (!this.recording) return null;

    try {
      const status = await this.recording.getStatusAsync();
      await this.recording.stopAndUnloadAsync();
      this.recording = null;

      return {
        uri: '',
        duration: status.durationMillis,
      };
    } catch (error) {
      console.error('Error stopping keyword recording:', error);
      return null;
    }
  }

  setKeywordData(data: string): void {
    this.recordedKeywordData = data;
    console.log('Voice keyword data stored');
  }

  getKeywordData(): string | null {
    return this.recordedKeywordData;
  }

  hasKeywordRecorded(): boolean {
    return this.recordedKeywordData !== null;
  }

  clearKeywordData(): void {
    this.recordedKeywordData = null;
    console.log('Voice keyword data cleared');
  }

  async startListening(): Promise<void> {
    if (this.isListening) return;

    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        console.error('Audio permission not granted');
        return;
      }

      await this.initialize();

      this.recording = new Audio.Recording();
      await this.recording.prepareToRecordAsync({
        isMeteringEnabled: true,
        android: {
          extension: '.m4a',
          outputFormat: Audio.AndroidOutputFormat.MPEG_4,
          audioEncoder: Audio.AndroidAudioEncoder.AAC,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: '.m4a',
          outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: 'audio/webm',
          bitsPerSecond: 128000,
        },
      });

      this.recording.setOnRecordingStatusUpdate((status) => {
        if (status.isRecording && status.metering) {
          const dbLevel = status.metering;
          const normalizedLevel = (dbLevel + 160) / 160;

          const now = Date.now();
          // Check if enough time has passed since last trigger (cooldown)
          if (normalizedLevel > this.sensitivityThreshold && 
              this.detectionCallback && 
              (now - this.lastTriggerTime > this.cooldownPeriod)) {
            this.lastTriggerTime = now;
            this.detectionCallback(true);
          }
        }
      });

      await this.recording.startAsync();
      this.isListening = true;
      console.log('Audio detection started - monitoring for voice keyword');
    } catch (error) {
      console.error('Error starting audio detection:', error);
    }
  }

  async stopListening(): Promise<void> {
    if (!this.isListening || !this.recording) return;

    try {
      await this.recording.stopAndUnloadAsync();
      this.recording = null;
      this.isListening = false;
      console.log('Audio detection stopped');
    } catch (error) {
      console.error('Error stopping audio detection:', error);
    }
  }

  getIsListening(): boolean {
    return this.isListening;
  }
}

class LocationService {
  async getCurrentLocation(): Promise<Location.LocationObject | null> {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.error('Location permission not granted');
        return null;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      return location;
    } catch (error) {
      console.error('Error getting location:', error);
      return null;
    }
  }

  async getLocationAddress(): Promise<string> {
    try {
      const location = await this.getCurrentLocation();
      if (!location) return 'Location unavailable';

      const addresses = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (addresses.length > 0) {
        const addr = addresses[0];
        return `${addr.street || ''}, ${addr.city || ''}, ${addr.region || ''}`.trim();
      }
      return `Lat: ${location.coords.latitude.toFixed(4)}, Lon: ${location.coords.longitude.toFixed(4)}`;
    } catch (error) {
      console.error('Error getting address:', error);
      return 'Location unavailable';
    }
  }
}

class AlertService {
  async sendEmergencyAlert(contacts: EmergencyContact[]): Promise<boolean> {
    if (contacts.length === 0) {
      console.error('No emergency contacts configured');
      return false;
    }

    let latitude = 0;
    let longitude = 0;
    let address = 'Location unavailable';
    let locationAcquired = false;

    // Try to get location with permission request
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status === 'granted') {
        try {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          
          latitude = location.coords.latitude;
          longitude = location.coords.longitude;
          locationAcquired = true;

          // Try reverse geocoding
          try {
            const addresses = await Location.reverseGeocodeAsync({
              latitude,
              longitude,
            });
            if (addresses.length > 0) {
              const addr = addresses[0];
              address = `${addr.street || ''}, ${addr.city || ''}, ${addr.region || ''}`.trim();
              if (!address.trim()) {
                address = `Lat: ${latitude.toFixed(4)}, Lon: ${longitude.toFixed(4)}`;
              }
            }
          } catch (e) {
            address = `Lat: ${latitude.toFixed(4)}, Lon: ${longitude.toFixed(4)}`;
          }
        } catch (locError) {
          console.log('Could not get location, will send without coordinates');
        }
      } else {
        console.log('Location permission not granted');
      }
    } catch (error) {
      console.error('Error requesting location:', error);
    }

    // Build message based on whether we have location
    let message: string;
    if (locationAcquired) {
      const googleMapsUrl = `https://maps.google.com/?q=${latitude},${longitude}`;
      message = `EMERGENCY ALERT! I need help! This is an emergency alert from Women's Safety App.

MY LOCATION:
${address}

MAP: ${googleMapsUrl}

Please help me immediately!`;
    } else {
      message = `EMERGENCY ALERT! I need help! This is an emergency alert from Women's Safety App. Please help me immediately!`;
    }

    try {
      const phoneNumbers = contacts.map((c) => c.phone);
      const { result } = await SMS.sendSMSAsync(phoneNumbers, message);
      return result === 'sent' || result === 'unknown';
    } catch (smsError) {
      console.error('Error sending SMS:', smsError);
      return false;
    }
  }
}

export const audioDetection = new AudioDetectionService();
export const locationService = new LocationService();
export const alertService = new AlertService();

