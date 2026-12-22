import {
  signInWithCustomToken,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-database.js";

import {
  auth,
  db,
  callLookupBroker,
  callVerifyBrokerPin
} from "./firebase-config.js";

// --------------------------------------------------
// STEP 1: BROKER LOOKUP
// Uses Cloud Function instead of direct database read.
// --------------------------------------------------

/**
 * Look up broker by Broker ID or exact name.
 * Returns { brokerId, name, isActive } or null.
 */

export async function lookupBroker(identifier) {
  console.log("[LOOKUP] Original identifier:", identifier);
  console.log("[LOOKUP] Identifier type:", typeof identifier);

  const id = String(identifier ?? "").trim();

  console.log("[LOOKUP] Clean identifier:", JSON.stringify(id));

  if (!id) {
    throw new Error("Broker ID or name is empty before sending.");
  }

  try {
    const payload = { identifier: id };

    console.log("[LOOKUP] Sending payload:", payload);

    const result = await callLookupBroker(payload);

    console.log("[LOOKUP] Firebase response:", result.data);

    const data = result.data || {};

    if (!data.found) {
      return null;
    }

    return {
      brokerId: data.brokerId,
      name: data.name || "",
      isActive: data.isActive === true
    };
  } catch (error) {
    console.error("[LOOKUP] Firebase error code:", error.code);
    console.error("[LOOKUP] Firebase error message:", error.message);
    throw error;
  }
}


// --------------------------------------------------
// STEP 2: PIN VERIFICATION + SIGN IN
// --------------------------------------------------

/**
 * Verify broker PIN through Cloud Function.
 * Returns { ok: true } or { ok: false, code, message }.
 */
export async function loginWithPin(brokerId, pin) {

  if (!brokerId) {
    return {
      ok: false,
      code: "missing-broker-id",
      message: "Broker ID is required."
    };
  }

  if (!/^\d{4}$/.test(pin || "")) {
    return {
      ok: false,
      code: "invalid-pin-format",
      message: "PIN must be 4 digits."
    };
  }

  try {

    // Keep user signed in across browser sessions.
    await setPersistence(auth, browserLocalPersistence);

    // Verify PIN using Cloud Function.
    const result = await callVerifyBrokerPin({
      brokerId,
      pin
    });

    const data = result.data || {};

    if (!data.customToken) {
      return {
        ok: false,
        code: "no-token",
        message: "Login failed. Please try again."
      };
    }

    // Sign in using Firebase Custom Token.
    await signInWithCustomToken(auth, data.customToken);

    return {
      ok: true
    };

  } catch (err) {

    console.error("Broker PIN login error:", err);

    const code = err?.code || "unknown";
    const msg = err?.message || "Login failed.";

    if (code.includes("not-found")) {
      return {
        ok: false,
        code,
        message: "Broker not found."
      };
    }

    if (code.includes("permission-denied")) {
      return {
        ok: false,
        code,
        message: "This broker account is inactive."
      };
    }

    if (code.includes("resource-exhausted")) {
      return {
        ok: false,
        code,
        message: msg
      };
    }

    if (code.includes("invalid-argument")) {
      return {
        ok: false,
        code,
        message: "Incorrect PIN or invalid details."
      };
    }

    if (code.includes("failed-precondition")) {
      return {
        ok: false,
        code,
        message: msg
      };
    }

    return {
      ok: false,
      code,
      message: msg
    };
  }
}

// --------------------------------------------------
// SESSION HELPERS
// --------------------------------------------------

/**
 * Require an authenticated user.
 */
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

/**
 * Redirect authenticated users to dashboard.
 */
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

/**
 * Logout current broker.
 */
export async function logout() {

  await signOut(auth);

  window.location.href = "index.html";
}

// --------------------------------------------------
// FETCH LOGGED-IN BROKER RECORD
// --------------------------------------------------

/**
 * Fetch broker record using authenticated user's brokerId claim.
 */
export async function fetchMyBrokerRecord() {

  const user = auth.currentUser;

  if (!user) {
    return null;
  }

  try {

    // Read brokerId from Firebase custom claims.
    const tokenResult = await user.getIdTokenResult();

    const brokerId =
      tokenResult.claims && tokenResult.claims.brokerId;

    if (!brokerId) {
      return null;
    }

    // Fetch the broker's record after authentication.
    const snap = await get(
      ref(db, `Brokers/${brokerId}`)
    );

    if (!snap.exists()) {
      return null;
    }

    return {
      brokerId: snap.key,
      ...snap.val()
    };

  } catch (err) {

    console.error("Fetch broker record error:", err);

    throw err;
  }
}
