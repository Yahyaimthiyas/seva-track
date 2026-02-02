# Tools and Technologies Used in SevaTrack

This document provides a comprehensive list of all tools, frameworks, libraries, and technologies used in the SevaTrack project.

---

## 📱 Frontend (Mobile Application)

### Core Framework
| Tool | Version | Purpose |
|------|---------|---------|
| **React** | 19.0.0 | JavaScript library for building user interfaces |
| **React Native** | 0.79.5 | Framework for building native mobile apps using React |
| **Expo** | ~53.0.22 | Platform for building and deploying React Native apps |
| **TypeScript** | ~5.8.3 | Typed superset of JavaScript for type safety |

### Navigation & Routing
| Tool | Version | Purpose |
|------|---------|---------|
| **Expo Router** | ~5.1.6 | File-based routing for React Native and web apps |
| **React Navigation Native** | ^7.0.14 | Core navigation library for React Native |
| **React Navigation Native Stack** | ^7.2.0 | Stack navigator for screen transitions |
| **React Navigation Bottom Tabs** | ^7.2.0 | Bottom tab navigation component |
| **React Navigation Drawer** | ^7.1.1 | Drawer/sidebar navigation component |
| **React Navigation Elements** | ^2.3.8 | Shared UI elements for navigation |

### UI Components & Styling
| Tool | Version | Purpose |
|------|---------|---------|
| **Expo Vector Icons** | ^14.1.0 | Icon sets (MaterialIcons, FontAwesome, etc.) |
| **Expo Linear Gradient** | ~14.1.5 | Linear gradient backgrounds |
| **Expo Blur** | ~14.1.5 | Blur effects for UI elements |
| **Expo Symbols** | ~0.4.5 | SF Symbols for iOS |
| **React Native Reanimated** | ~3.17.4 | Advanced animations library |
| **React Native Gesture Handler** | ~2.24.0 | Gesture recognition and handling |
| **React Native Safe Area Context** | 5.4.0 | Safe area handling for notches/insets |
| **Expo Status Bar** | ~2.2.3 | Status bar configuration |
| **Expo System UI** | ~5.0.11 | System UI customization |

### Media & Assets
| Tool | Version | Purpose |
|------|---------|---------|
| **Expo Image** | ~2.4.0 | Optimized image component |
| **Expo Image Picker** | ~16.1.4 | Access device camera roll and camera |
| **Expo Image Manipulator** | ~13.1.7 | Image editing and manipulation |
| **Expo Camera** | ~16.1.11 | Camera access and photo/video capture |
| **Expo AV** | ~15.1.7 | Audio and video playback |
| **Expo Audio** | ^1.0.13 | Audio recording and playback |
| **Expo Video** | ^3.0.11 | Video player component |
| **Expo Font** | ~13.3.2 | Custom font loading |
| **Expo Document Picker** | ~13.1.6 | Document/file selection |

### Location & Maps
| Tool | Version | Purpose |
|------|---------|---------|
| **Expo Location** | ~18.1.6 | GPS location services |
| **React Native Maps** | 1.20.1 | Map component (Google Maps/Apple Maps) |

### Device Features
| Tool | Version | Purpose |
|------|---------|---------|
| **Expo Haptics** | ~14.1.4 | Haptic feedback (vibrations) |
| **Expo Speech** | ~13.1.7 | Text-to-speech functionality |
| **Expo Crypto** | ^15.0.6 | Cryptographic functions |
| **Expo Constants** | ~17.1.7 | System constants and app config |
| **React Native NetInfo** | ^11.4.1 | Network connectivity detection |

### Storage & Data Management
| Tool | Version | Purpose |
|------|---------|---------|
| **AsyncStorage** | ^2.2.0 | Asynchronous, persistent key-value storage |
| **Expo File System** | ~18.1.11 | File system access and management |

### Backend Integration
| Tool | Version | Purpose |
|------|---------|---------|
| **Firebase** | ^12.2.1 | Backend-as-a-Service (Authentication, Firestore, Storage) |

### Web Support
| Tool | Version | Purpose |
|------|---------|---------|
| **React DOM** | 19.0.0 | React for web applications |
| **React Native Web** | ~0.20.0 | Run React Native components on web |
| **Expo Web Browser** | ~14.2.0 | In-app browser functionality |
| **React Native WebView** | 13.13.5 | Embed web content in the app |

### Utilities & Polyfills
| Tool | Version | Purpose |
|------|---------|---------|
| **buffer** | ^6.0.3 | Buffer polyfill for React Native |
| **process** | ^0.11.10 | Process polyfill for Node.js APIs |
| **util** | ^0.12.5 | Utility functions polyfill |
| **vm-browserify** | ^1.1.2 | VM module polyfill |
| **readable-stream** | ^4.5.2 | Streams polyfill |
| **react-native-url-polyfill** | ^2.0.0 | URL polyfill for React Native |
| **react-native-get-random-values** | ^1.11.0 | Cryptographic random values |
| **react-native-randombytes** | ^3.6.2 | Random bytes generation |

### Navigation & Linking
| Tool | Version | Purpose |
|------|---------|---------|
| **Expo Linking** | ~7.1.7 | Deep linking and URL handling |
| **Expo Splash Screen** | ~0.30.10 | Splash screen management |
| **React Native Screens** | ~4.11.1 | Native screen optimization |

---

## 🖥️ Backend (Server)

### Core Framework
| Tool | Version | Purpose |
|------|---------|---------|
| **Node.js** | - | JavaScript runtime environment |
| **Express** | ^4.19.2 | Web application framework |
| **TypeScript** | ^5.6.2 | Type-safe backend development |

### Database
| Tool | Version | Purpose |
|------|---------|---------|
| **MongoDB** | ^6.9.0 | NoSQL database for data storage |

### Authentication & Security
| Tool | Version | Purpose |
|------|---------|---------|
| **bcryptjs** | ^2.4.3 | Password hashing and encryption |
| **jsonwebtoken** | ^9.0.2 | JWT token generation and verification |

### Middleware & Utilities
| Tool | Version | Purpose |
|------|---------|---------|
| **CORS** | ^2.8.5 | Cross-Origin Resource Sharing |
| **Morgan** | ^1.10.0 | HTTP request logger |
| **Multer** | ^1.4.5-lts.1 | File upload handling |
| **dotenv** | ^16.4.5 | Environment variable management |

---

## 🛠️ Development Tools

### Build & Bundling
| Tool | Version | Purpose |
|------|---------|---------|
| **Metro** | - | JavaScript bundler for React Native |
| **Babel** | ^7.25.2 | JavaScript compiler |
| **@babel/plugin-transform-class-static-block** | ^7.28.3 | Babel plugin for class static blocks |

### Development Servers
| Tool | Version | Purpose |
|------|---------|---------|
| **tsx** | ^4.19.1 | TypeScript execution for Node.js |
| **ts-node** | ^10.9.2 | TypeScript execution environment |
| **Nodemon** | ^3.1.7 | Auto-restart server on file changes |

### Code Quality
| Tool | Version | Purpose |
|------|---------|---------|
| **ESLint** | ^9.25.0 | JavaScript/TypeScript linting |
| **eslint-config-expo** | ~9.2.0 | Expo-specific ESLint configuration |

### Node.js Polyfills
| Tool | Version | Purpose |
|------|---------|---------|
| **rn-nodeify** | ^10.3.0 | Add Node.js polyfills to React Native |

---

## 🌐 External Services & APIs

| Service | Purpose |
|---------|---------|
| **Firebase Authentication** | User authentication and authorization |
| **Firebase Firestore** | Cloud NoSQL database |
| **Firebase Storage** | Cloud file storage |
| **Google Maps API** | Location and mapping services |
| **Expo Tunnel** | Development server tunneling |

---

## 📦 Package Managers

| Tool | Purpose |
|------|---------|
| **npm** | Node package manager |
| **npx** | Package runner tool |

---

## 🎯 Expo Plugins

The following Expo plugins are configured in `app.json`:

1. **expo-router** - File-based routing
2. **expo-splash-screen** - Custom splash screen
3. **expo-location** - Location permissions and services
4. **expo-image-picker** - Photo/camera access
5. **expo-av** - Microphone access for voice input
6. **expo-font** - Custom font loading
7. **expo-web-browser** - In-app browser functionality

---

## 📱 Platform Support

| Platform | Status |
|----------|--------|
| **Android** | ✅ Full support |
| **iOS** | ✅ Full support |
| **Web** | ✅ Static export with Metro bundler |

---

## 🔐 Permissions Required

### Android
- `RECORD_AUDIO` - Audio recording for voice reports
- `CAMERA` - Camera access for photo capture
- `ACCESS_FINE_LOCATION` - Precise location tracking
- `ACCESS_COARSE_LOCATION` - Approximate location tracking

### iOS
- Location access (always and when in use)
- Photo library access
- Microphone access
- Camera access

---

## 🏗️ Project Structure

```
MyFirstApp3/
├── app/                    # Expo Router pages
├── assets/                 # Images, fonts, and static files
├── components/             # Reusable React components
├── constants/              # App constants and configuration
├── hooks/                  # Custom React hooks
├── scripts/                # Build and automation scripts
├── server/                 # Backend API server
│   └── src/               # Server source code
├── app.json               # Expo configuration
├── package.json           # Frontend dependencies
└── tsconfig.json          # TypeScript configuration
```

---

## 📝 Summary

**SevaTrack** is built using a **modern tech stack** combining:
- **React Native + Expo** for cross-platform mobile development
- **Firebase** for backend services
- **Node.js + Express + MongoDB** for custom API server
- **TypeScript** for type safety across the entire stack
- **30+ Expo modules** for device features and native capabilities

This comprehensive toolset enables rapid development while maintaining code quality, performance, and cross-platform compatibility.
