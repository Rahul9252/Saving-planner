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

// Status shown in Settings → Ads, so you can see why ads aren't showing.
let adStatus = IN_EXPO_GO ? 'Ads are off inside Expo Go (they only work in the APK / store app).' : 'Not started yet';
export const getAdStatus = () => adStatus;
const setStatus = (s) => {
  adStatus = s;
};

/** Consent form (where legally required) → iOS tracking prompt → start AdMob. Runs once. */
export function initAds() {
  if (!Ads) return Promise.resolve(false);
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    try {
      setStatus('Starting ads…');
      const consent = await Ads.AdsConsent.gatherConsent().catch(() => null);
      if (Platform.OS === 'ios') {
        try {
          const ATT = require('expo-tracking-transparency');
          await ATT.requestTrackingPermissionsAsync();
        } catch {}
      }
      if (consent && consent.canRequestAds === false) {
        setStatus('Ads blocked: consent not given.');
        return false;
      }
      await (Ads.default || Ads.MobileAds)().initialize();
      setStatus('Ads started. Waiting for the first ad…');
      return true;
    } catch (e) {
      setStatus(`Ads failed to start: ${e?.message || e}`);
      readyPromise = null;
      return false;
    }
  })();
  return readyPromise;
}

function unitId(testMode) {
  const real = Platform.OS === 'ios' ? BANNER_IDS.ios : BANNER_IDS.android;
  return __DEV__ || testMode || !real ? Ads.TestIds.ADAPTIVE_BANNER : real;
}

/** Full-width adaptive banner. position: 'top' | 'bottom' (bottom adds a gap above the tab bar). */
export function AdBanner({ position = 'top', testMode = false }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Retry a failed banner after a minute (new AdMob apps often have no ads at first)
  useEffect(() => {
    if (!failed) return;
    const t = setTimeout(() => {
      setFailed(false);
      setAttempt((a) => a + 1);
    }, 60000);
    return () => clearTimeout(t);
  }, [failed]);

  // Switching test mode reloads the banner
  useEffect(() => {
    setFailed(false);
    setAttempt((a) => a + 1);
  }, [testMode]);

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
        key={`${attempt}-${testMode}`}
        unitId={unitId(testMode)}
        size={Ads.BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdLoaded={() => setStatus(`Ad showing ✓ (${testMode ? 'test ads' : 'real ads'})`)}
        onAdFailedToLoad={(e) => {
          setStatus(
            `No ad (${testMode ? 'test' : 'real'}): ${e?.code || ''} ${e?.message || ''}`.trim() +
              (testMode ? '' : '. A new app that is not on Play Store gets few or no real ads. Try "Show test ads".')
          );
          setFailed(true);
        }}
      />
    </View>
  );
}

// ─── Rewarded ad (unlocks the growth chart for 24 hours) ─────────────────────
// Put your AdMob *Rewarded* ad unit IDs here. While empty, real users get the chart for free.
const REWARDED_IDS = {
  android: '',
  ios: '',
};

/** True if a rewarded ad can be shown (real ID set, or test mode / dev). */
export function rewardedAvailable(testMode) {
  if (!Ads) return false;
  const real = Platform.OS === 'ios' ? REWARDED_IDS.ios : REWARDED_IDS.android;
  return !!(real || testMode || __DEV__);
}

/** Loads and shows a rewarded ad. Resolves 'earned' | 'closed' | 'unavailable'. */
export async function showRewarded(testMode) {
  if (!rewardedAvailable(testMode)) return 'unavailable';
  const ok = await initAds();
  if (!ok) return 'unavailable';
  const real = Platform.OS === 'ios' ? REWARDED_IDS.ios : REWARDED_IDS.android;
  const id = __DEV__ || testMode || !real ? Ads.TestIds.REWARDED : real;
  const ad = Ads.RewardedAd.createForAdRequest(id);
  return new Promise((resolve) => {
    let earned = false;
    let done = false;
    const subs = [];
    const finish = (result) => {
      if (done) return;
      done = true;
      subs.forEach((u) => u && u());
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish('unavailable'), 20000);
    subs.push(ad.addAdEventListener(Ads.RewardedAdEventType.LOADED, () => {
      clearTimeout(timer);
      ad.show().catch(() => finish('unavailable'));
    }));
    subs.push(ad.addAdEventListener(Ads.RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
    }));
    subs.push(ad.addAdEventListener(Ads.AdEventType.CLOSED, () => finish(earned ? 'earned' : 'closed')));
    subs.push(ad.addAdEventListener(Ads.AdEventType.ERROR, () => finish('unavailable')));
    ad.load();
  });
}
