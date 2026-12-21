import {
  signInWithCustomToken,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import { ref, get } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-database.js";
import { auth, db, callVerifyBrokerPin } from "./firebase-config.js";

// ---------- Step 1: broker ID lookup (display-only) ----------

/**
 * Look up a broker record by brokerId OR by exact name.
 * Returns { brokerId, name, isActive } or null.
 *
 * NOTE: This is a *display-only* lookup so the user sees the broker's name
 * on the PIN screen. It is NOT authentication. The Cloud Function
 * `verifyBrokerPin` is the only place PINs are checked.
 */
export async function lookupBroker(identifier) {
  const id = (identifier || "").trim();
  if (!id) return null;

  // Try exact brokerId match first
  const snap = await get(ref(db, `Brokers/${id}`));
  if (snap.exists()) {
    const v = snap.val();
    return {
      brokerId: snap.key,
      name: v.name || "",
      isActive: v.isActive === true,
    };
  }

  // Fallback: name match (case-insensitive exact match on name)
  // Brokers are few (dozens). A bounded scan is fine.
  // If the broker table grows, add an index on `name` and use orderByChild.
  const { query, orderByChild, equalTo, get: getQ } = await import(
    "https://www.gstatic.com/firebasejs/10.13.0/firebase-database.js"
  );
  const q = query(ref(db, "Brokers"), orderByChild("name"), equalTo(id));
  const snapQ = await getQ(q);
  if (snapQ.exists()) {
    const entries = snapQ.val();
    const firstKey = Object.keys(entries)[0];
    const v = entries[firstKey];
    return {
      brokerId: firstKey,
      name: v.name || "",
      isActive: v.isActive === true,
    };
  }
  return null;
}

// ---------- Step 2: PIN verification + sign-in ----------

/**
 * Verify the broker's PIN via the Cloud Function and sign in.
 * Returns { ok: true } or { ok: false, code, message }.
 */
export async function loginWithPin(brokerId, pin) {
  // Basic client-side validation of the PIN shape
  if (!/^\d{4}$/.test(pin)) {
    return { ok: false, code: "invalid-pin-format", message: "PIN must be 4 digits." };
  }
  try {
    // Ensure persistence across browser sessions
    await setPersistence(auth, browserLocalPersistence);

    // Call the function. The function does bcrypt verification, rate limiting,
    // and returns a custom token on success.
    const result = await callVerifyBrokerPin({ brokerId, pin });
    const data = result.data || {};
    if (!data.customToken) {
      return { ok: false, code: "no-token", message: "Login failed." };
    }
    await signInWithCustomToken(auth, data.customToken);
    return { ok: true };
  } catch (err) {
    // Cloud Function errors come through with .code and .message
    const code = err && err.code ? err.code : "unknown";
    const msg = err && err.message ? err.message : "Login failed.";
    // Map common codes to user-friendly messages.
    if (code.includes("not-found")) return { ok: false, code, message: "Broker not found." };
    if (code.includes("permission-denied")) return { ok: false, code, message: "This broker account is inactive." };
    if (code.includes("resource-exhausted")) return { ok: false, code, message: msg || "Too many attempts. Try again later." };
    return { ok: false, code, message: msg };
  }
}

// ---------- Session helpers ----------

export function requireAuth(redirectTo = "index.html") {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      if (!user) {
        window.location.href = redirectTo;
        resolve(null);
      } else {
        resolve(user);
      }
    });
  });
}

export function redirectIfAuthenticated(to = "dashboard.html") {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      if (user) {
        window.location.href = to;
        resolve(user);
      } else {
        resolve(null);
      }
    });
  });
}

export async function logout() {
  await signOut(auth);
  window.location.href = "index.html";
}

/**
 * Fetch the broker's own record using the authenticated user's brokerId claim.
 * Requires the Cloud Function to have set the `brokerId` custom claim on the
 * broker's auth user. Returns the broker record, or null.
 */
export async function fetchMyBrokerRecord() {
  const user = auth.currentUser;
  if (!user) return null;
  // Try to read the brokerId from the custom claim
  const tokenResult = await user.getIdTokenResult();
  const brokerId = tokenResult.claims && tokenResult.claims.brokerId;
  if (!brokerId) return null;
  const snap = await get(ref(db, `Brokers/${brokerId}`));
  if (!snap.exists()) return null;
  return { brokerId: snap.key, ...snap.val() };
}
