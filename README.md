# Women Safety App 🛡️

A mobile application built with **Expo** and **React Native** to enhance women's safety. The app provides emergency SOS alerts, real-time location sharing, and quick access to trusted contacts during critical situations.

---

## Features

- **SOS Emergency Alert** — One-tap SOS button that instantly notifies trusted contacts with your live location
- **Real-Time Location Sharing** — Shares precise GPS coordinates via SMS during emergencies
- **Trusted Contacts Management** — Add, edit, and manage emergency contacts stored locally with SQLite
- **Sound Detection** — Microphone-based detection of emergency sounds/screams to auto-trigger alerts
- **Haptic Feedback** — Tactile confirmation on SOS activation
- **Dark / Light Mode** — Automatic theme based on system preference
- **Offline-First** — Core features work without an internet connection using local storage

---

## Tech Stack

| Technology | Purpose |
|---|---|
| Expo ~54 | App framework & build tooling |
| React Native 0.81 | Cross-platform UI |
| Expo Router | File-based navigation |
| expo-location | GPS location access |
| expo-sms | Send emergency SMS |
| expo-av | Microphone / audio detection |
| expo-sqlite | Local contact storage |
| expo-haptics | Haptic feedback |
| React Native Reanimated | Smooth animations |
| AsyncStorage | Persistent app settings |

---

## Screens

- **Home** — SOS trigger button and quick-action panel
- **Contacts** — Manage trusted emergency contacts
- **Settings** — Configure alert preferences and permissions

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- Android emulator / iOS simulator, or a physical device with [Expo Go](https://expo.dev/go)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/women-safety-app.git
cd women-safety-app

# Install dependencies
npm install
```

### Running the App

```bash
# Start the Expo dev server
npx expo start
```

Then scan the QR code with Expo Go, or press:
- `a` — open on Android emulator
- `i` — open on iOS simulator
- `w` — open in browser

### Build for Android

```bash
npx expo run:android
```

### Build for iOS

```bash
npx expo run:ios
```

---

## Permissions

The app requests the following permissions:

| Permission | Reason |
|---|---|
| `ACCESS_FINE_LOCATION` | Send precise GPS coordinates in SOS alerts |
| `ACCESS_COARSE_LOCATION` | Fallback location for alerts |
| `SEND_SMS` | Deliver emergency messages to trusted contacts |
| `RECORD_AUDIO` | Detect emergency sounds/screams |
| `CALL_PHONE` | Emergency call functionality |
| `VIBRATE` | Haptic feedback on SOS activation |

---

## Project Structure

```
women-safety-app/
├── app/
│   ├── (tabs)/
│   │   ├── index.tsx        # Home / SOS screen
│   │   ├── contacts.tsx     # Trusted contacts
│   │   └── settings.tsx     # App settings
│   ├── _layout.tsx          # Root layout
│   └── modal.tsx            # Modal screen
├── components/              # Reusable UI components
├── constants/               # Theme colors and config
├── hooks/                   # Custom React hooks
├── utils/                   # Helper functions
├── assets/                  # Images and fonts
└── app.json                 # Expo configuration
```

---

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you'd like to change.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

> Built with ❤️ to help keep women safe.
