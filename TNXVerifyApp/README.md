# TNXVerify React Native App

A cross-platform mobile application for TNXVerify services, built with React Native and Expo.

## Features

- 🔐 User Authentication (Login/Register/OTP)
- 📊 Dashboard with balance and activity overview
- 📱 Virtual number management (buy, rent, monitor)
- 💳 Account recharge with multiple payment methods
- 📈 Transaction history and analytics
- 👤 User profile management
- 🔧 API tools for developers
- ❓ FAQ and support

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Expo CLI
- iOS Simulator (for iOS development) or Android Studio (for Android development)

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm start
   ```

3. Run on device/emulator:
   - For iOS: `npm run ios`
   - For Android: `npm run android`
   - For web: `npm run web`

## Project Structure

```
src/
├── navigation/          # Navigation configuration
├── screens/            # Screen components
│   ├── auth/          # Authentication screens
│   └── main/          # Main app screens
├── services/          # API services and utilities
└── types/             # TypeScript type definitions
```

## API Integration

The app integrates with the existing TNXVerify PHP backend through REST APIs. Update the `BASE_URL` in `src/services/ApiService.ts` to match your backend URL.

## Key Components

### Authentication Flow
- LoginScreen: Email/password authentication
- RegisterScreen: User registration
- OTPScreen: Email verification with OTP

### Main Screens
- DashboardScreen: Overview of balance, numbers, and recent activity
- NumbersScreen: Virtual number management
- RechargeScreen: Account funding with multiple payment options
- TransactionsScreen: Transaction history with filtering
- ProfileScreen: User profile and settings
- APIToolsScreen: Developer API testing tools
- FAQScreen: Frequently asked questions

## Cross-Platform Compatibility

This app is built with React Native and Expo, ensuring compatibility with:
- iOS 11+
- Android API 21+
- Web browsers (via Expo Web)

## Security Features

- JWT token-based authentication
- Secure storage of auth tokens
- Encrypted API communications
- Input validation and sanitization

## Contributing

1. Follow the existing code style and structure
2. Test on both iOS and Android platforms
3. Ensure API calls are properly handled with error states
4. Update documentation for any new features

## Support

For support or questions, please contact the development team or refer to the FAQ section in the app.