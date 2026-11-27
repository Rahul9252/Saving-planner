// AdMob banners. Ads need native code, which Expo Go doesn't include, so in Expo Go
// this renders nothing and the rest of the app works as before.
import React, { useEffect, useState } from 'react';
import { View, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

// ─── Put your real AdMob banner ad unit IDs here (leave '' to keep test ads) ───
const BANNER_IDS = {
  android: 'ca-app-pub-3878587534206731/1013490229',
  ios: 'ca-app-pub-3878587534206731/4332294849',
};
// App IDs go in app.json → plugins → react-native-google-mobile-ads.

const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Ads = null;
if (!IN_EXPO_GO) {
  try {
    Ads = require('react-native-google-mobile-ads');
  } catch {
    Ads = null;
  }
}

let readyPromise = null;

/** Consent form (where legally required) → iOS tracking prompt → start AdMob. Runs once. */
export function initAds() {
  if (!Ads) return Promise.resolve(false);
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    try {
      const consent = await Ads.AdsConsent.gatherConsent().catch(() => null);
      if (Platform.OS === 'ios') {
        try {
          const ATT = require('expo-tracking-transparency');
          await ATT.requestTrackingPermissionsAsync();
        } catch {}
      }
      if (consent && consent.canRequestAds === false) return false;
      await Ads.default().initialize();
      return true;
    } catch {
      return false;
    }
  })();
  return readyPromise;
}

function unitId() {
  const real = Platform.OS === 'ios' ? BANNER_IDS.ios : BANNER_IDS.android;
  return __DEV__ || !real ? Ads.TestIds.ADAPTIVE_BANNER : real;
}

/** Full-width adaptive banner. position: 'top' | 'bottom' (bottom adds a gap above the tab bar). */
export function AdBanner({ position = 'top' }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    initAds().then((ok) => alive && setReady(ok));
    return () => {
      alive = false;
    };
  }, []);

  if (!Ads || !ready || failed) return null;

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: '#F4F6FB',
        paddingTop: position === 'top' ? 4 : 2,
        paddingBottom: position === 'bottom' ? 8 : 4, // gap so taps on tabs don't hit the ad
      }}
    >
      <Ads.BannerAd
        unitId={unitId()}
        size={Ads.BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}
