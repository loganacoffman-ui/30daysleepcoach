const androidPushEnabled = process.env.ANDROID_PUSH_ENABLED === 'true';
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
if (androidPushEnabled && !googleServicesFile) {
  throw new Error('ANDROID_PUSH_ENABLED requires GOOGLE_SERVICES_JSON pointing to the Firebase Android config file.');
}

const appVariant = process.env.APP_VARIANT ?? 'production';
const variants = {
  development: {
    name: 'Sleep Coach Dev',
    scheme: 'thirtydaysleepcoach-dev',
    iosBundleIdentifier: 'com.30daysleepcoach.app.dev',
    androidPackage: 'com.thirtydaysleepcoach.app.dev',
  },
  production: {
    name: '30 Day Sleep Coach',
    scheme: 'thirtydaysleepcoach',
    iosBundleIdentifier: 'com.30daysleepcoach.app',
    androidPackage: 'com.thirtydaysleepcoach.app',
  },
};
const variant = variants[appVariant];

if (!variant) {
  throw new Error(
    `Unsupported APP_VARIANT "${appVariant}". Use "development" or "production".`,
  );
}

module.exports = {
  expo: {
    name: variant.name,
    slug: '30daysleepcoach',
    scheme: variant.scheme,
    version: '1.0.1',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'dark',
    ios: {
      supportsTablet: false,
      bundleIdentifier: variant.iosBundleIdentifier,
      usesAppleSignIn: true,
      config: {
        usesNonExemptEncryption: false,
      },
      // App-level privacy manifest. Third-party pods ship their own; this covers
      // the required-reason APIs that React Native and Expo modules use from the app target.
      privacyManifests: {
        NSPrivacyTracking: false,
        NSPrivacyTrackingDomains: [],
        NSPrivacyAccessedAPITypes: [
          {
            NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
            NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
          },
          {
            NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
            NSPrivacyAccessedAPITypeReasons: ['C617.1'],
          },
          {
            NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime',
            NSPrivacyAccessedAPITypeReasons: ['35F9.1'],
          },
          {
            NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
            NSPrivacyAccessedAPITypeReasons: ['E174.1'],
          },
        ],
      },
    },
    android: {
      package: variant.androidPackage,
      permissions: ['android.permission.health.READ_SLEEP'],
      blockedPermissions: androidPushEnabled ? [] : ['android.permission.POST_NOTIFICATIONS'],
      ...(androidPushEnabled ? { googleServicesFile } : {}),
      adaptiveIcon: {
        backgroundColor: '#010818',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      favicon: './assets/favicon.png',
    },
    extra: {
      appVariant,
      androidPushEnabled,
      eas: {
        projectId: '48f61526-b884-445b-aa4b-ffdcec6e4ade',
      },
    },
    plugins: [
      'expo-web-browser',
      './plugins/withHealthConnectRationale',
      'react-native-health-connect',
      'expo-apple-authentication',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 200,
          resizeMode: 'contain',
          // Matches the app icon's background so the moon sits on a seamless field.
          backgroundColor: '#020919',
        },
      ],
      [
        '@kingstinct/react-native-healthkit',
        {
          background: false,
          NSHealthShareUsageDescription:
            '30 Day Sleep Coach reads your sleep stages to calculate your Sleep Coach score and personalize coaching.',
          NSHealthUpdateUsageDescription:
            '30 Day Sleep Coach only reads sleep data from Apple Health and does not save any data to it.',
        },
      ],
      [
        'expo-notifications',
        {
          defaultChannel: 'daily-check-in',
          color: '#BDB5FF',
        },
      ],
      [
        'expo-build-properties',
        {
          android: { minSdkVersion: 28 },
          ios: {
            buildReactNativeFromSource: true,
            usePrecompiledModules: false,
          },
        },
      ],
    ],
  },
};
