import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'women_safety.db';

let db: SQLite.SQLiteDatabase | null = null;

// Initialize database connection
export const initDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (db) return db;
  
  db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  
  // Create tables
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    
    -- User Profile Table
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      phone TEXT,
      email TEXT,
      date_of_birth TEXT,
      address TEXT,
      blood_type TEXT,
      medical_conditions TEXT,
      emergency_notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    -- Emergency Contacts Table
    CREATE TABLE IF NOT EXISTS emergency_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT 1,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      relationship TEXT,
      is_primary INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES user_profile(id)
    );
    
    -- App Settings Table
    CREATE TABLE IF NOT EXISTS app_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT 1,
      detection_enabled INTEGER DEFAULT 0,
      detection_sensitivity INTEGER DEFAULT 50,
      countdown_seconds INTEGER DEFAULT 30,
      auto_call_enabled INTEGER DEFAULT 0,
      auto_sms_enabled INTEGER DEFAULT 1,
      location_tracking_enabled INTEGER DEFAULT 1,
      silent_mode INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES user_profile(id)
    );
    
    -- Alert History Table
    CREATE TABLE IF NOT EXISTS alert_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT 1,
      alert_type TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      address TEXT,
      triggered_at TEXT DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'triggered',
      notes TEXT
    );
    
    -- Location History Table
    CREATE TABLE IF NOT EXISTS location_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT 1,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      accuracy REAL,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    -- Safe Places Table
    CREATE TABLE IF NOT EXISTS safe_places (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT 1,
      name TEXT NOT NULL,
      address TEXT,
      latitude REAL,
      longitude REAL,
      phone TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // Insert default settings if not exist
  const settings = await db.getFirstAsync('SELECT * FROM app_settings WHERE user_id = 1');
  if (!settings) {
    await db.runAsync(
      'INSERT INTO app_settings (user_id, detection_enabled, detection_sensitivity, countdown_seconds, auto_call_enabled, auto_sms_enabled, location_tracking_enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [1, 0, 50, 30, 0, 1, 1]
    );
  }
  
  // Insert default user profile if not exist
  const user = await db.getFirstAsync('SELECT * FROM user_profile WHERE id = 1');
  if (!user) {
    await db.runAsync(
      'INSERT INTO user_profile (name, phone) VALUES (?, ?)',
      ['User', '']
    );
  }
  
  console.log('Database initialized successfully');
  return db;
};

// Get database instance
export const getDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (!db) {
    return await initDatabase();
  }
  return db;
};

// ==================== USER PROFILE ====================

export interface UserProfile {
  id: number;
  name: string;
  phone: string;
  email: string;
  date_of_birth: string;
  address: string;
  blood_type: string;
  medical_conditions: string;
  emergency_notes: string;
  created_at: string;
  updated_at: string;
}

export const getUserProfile = async (): Promise<UserProfile | null> => {
  const database = await getDatabase();
  const result = await database.getFirstAsync<UserProfile>('SELECT * FROM user_profile WHERE id = 1');
  return result || null;
};

export const updateUserProfile = async (profile: Partial<UserProfile>): Promise<void> => {
  const database = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];
  
  if (profile.name !== undefined) { fields.push('name = ?'); values.push(profile.name); }
  if (profile.phone !== undefined) { fields.push('phone = ?'); values.push(profile.phone); }
  if (profile.email !== undefined) { fields.push('email = ?'); values.push(profile.email); }
  if (profile.date_of_birth !== undefined) { fields.push('date_of_birth = ?'); values.push(profile.date_of_birth); }
  if (profile.address !== undefined) { fields.push('address = ?'); values.push(profile.address); }
  if (profile.blood_type !== undefined) { fields.push('blood_type = ?'); values.push(profile.blood_type); }
  if (profile.medical_conditions !== undefined) { fields.push('medical_conditions = ?'); values.push(profile.medical_conditions); }
  if (profile.emergency_notes !== undefined) { fields.push('emergency_notes = ?'); values.push(profile.emergency_notes); }
  
  if (fields.length > 0) {
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(1); // user_id
    
    await database.runAsync(
      `UPDATE user_profile SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  }
};

// ==================== EMERGENCY CONTACTS ====================

export interface EmergencyContact {
  id: number;
  user_id: number;
  name: string;
  phone: string;
  relationship: string;
  is_primary: number;
  created_at: string;
  updated_at: string;
}

export const getEmergencyContacts = async (): Promise<EmergencyContact[]> => {
  const database = await getDatabase();
  const contacts = await database.getAllAsync<EmergencyContact>(
    'SELECT * FROM emergency_contacts WHERE user_id = 1 ORDER BY is_primary DESC, id ASC'
  );
  return contacts;
};

export const addEmergencyContact = async (contact: {
  name: string;
  phone: string;
  relationship?: string;
  is_primary?: boolean;
}): Promise<number> => {
  const database = await getDatabase();
  
  // Check max contacts (3)
  const count = await database.getFirstAsync<{count: number}>(
    'SELECT COUNT(*) as count FROM emergency_contacts WHERE user_id = 1'
  );
  if (count && count.count >= 3) {
    throw new Error('Maximum 3 contacts allowed');
  }
  
  const result = await database.runAsync(
    'INSERT INTO emergency_contacts (user_id, name, phone, relationship, is_primary) VALUES (?, ?, ?, ?, ?)',
    [1, contact.name, contact.phone, contact.relationship || '', contact.is_primary ? 1 : 0]
  );
  
  return result.lastInsertRowId;
};

export const updateEmergencyContact = async (id: number, contact: Partial<EmergencyContact>): Promise<void> => {
  const database = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];
  
  if (contact.name !== undefined) { fields.push('name = ?'); values.push(contact.name); }
  if (contact.phone !== undefined) { fields.push('phone = ?'); values.push(contact.phone); }
  if (contact.relationship !== undefined) { fields.push('relationship = ?'); values.push(contact.relationship); }
  if (contact.is_primary !== undefined) { fields.push('is_primary = ?'); values.push(contact.is_primary); }
  
  if (fields.length > 0) {
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    
    await database.runAsync(
      `UPDATE emergency_contacts SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  }
};

export const deleteEmergencyContact = async (id: number): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM emergency_contacts WHERE id = ?', [id]);
};

// ==================== APP SETTINGS ====================

export interface AppSettings {
  id: number;
  user_id: number;
  detection_enabled: number;
  detection_sensitivity: number;
  countdown_seconds: number;
  auto_call_enabled: number;
  auto_sms_enabled: number;
  location_tracking_enabled: number;
  silent_mode: number;
}

export const getAppSettings = async (): Promise<AppSettings> => {
  const database = await getDatabase();
  const settings = await database.getFirstAsync<AppSettings>(
    'SELECT * FROM app_settings WHERE user_id = 1'
  );
  return settings || {
    id: 1,
    user_id: 1,
    detection_enabled: 0,
    detection_sensitivity: 50,
    countdown_seconds: 30,
    auto_call_enabled: 0,
    auto_sms_enabled: 1,
    location_tracking_enabled: 1,
    silent_mode: 0
  };
};

export const updateAppSettings = async (settings: Partial<AppSettings>): Promise<void> => {
  const database = await getDatabase();
  const fields: string[] = [];
  const values: any[] = [];
  
  if (settings.detection_enabled !== undefined) { fields.push('detection_enabled = ?'); values.push(settings.detection_enabled); }
  if (settings.detection_sensitivity !== undefined) { fields.push('detection_sensitivity = ?'); values.push(settings.detection_sensitivity); }
  if (settings.countdown_seconds !== undefined) { fields.push('countdown_seconds = ?'); values.push(settings.countdown_seconds); }
  if (settings.auto_call_enabled !== undefined) { fields.push('auto_call_enabled = ?'); values.push(settings.auto_call_enabled); }
  if (settings.auto_sms_enabled !== undefined) { fields.push('auto_sms_enabled = ?'); values.push(settings.auto_sms_enabled); }
  if (settings.location_tracking_enabled !== undefined) { fields.push('location_tracking_enabled = ?'); values.push(settings.location_tracking_enabled); }
  if (settings.silent_mode !== undefined) { fields.push('silent_mode = ?'); values.push(settings.silent_mode); }
  
  if (fields.length > 0) {
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(1);
    
    await database.runAsync(
      `UPDATE app_settings SET ${fields.join(', ')} WHERE user_id = ?`,
      values
    );
  }
};

// ==================== ALERT HISTORY ====================

export interface AlertHistory {
  id: number;
  user_id: number;
  alert_type: string;
  latitude: number;
  longitude: number;
  address: string;
  triggered_at: string;
  status: string;
  notes: string;
}

export const addAlertHistory = async (alert: {
  alert_type: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  status?: string;
  notes?: string;
}): Promise<number> => {
  const database = await getDatabase();
  const result = await database.runAsync(
    'INSERT INTO alert_history (user_id, alert_type, latitude, longitude, address, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [1, alert.alert_type, alert.latitude || null, alert.longitude || null, alert.address || '', alert.status || 'triggered', alert.notes || '']
  );
  return result.lastInsertRowId;
};

export const getAlertHistory = async (limit: number = 50): Promise<AlertHistory[]> => {
  const database = await getDatabase();
  return await database.getAllAsync<AlertHistory>(
    'SELECT * FROM alert_history WHERE user_id = 1 ORDER BY triggered_at DESC LIMIT ?',
    [limit]
  );
};

export const updateAlertStatus = async (id: number, status: string): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync('UPDATE alert_history SET status = ? WHERE id = ?', [status, id]);
};

// ==================== LOCATION HISTORY ====================

export interface LocationRecord {
  id: number;
  user_id: number;
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
}

export const addLocationRecord = async (location: {
  latitude: number;
  longitude: number;
  accuracy?: number;
}): Promise<number> => {
  const database = await getDatabase();
  const result = await database.runAsync(
    'INSERT INTO location_history (user_id, latitude, longitude, accuracy) VALUES (?, ?, ?, ?)',
    [1, location.latitude, location.longitude, location.accuracy || null]
  );
  return result.lastInsertRowId;
};

export const getLocationHistory = async (limit: number = 100): Promise<LocationRecord[]> => {
  const database = await getDatabase();
  return await database.getAllAsync<LocationRecord>(
    'SELECT * FROM location_history WHERE user_id = 1 ORDER BY timestamp DESC LIMIT ?',
    [limit]
  );
};

// ==================== SAFE PLACES ====================

export interface SafePlace {
  id: number;
  user_id: number;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  created_at: string;
}

export const getSafePlaces = async (): Promise<SafePlace[]> => {
  const database = await getDatabase();
  return await database.getAllAsync<SafePlace>(
    'SELECT * FROM safe_places WHERE user_id = 1 ORDER BY id DESC'
  );
};

export const addSafePlace = async (place: {
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
}): Promise<number> => {
  const database = await getDatabase();
  const result = await database.runAsync(
    'INSERT INTO safe_places (user_id, name, address, latitude, longitude, phone) VALUES (?, ?, ?, ?, ?, ?)',
    [1, place.name, place.address || '', place.latitude || null, place.longitude || null, place.phone || '']
  );
  return result.lastInsertRowId;
};

export const deleteSafePlace = async (id: number): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM safe_places WHERE id = ?', [id]);
};

// ==================== UTILITY ====================

export const clearAllData = async (): Promise<void> => {
  const database = await getDatabase();
  await database.execAsync(`
    DELETE FROM emergency_contacts;
    DELETE FROM alert_history;
    DELETE FROM location_history;
    DELETE FROM safe_places;
  `);
  // Reset settings to defaults
  await database.runAsync(
    'UPDATE app_settings SET detection_enabled = 0, detection_sensitivity = 50, countdown_seconds = 30, auto_call_enabled = 0, auto_sms_enabled = 1, location_tracking_enabled = 1, silent_mode = 0 WHERE user_id = 1'
  );
  // Reset user profile
  await database.runAsync(
    'UPDATE user_profile SET name = ?, phone = ?, email = ?, date_of_birth = ?, address = ?, blood_type = ?, medical_conditions = ?, emergency_notes = ? WHERE id = 1',
    ['User', '', '', '', '', '', '', '']
  );
};

export const exportAllData = async (): Promise<{
  user: UserProfile | null;
  contacts: EmergencyContact[];
  settings: AppSettings;
  alerts: AlertHistory[];
  safePlaces: SafePlace[];
}> => {
  const [user, contacts, settings, alerts, safePlaces] = await Promise.all([
    getUserProfile(),
    getEmergencyContacts(),
    getAppSettings(),
    getAlertHistory(),
    getSafePlaces()
  ]);
  
  return { user, contacts, settings, alerts, safePlaces };
};

