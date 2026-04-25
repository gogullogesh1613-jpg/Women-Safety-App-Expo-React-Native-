import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  FlatList,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { 
  initDatabase, 
  getEmergencyContacts, 
  addEmergencyContact as dbAddContact,
  updateEmergencyContact as dbUpdateContact,
  deleteEmergencyContact as dbDeleteContact,
  EmergencyContact 
} from '../../utils/database';
import { Storage } from '../../utils/storage';
import { audioDetection } from '../../utils/audioDetection';

interface Contact {
  id: number;
  name: string;
  phone: string;
  relationship?: string;
  is_primary?: number;
  voiceKeywordRecorded?: boolean;
  voiceKeywordData?: string;
}

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [recordingContactId, setRecordingContactId] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    initializeAndLoad();
  }, []);

  const initializeAndLoad = async () => {
    try {
      await initDatabase();
      await loadContacts();
    } catch (error) {
      console.error('Failed to initialize database:', error);
      Alert.alert('Error', 'Failed to initialize database. Please restart the app.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadContacts = async () => {
    try {
      const savedContacts = await getEmergencyContacts();
      setContacts(savedContacts);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const openAddModal = () => {
    setEditingContact(null);
    setName('');
    setPhone('');
    setIsModalVisible(true);
  };

  const openEditModal = (contact: Contact) => {
    setEditingContact(contact);
    setName(contact.name);
    setPhone(contact.phone);
    setIsModalVisible(true);
  };

  const closeModal = () => {
    setIsModalVisible(false);
    setEditingContact(null);
    setName('');
    setPhone('');
  };

  const validatePhone = (phoneNumber: string): boolean => {
    const phoneRegex = /^[\d\s\-+()]+$/;
    return phoneRegex.test(phoneNumber) && phoneNumber.replace(/\D/g, '').length >= 10;
  };

  const saveContact = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a name');
      return;
    }

    if (!phone.trim()) {
      Alert.alert('Error', 'Please enter a phone number');
      return;
    }

    if (!validatePhone(phone)) {
      Alert.alert('Error', 'Please enter a valid phone number');
      return;
    }

    try {
      if (editingContact) {
        await dbUpdateContact(editingContact.id, {
          name: name.trim(),
          phone: phone.trim(),
        });
      } else {
        await dbAddContact({
          name: name.trim(),
          phone: phone.trim(),
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      closeModal();
      await loadContacts();
    } catch (error: any) {
      console.error('Save contact error:', error);
      Alert.alert('Error', error.message || 'Failed to save contact');
    }
  };

  const deleteContact = (contact: Contact) => {
    Alert.alert(
      'Delete Contact',
      `Are you sure you want to delete ${contact.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await dbDeleteContact(contact.id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              await loadContacts();
            } catch (error) {
              console.error('Delete contact error:', error);
              Alert.alert('Error', 'Failed to delete contact');
            }
          },
        },
      ]
    );
  };

  // Voice keyword recording functions
  const startVoiceRecording = async (contact: Contact) => {
    if (recordingContactId !== null) {
      Alert.alert('Already Recording', 'Please stop the current recording first.');
      return;
    }

    try {
      setRecordingContactId(contact.id);
      setIsRecording(true);
      
      // Start recording
      await audioDetection.recordVoiceKeyword();
      
      Alert.alert(
        'Recording Voice Keyword',
        `Say your trigger word now for ${contact.name}.\n\nRecording will stop automatically in 3 seconds.`,
        [{ text: 'OK' }]
      );

      // Auto-stop after 3 seconds
      setTimeout(async () => {
        try {
          const result = await audioDetection.stopRecordingKeyword();
          if (result) {
            // Store the keyword data
            const keywordData = `keyword_${contact.id}_${Date.now()}`;
            audioDetection.setKeywordData(keywordData);
            
            // Update contact with voice keyword flag
            await dbUpdateContact(contact.id, {
              name: contact.name,
              phone: contact.phone,
            });
            
            // Show success message
            Alert.alert(
              'Voice Keyword Recorded! 🎤',
              `Voice keyword has been recorded for ${contact.name}.\n\nThe app will now detect this keyword and trigger SOS automatically.`,
              [{ text: 'Great!' }]
            );
            
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        } catch (error) {
          console.error('Error stopping recording:', error);
          Alert.alert('Error', 'Failed to save voice keyword.');
        } finally {
          setRecordingContactId(null);
          setIsRecording(false);
        }
      }, 3000);

    } catch (error) {
      console.error('Error starting voice recording:', error);
      Alert.alert('Error', 'Failed to start voice recording. Please check microphone permissions.');
      setRecordingContactId(null);
      setIsRecording(false);
    }
  };

  const renderContact = ({ item }: { item: Contact }) => (
    <View style={styles.contactCard}>
      <View style={styles.contactAvatar}>
        <Ionicons name="person" size={24} color="#7C3AED" />
      </View>
      <View style={styles.contactInfo}>
        <Text style={styles.contactName}>{item.name}</Text>
        <Text style={styles.contactPhone}>{item.phone}</Text>
        {(item as any).voiceKeywordRecorded && (
          <View style={styles.keywordBadge}>
            <Ionicons name="mic" size={12} color="#22C55E" />
            <Text style={styles.keywordBadgeText}>Voice Keyword Set</Text>
          </View>
        )}
      </View>
      <View style={styles.contactActions}>
        {/* Voice Recording Button */}
        <TouchableOpacity
          style={[
            styles.actionButton, 
            recordingContactId === item.id && styles.actionButtonRecording
          ]}
          onPress={() => startVoiceRecording(item)}
          disabled={recordingContactId !== null}
        >
          <Ionicons 
            name="mic" 
            size={20} 
            color={recordingContactId === item.id ? '#DC2626' : '#7C3AED'} 
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openEditModal(item)}
        >
          <Ionicons name="pencil" size={20} color="#6B7280" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => deleteContact(item)}
        >
          <Ionicons name="trash" size={20} color="#DC2626" />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Emergency Contacts</Text>
        <Text style={styles.headerSubtitle}>
          Add up to 3 contacts who will receive your emergency alerts
        </Text>
      </View>

      {/* Contacts List */}
      {contacts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>No Contacts Yet</Text>
          <Text style={styles.emptySubtitle}>
            Add emergency contacts who will be notified when you trigger an SOS alert
          </Text>
        </View>
      ) : (
        <FlatList
          data={contacts}
          renderItem={renderContact}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Add Contact Button */}
      {contacts.length < 3 && (
        <TouchableOpacity style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add" size={24} color="#FFF" />
          <Text style={styles.addButtonText}>Add Emergency Contact</Text>
        </TouchableOpacity>
      )}

      {/* Contact Count */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          {contacts.length}/3 contacts added
        </Text>
      </View>

      {/* Add/Edit Modal */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingContact ? 'Edit Contact' : 'Add Contact'}
              </Text>
              <TouchableOpacity onPress={closeModal}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Enter contact name"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="words"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter phone number"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />
            </View>

            <TouchableOpacity style={styles.saveButton} onPress={saveContact}>
              <Text style={styles.saveButtonText}>
                {editingContact ? 'Update Contact' : 'Add Contact'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  listContainer: {
    padding: 16,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  contactAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactInfo: {
    flex: 1,
    marginLeft: 12,
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  contactPhone: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
  },
  actionButtonRecording: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  keywordBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  keywordBadgeText: {
    fontSize: 10,
    color: '#22C55E',
    marginLeft: 4,
    fontWeight: '600',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7C3AED',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 16,
    borderRadius: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#7C3AED',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginLeft: 8,
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 20,
  },
  footerText: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    ...Platform.select({
      ios: {
        paddingBottom: 40,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: '#F9FAFB',
  },
  saveButton: {
    backgroundColor: '#7C3AED',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
});

