import * as SecureStore from "expo-secure-store";
import * as LocalAuthentication from "expo-local-authentication";

const ENABLED_KEY = "moedas.appLock.enabled";
const PIN_KEY = "moedas.appLock.pin";

// A local device lock, not a second auth system — the PIN never leaves
// the device and is unrelated to the user's actual Supabase password.
// SecureStore is hardware-backed encrypted storage (Keychain/Keystore), so
// storing the raw PIN there (rather than a hash) is still reasonable for
// this purpose and avoids pulling in a hashing dependency for a 4-6 digit
// code compared only against itself, locally, on the same device.
export async function isAppLockEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(ENABLED_KEY)) === "1";
}

export async function hasBiometricHardware(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && isEnrolled;
}

export async function enableAppLock(pin: string): Promise<void> {
  await SecureStore.setItemAsync(PIN_KEY, pin);
  await SecureStore.setItemAsync(ENABLED_KEY, "1");
}

export async function disableAppLock(): Promise<void> {
  await SecureStore.deleteItemAsync(ENABLED_KEY);
  await SecureStore.deleteItemAsync(PIN_KEY);
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await SecureStore.getItemAsync(PIN_KEY);
  return stored !== null && stored === pin;
}

export async function authenticateWithBiometrics(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Desbloquear a Moedas",
    cancelLabel: "Cancelar",
    disableDeviceFallback: true,
  });
  return result.success;
}
