
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AppSettings, getEmergencyContacts, getAppSettings, updateAppSettings, initDatabase } from '../../utils/database';
import { audioDetection, alertService, DetectionCallback } from '../../utils/audioDetection';

export default function SettingsScreen() {
  const [settings, setSettings] = useState<AppSettings>({
    id: 1,
    user_id: 1,
    detection_enabled: 0,
    detection_sensitivity: 50,
    countdown_seconds: 30,
    auto_call_enabled: 0,
    auto_sms_enabled: 1,
    location_tracking_enabled: 1,
    silent_mode: 0,
  });
  
  const [isKeywordRecording, setIsKeywordRecording] = useState(false);
  const [keywordRecorded, setKeywordRecorded] = useState(false);
  const [isDetectionRunning, setIsDetectionRunning] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      await initDatabase();
      const savedSettings = await getAppSettings();
      setSettings(savedSettings);
      
      if (audioDetection.hasKeywordRecorded()) {
        setKeywordRecorded(true);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const updateSettings = async (newSettings: Partial<AppSettings>) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    await updateAppSettings(newSettings);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const setSensitivity = async (level: number) => {
    audioDetection.setSensitivity(level);
    updateSettings({ detection_sensitivity: level });
  };

  const recordVoiceKeyword = async () => {
    if (isKeywordRecording) return;
    
    try {
      setIsKeywordRecording(true);
      await audioDetection.recordVoiceKeyword();
      
      Alert.alert(
        'Record Voice Keyword',
        'Say your emergency trigger word. Recording stops in 3 seconds.',
        [{ text: 'OK' }]
      );

      setTimeout(async () => {
        try {
          const result = await audioDetection.stopRecordingKeyword();
          if (result) {
            audioDetection.setKeywordData(`common_keyword_${Date.now()}`);
            setKeywordRecorded(true);
            
            Alert.alert(
              'Voice Keyword Recorded',
              'Your trigger word has been saved.',
              [{ text: 'Great!' }]
            );
            
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        } catch (error) {
          console.error('Error stopping recording:', error);
          Alert.alert('Error', 'Failed to save voice keyword.');
        } finally {
          setIsKeywordRecording(false);
        }
      }, 3000);

    } catch (error) {
      console.error('Error starting voice recording:', error);
      Alert.alert('Error', 'Failed to start voice recording.');
      setIsKeywordRecording(false);
    }
  };

  const toggleVoiceDetection = async () => {
    if (!keywordRecorded) {
      Alert.alert(
        'No Voice Keyword',
        'Please record a voice keyword first.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (isDetectionRunning) {
      await audioDetection.stopListening();
      setIsDetectionRunning(false);
      updateSettings({ detection_enabled: 0 });
      Alert.alert('Detection Stopped', 'Voice detection has been disabled.');
    } else {
      const contacts = await getEmergencyContacts();
      if (contacts.length === 0) {
        Alert.alert('No Contacts', 'Please add emergency contacts first!');
        return;
      }

      audioDetection.setDetectionCallback(async (detected) => {
        if (detected) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          const success = await alertService.sendEmergencyAlert(contacts);
          if (success) {
            Alert.alert('SOS SENT', 'Emergency alert sent to all contacts with your location.');
          }
        }
      });
      
      await audioDetection.startListening();
      setIsDetectionRunning(true);
      updateSettings({ detection_enabled: 1 });
      Alert.alert('Detection Active', 'Listening for your voice keyword...');
    }
  };

  const testDetection = async () => {
    if (settings.detection_enabled) {
      await audioDetection.stopListening();
      updateSettings({ detection_enabled: 0 });
      Alert.alert('Detection Stopped', 'Scream detection has been disabled.');
    } else {
      audioDetection.setDetectionCallback((detected) => {
        if (detected) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          Alert.alert('Detection Working', 'Scream detected successfully!');
        }
      });
      await audioDetection.startListening();
      updateSettings({ detection_enabled: 1 });
      Alert.alert('Detection Started', 'Make a loud sound to test.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerSubtitle}>Configure your safety preferences</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Scream Detection</Text>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Enable Detection</Text>
                <Text style={styles.settingDescription}>
                  Automatically detect loud sounds and trigger SOS
                </Text>
              </View>
              <Switch
                value={settings.detection_enabled === 1}
                onValueChange={(value) => updateSettings({ detection_enabled: value ? 1 : 0 })}
                trackColor={{ false: '#D1D5DB', true: '#C4B5FD' }}
                thumbColor={settings.detection_enabled === 1 ? '#7C3AED' : '#F9FAFB'}
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <Text style={styles.settingLabel}>Detection Sensitivity</Text>
            <Text style={styles.settingDescription}>
              Adjust how sensitive the app is to loud sounds
            </Text>
            <View style={styles.sensitivityOptions}>
              {[25, 50, 75, 100].map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.sensitivityOption, 
                    settings.detection_sensitivity === level && styles.sensitivityOptionActive
                  ]}
                  onPress={() => setSensitivity(level)}
                >
                  <Text style={[
                    styles.sensitivityOptionText, 
                    settings.detection_sensitivity === level && styles.sensitivityOptionTextActive
                  ]}>
                    {level === 25 ? 'Low' : level === 50 ? 'Med' : level === 75 ? 'High' : 'Max'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity style={styles.testButton} onPress={testDetection}>
            <Ionicons name="mic" size={20} color="#7C3AED" />
            <Text style={styles.testButtonText}>
              {settings.detection_enabled ? 'Stop Test' : 'Test Detection'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Voice Keyword Detection</Text>
          
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Enable Voice Detection</Text>
                <Text style={styles.settingDescription}>
                  Listen for your voice keyword and trigger SOS automatically
                </Text>
              </View>
              <Switch
                value={isDetectionRunning}
                onValueChange={toggleVoiceDetection}
                trackColor={{ false: '#D1D5DB', true: '#C4B5FD' }}
                thumbColor={isDetectionRunning ? '#7C3AED' : '#F9FAFB'}
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <Text style={styles.settingLabel}>Record Voice Keyword</Text>
            <Text style={styles.settingDescription}>
              {keywordRecorded 
                ? 'Voice keyword is set. Tap to re-record.' 
                : 'Record your emergency trigger word (e.g., Help, Emergency)'}
            </Text>
            
            <TouchableOpacity 
              style={[
                styles.recordButton, 
                isKeywordRecording && styles.recordButtonActive
              ]} 
              onPress={recordVoiceKeyword}
              disabled={isKeywordRecording}
            >
              <Ionicons 
                name={isKeywordRecording ? "mic" : "mic-outline"} 
                size={24} 
                color={isKeywordRecording ? "#FFF" : "#7C3AED"} 
              />
              <Text style={[
                styles.recordButtonText,
                isKeywordRecording && styles.recordButtonTextActive
              ]}>
                {isKeywordRecording ? 'Recording...' : (keywordRecorded ? 'Re-record Keyword' : 'Start Recording')}
              </Text>
            </TouchableOpacity>
            
            {keywordRecorded && (
              <View style={styles.keywordStatus}>
                <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
                <Text style={styles.keywordStatusText}>
                  Voice keyword is ready
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alert Settings</Text>

          <View style={styles.settingCard}>
            <Text style={styles.settingLabel}>Countdown Timer</Text>
            <Text style={styles.settingDescription}>
              Time before alert is sent automatically
            </Text>
            <View style={styles.countdownOptions}>
              {[10, 20, 30, 60].map((seconds) => (
                <TouchableOpacity
                  key={seconds}
                  style={[
                    styles.countdownOption, 
                    settings.countdown_seconds === seconds && styles.countdownOptionActive
                  ]}
                  onPress={() => updateSettings({ countdown_seconds: seconds })}
                >
                  <Text style={[
                    styles.countdownOptionText, 
                    settings.countdown_seconds === seconds && styles.countdownOptionTextActive
                  ]}>
                    {seconds}s
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Auto-Call Emergency</Text>
                <Text style={styles.settingDescription}>
                  Automatically call 911 after alert is sent
                </Text>
              </View>
              <Switch
                value={settings.auto_call_enabled === 1}
                onValueChange={(value) => updateSettings({ auto_call_enabled: value ? 1 : 0 })}
                trackColor={{ false: '#D1D5DB', true: '#C4B5FD' }}
                thumbColor={settings.auto_call_enabled === 1 ? '#7C3AED' : '#F9FAFB'}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>

          <View style={styles.aboutCard}>
            <View style={styles.aboutRow}>
              <Ionicons name="shield-checkmark" size={24} color="#7C3AED" />
              <View style={styles.aboutInfo}>
                <Text style={styles.aboutTitle}>Womens Safety App</Text>
                <Text style={styles.aboutVersion}>Version 1.0.0</Text>
              </View>
            </View>
            <Text style={styles.aboutDescription}>
              Your safety is our priority. This app helps you stay safe by providing
              quick access to emergency alerts and contacts.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Emergency Numbers</Text>

          <View style={styles.emergencyCard}>
            <TouchableOpacity style={styles.emergencyRow}>
              <Text style={styles.emergencyNumber}>911</Text>
              <Text style={styles.emergencyLabel}>Emergency Services (US)</Text>
              <Ionicons name="call" size={20} color="#22C55E" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.emergencyRow}>
              <Text style={styles.emergencyNumber}>112</Text>
              <Text style={styles.emergencyLabel}>Emergency Services (EU)</Text>
              <Ionicons name="call" size={20} color="#22C55E" />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.emergencyRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.emergencyNumber}>100</Text>
              <Text style={styles.emergencyLabel}>Police (India)</Text>
              <Ionicons name="call" size={20} color="#22C55E" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Stay safe!</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: '#FFF',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  settingCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingInfo: {
    flex: 1,
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  settingDescription: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
  },
  sensitivityOptions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  sensitivityOption: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  sensitivityOptionActive: {
    backgroundColor: '#7C3AED',
  },
  sensitivityOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  sensitivityOptionTextActive: {
    color: '#FFF',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3E8FF',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#7C3AED',
    borderStyle: 'dashed',
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7C3AED',
    marginLeft: 8,
  },
  recordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3E8FF',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 12,
    borderWidth: 2,
    borderColor: '#7C3AED',
  },
  recordButtonActive: {
    backgroundColor: '#7C3AED',
  },
  recordButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7C3AED',
    marginLeft: 8,
  },
  recordButtonTextActive: {
    color: '#FFF',
  },
  keywordStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  keywordStatusText: {
    fontSize: 14,
    color: '#22C55E',
    marginLeft: 6,
    fontWeight: '600',
  },
  countdownOptions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  countdownOption: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  countdownOptionActive: {
    backgroundColor: '#7C3AED',
  },
  countdownOptionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  countdownOptionTextActive: {
    color: '#FFF',
  },
  aboutCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  aboutInfo: {
    marginLeft: 12,
  },
  aboutTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  aboutVersion: {
    fontSize: 13,
    color: '#6B7280',
  },
  aboutDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  emergencyCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    overflow: 'hidden',
  },
  emergencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  emergencyNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#DC2626',
    width: 50,
  },
  emergencyLabel: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
  },
  footer: {
    alignItems: 'center',
    padding: 20,
    marginBottom: 20,
  },
  footerText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
});

