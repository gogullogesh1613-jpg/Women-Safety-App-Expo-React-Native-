import AsyncStorage from '@react-native-async-storage/async-storage';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  voiceKeywordRecorded?: boolean;
  voiceKeywordData?: string; // Base64 encoded audio data for comparison
}

const CONTACTS_KEY = '@women_safety_contacts';
const SETTINGS_KEY = '@women_safety_settings';

export interface AppSettings {
  detectionEnabled: boolean;
  detectionSensitivity: number; // 0-100
  countdownSeconds: number;
  autoCallEnabled: boolean;
}

const defaultSettings: AppSettings = {
  detectionEnabled: false,
  detectionSensitivity: 50,
  countdownSeconds: 30,
  autoCallEnabled: false,
};

// Helper to safely parse JSON
const safeJsonParse = (data: string | null, defaultValue: any): any => {
  if (!data) return defaultValue;
  try {
    return JSON.parse(data);
  } catch (error) {
    console.error('JSON parse error:', error);
    return defaultValue;
  }
};

export const Storage = {
  // Emergency Contacts
  async getContacts(): Promise<EmergencyContact[]> {
    try {
      const data = await AsyncStorage.getItem(CONTACTS_KEY);
      const contacts = safeJsonParse(data, []);
      return Array.isArray(contacts) ? contacts : [];
    } catch (error) {
      console.error('Error getting contacts:', error);
      return [];
    }
  },

  async saveContacts(contacts: EmergencyContact[]): Promise<boolean> {
    try {
      if (!Array.isArray(contacts)) {
        console.error('Invalid contacts data');
        return false;
      }
      await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
      return true;
    } catch (error) {
      console.error('Error saving contacts:', error);
      return false;
    }
  },

  async addContact(contact: EmergencyContact): Promise<EmergencyContact[]> {
    const contacts = await this.getContacts();
    if (contacts.length >= 3) {
      throw new Error('Maximum 3 contacts allowed');
    }
    
    // Validate contact
    if (!contact.name || !contact.phone) {
      throw new Error('Invalid contact: name and phone are required');
    }
    
    const newContact = {
      ...contact,
      id: contact.id || Date.now().toString(),
      name: String(contact.name).trim(),
      phone: String(contact.phone).trim(),
    };
    
    contacts.push(newContact);
    const success = await this.saveContacts(contacts);
    if (!success) {
      throw new Error('Failed to save contacts');
    }
    return contacts;
  },

  async updateContact(contact: EmergencyContact): Promise<EmergencyContact[]> {
    const contacts = await this.getContacts();
    const index = contacts.findIndex((c) => c.id === contact.id);
    if (index !== -1) {
      contacts[index] = {
        ...contact,
        name: String(contact.name).trim(),
        phone: String(contact.phone).trim(),
      };
      await this.saveContacts(contacts);
    }
    return contacts;
  },

  async deleteContact(id: string): Promise<EmergencyContact[]> {
    const contacts = await this.getContacts();
    const filtered = contacts.filter((c) => c.id !== id);
    await this.saveContacts(filtered);
    return filtered;
  },

  // App Settings
  async getSettings(): Promise<AppSettings> {
    try {
      const data = await AsyncStorage.getItem(SETTINGS_KEY);
      const parsed = safeJsonParse(data, {});
      return { ...defaultSettings, ...parsed };
    } catch (error) {
      console.error('Error getting settings:', error);
      return defaultSettings;
    }
  },

  async saveSettings(settings: AppSettings): Promise<boolean> {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch (error) {
      console.error('Error saving settings:', error);
      return false;
    }
  },
  
  // Clear all data (useful for debugging)
  async clearAll(): Promise<boolean> {
    try {
      await AsyncStorage.removeItem(CONTACTS_KEY);
      await AsyncStorage.removeItem(SETTINGS_KEY);
      return true;
    } catch (error) {
      console.error('Error clearing data:', error);
      return false;
    }
  },
};

