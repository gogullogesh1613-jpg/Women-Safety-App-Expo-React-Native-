import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Alert,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Vibration,
  Animated,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { getEmergencyContacts, initDatabase } from '../../utils/database';
import { audioDetection, alertService } from '../../utils/audioDetection';

const SOS_COUNTDOWN = 30;

export default function HomeScreen() {
  const [isAlertActive, setIsAlertActive] = useState(false);
  const [countdown, setCountdown] = useState(SOS_COUNTDOWN);
  const [contacts, setContacts] = useState<any[]>([]);
  const [isDetectionActive, setIsDetectionActive] = useState(false);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadContacts();

    return () => {
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
      }
      audioDetection.stopListening();
    };
  }, []);

  useEffect(() => {
    if (isAlertActive && countdown > 0) {
      countdownRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            sendEmergencyAlert();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      const hapticInterval = setInterval(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }, 1000);

      return () => {
        clearInterval(hapticInterval);
      };
    } else if (countdownRef.current) {
      clearInterval(countdownRef.current);
    }
  }, [isAlertActive]);

  useEffect(() => {
    if (isAlertActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isAlertActive]);

  const loadContacts = async () => {
    try {
      await initDatabase();
      const savedContacts = await getEmergencyContacts();
      setContacts(savedContacts);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const sendEmergencyAlert = async () => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
    }
    setIsAlertActive(false);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const success = await alertService.sendEmergencyAlert(contacts);

    if (success) {
      Alert.alert(
        'Alert Sent!',
        'Emergency contacts have been notified with your location.',
        [{ text: 'OK' }]
      );
    } else {
      Alert.alert(
        'Alert Failed',
        'Could not send SMS. Please try again or call emergency services.',
        [
          { text: 'Call 911', onPress: () => Linking.openURL('tel:911') },
          { text: 'OK' },
        ]
      );
    }

    setCountdown(SOS_COUNTDOWN);
  };

  const handleSOSPress = () => {
    if (contacts.length === 0) {
      Alert.alert(
        'No Contacts',
        'Please add emergency contacts first! Go to the Contacts tab to add them.',
        [{ text: 'OK' }]
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Vibration.vibrate(200);
    setIsAlertActive(true);
    setCountdown(SOS_COUNTDOWN);
  };

  const handleCancel = () => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
    }
    setIsAlertActive(false);
    setCountdown(SOS_COUNTDOWN);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const toggleDetection = async () => {
    if (contacts.length === 0) {
      Alert.alert(
        'No Contacts',
        'Please add emergency contacts first!',
        [{ text: 'OK' }]
      );
      return;
    }

    if (isDetectionActive) {
      await audioDetection.stopListening();
      setIsDetectionActive(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      audioDetection.setDetectionCallback((detected) => {
        if (detected) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          setIsAlertActive(true);
        }
      });
      await audioDetection.startListening();
      setIsDetectionActive(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const getStatusText = () => {
    if (isDetectionActive) return 'Scream Detection Active';
    return 'Scream Detection Inactive';
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF5F5" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Women's Safety</Text>
        <Text style={styles.headerSubtitle}>Your safety is our priority</Text>
      </View>

      {/* Status Indicator */}
      <View style={[styles.statusContainer, isDetectionActive ? styles.statusActive : styles.statusInactive]}>
        <Ionicons
          name={isDetectionActive ? 'shield-checkmark' : 'shield-outline'}
          size={20}
          color={isDetectionActive ? '#22C55E' : '#9CA3AF'}
        />
        <Text style={[styles.statusText, isDetectionActive ? styles.statusTextActive : styles.statusTextInactive]}>
          {getStatusText()}
        </Text>
      </View>

      {/* Main SOS Button */}
      <View style={styles.sosContainer}>
        <Animated.View
          style={[
            styles.sosButtonOuter,
            isAlertActive && styles.sosButtonAlert,
            { transform: [{ scale: pulseAnim }] },
          ]}
        >
          <TouchableOpacity
            style={[styles.sosButton, isAlertActive && styles.sosButtonActive]}
            onPress={handleSOSPress}
            disabled={isAlertActive}
            activeOpacity={0.8}
          >
            <Ionicons
              name="megaphone"
              size={48}
              color={isAlertActive ? '#FFF' : '#DC2626'}
            />
          </TouchableOpacity>
        </Animated.View>

        <Text style={styles.sosText}>
          {isAlertActive ? 'SENDING ALERT...' : 'TAP FOR SOS'}
        </Text>
      </View>

      {/* Countdown Display */}
      {isAlertActive && (
        <View style={styles.countdownContainer}>
          <Text style={styles.countdownText}>
            Sending alert in{' '}
            <Text style={styles.countdownNumber}>{countdown}</Text>
            {'\n'}seconds
          </Text>
          <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
            <Text style={styles.cancelButtonText}>CANCEL</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Detection Toggle */}
      <View style={styles.detectionContainer}>
        <TouchableOpacity
          style={[styles.detectionButton, isDetectionActive && styles.detectionButtonActive]}
          onPress={toggleDetection}
        >
          <Ionicons
            name="mic"
            size={24}
            color={isDetectionActive ? '#FFF' : '#7C3AED'}
          />
          <Text style={[styles.detectionButtonText, isDetectionActive && styles.detectionButtonTextActive]}>
            {isDetectionActive ? 'Stop Detection' : 'Start Scream Detection'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.detectionHint}>
          {isDetectionActive
            ? 'Listening for loud sounds...'
            : 'Auto-detect screams and trigger SOS'}
        </Text>
      </View>

      {/* Contacts Info */}
      <View style={styles.contactsInfo}>
        <Ionicons name="people" size={16} color="#6B7280" />
        <Text style={styles.contactsInfoText}>
          {contacts.length}/3 emergency contacts configured
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF5F5',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginVertical: 16,
  },
  statusActive: {
    backgroundColor: '#DCFCE7',
  },
  statusInactive: {
    backgroundColor: '#F3F4F6',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  statusTextActive: {
    color: '#22C55E',
  },
  statusTextInactive: {
    color: '#9CA3AF',
  },
  sosContainer: {
    alignItems: 'center',
    marginTop: 20,
  },
  sosButtonOuter: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#DC2626',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  sosButtonAlert: {
    backgroundColor: '#DC2626',
  },
  sosButton: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  sosButtonActive: {
    backgroundColor: '#DC2626',
  },
  sosText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#DC2626',
    letterSpacing: 1,
  },
  countdownContainer: {
    alignItems: 'center',
    marginTop: 30,
  },
  countdownText: {
    fontSize: 18,
    color: '#1F2937',
    textAlign: 'center',
  },
  countdownNumber: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  cancelButton: {
    marginTop: 20,
    paddingHorizontal: 40,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#DC2626',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  detectionContainer: {
    marginTop: 40,
    paddingHorizontal: 20,
  },
  detectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3E8FF',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#7C3AED',
  },
  detectionButtonActive: {
    backgroundColor: '#7C3AED',
  },
  detectionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7C3AED',
    marginLeft: 8,
  },
  detectionButtonTextActive: {
    color: '#FFF',
  },
  detectionHint: {
    textAlign: 'center',
    marginTop: 12,
    fontSize: 13,
    color: '#6B7280',
  },
  contactsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  contactsInfoText: {
    fontSize: 13,
    color: '#6B7280',
    marginLeft: 6,
  },
});

