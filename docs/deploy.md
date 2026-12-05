# Android APK deployment

Install and authenticate with EAS, then build the Android preview APK:

```powershell
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

Download the generated `.apk` from the EAS build page or CLI output and install it on Android. Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in the EAS environment before building.
