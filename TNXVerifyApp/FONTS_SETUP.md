Inter font setup (Expo)

Goal: Use Inter across native and web builds.

1) Install packages (recommended):

```bash
cd TNXVerifyApp
npx expo install expo-font @expo-google-fonts/inter
```

2) Load fonts in `App.tsx` (example):

```tsx
import React from 'react';
import AppNavigator from './src/navigation/AppNavigator';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';

export default function App() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  if (!fontsLoaded) return null; // or a loading indicator

  return (
    <>
      <AppNavigator />
      <StatusBar style="auto" />
    </>
  );
}
```

3) Ensure `src/styles/theme.ts` uses `Inter` in `typography` (already updated).

Notes:
- Web uses the Google Fonts link in `src/style.html` (already added).
- If you prefer bundling fonts manually, download TTF files into `assets/fonts` and load them via `expo-font`.
- After installing packages, run `npx expo start -c` to clear Metro cache.
