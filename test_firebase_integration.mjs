import fs from 'node:fs';
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));

const appA = initializeApp(config, 'test-app-a');
const authA = getAuth(appA);
const dbA = getFirestore(appA, config.firestoreDatabaseId);

const appB = initializeApp(config, 'test-app-b');
const authB = getAuth(appB);
const dbB = getFirestore(appB, config.firestoreDatabaseId);

const runId = Math.random().toString(36).slice(2, 10);
const emailA = `pth.usera.${runId}@example.com`;
const passA = 'TransitPass#2026';
const emailB = `pth.userb.${runId}@example.com`;
const passB = 'OtherPass#2026';

const results = [];
let uidA = null;
let uidB = null;
const createdTripIds = [];

async function runTest(num, name, fn) {
  try {
    const detail = await fn();
    results.push({ num, name, status: 'PASS', detail });
  } catch (err) {
    const msg = err?.code ? `${err.code}: ${err.message}` : err?.message || String(err);
    results.push({ num, name, status: 'FAIL', detail: msg });
  }
}

// 1. Frontend connects to Firebase (dev server + Firestore server connectivity)
await runTest(1, 'Frontend connects to Firebase', async () => {
  const res = await fetch('http://127.0.0.1:3000/');
  if (!res.ok) throw new Error(`Frontend HTTP ${res.status}`);
  const html = await res.text();
  if (!html.includes('<title>')) throw new Error('Invalid SPA HTML');

  try {
    await getDocFromServer(doc(dbA, 'test', 'connection'));
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.includes('client is offline')) {
      throw new Error('Firestore client is offline');
    }
    // permission-denied or not-found confirms live Firestore server reachability
  }
  return `Connected to project=${config.projectId}, db=${config.firestoreDatabaseId}`;
});

// 2. Signup works
await runTest(2, 'Signup works', async () => {
  const cred = await createUserWithEmailAndPassword(authA, emailA, passA);
  uidA = cred.user.uid;
  await updateProfile(cred.user, { displayName: 'Aarav Sharma' });
  return `Signed up uid=${uidA}`;
});

// 3. Login works (after initial logout)
await runTest(3, 'Login works', async () => {
  if (!uidA) throw new Error('Skipped: Signup did not complete');
  await signOut(authA);
  const cred = await signInWithEmailAndPassword(authA, emailA, passA);
  if (cred.user.uid !== uidA) throw new Error('UID mismatch on login');
  return `Logged in uid=${cred.user.uid}`;
});

// 4. Logout works
await runTest(4, 'Logout works', async () => {
  await signOut(authA);
  if (authA.currentUser !== null) throw new Error('currentUser not null after signOut');
  // Sign back in for profile/history tests
  if (uidA) {
    await signInWithEmailAndPassword(authA, emailA, passA);
  }
  return 'Signed out cleanly and confirmed auth.currentUser === null';
});

// 5. User profile saves
await runTest(5, 'User profile saves', async () => {
  if (!uidA) throw new Error('No authenticated user');
  const userRef = doc(dbA, 'users', uidA);
  await setDoc(userRef, {
    uid: uidA,
    full_name: 'Aarav Sharma',
    email: emailA,
    phone_number: '+91 9876543210',
    country: 'India',
    state: 'Delhi',
    city: 'New Delhi',
    address: 'North Campus Gate 1',
    postal_code: '110007',
    date_of_birth: '2002-05-14',
    profile_photo_url: '',
    preferred_language: 'en',
    high_contrast_mode: false,
    saved_route_ids: ['route_101'],
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  const snap = await getDoc(userRef);
  if (!snap.exists()) throw new Error('User profile document not found in Firestore');
  return `Saved users/${uidA}`;
});

// 6. Contact details update
await runTest(6, 'Contact details update', async () => {
  if (!uidA) throw new Error('No authenticated user');
  const userRef = doc(dbA, 'users', uidA);
  await updateDoc(userRef, {
    full_name: 'Aarav K. Sharma',
    phone_number: '+91 9811122233',
    country: 'India',
    state: 'Delhi',
    city: 'South Delhi',
    address: 'Hostel Block B, Campus Road',
    postal_code: '110016',
    date_of_birth: '2002-05-14',
    profile_photo_url: 'https://example.com/avatar.png',
    updated_at: serverTimestamp(),
  });
  const snap = await getDoc(userRef);
  const data = snap.data();
  if (data?.city !== 'South Delhi' || data?.phone_number !== '+91 9811122233') {
    throw new Error('Updated contact fields did not persist');
  }
  return 'Contact details updated and verified in Firestore';
});

// 7. Travel History saves
await runTest(7, 'Travel History saves', async () => {
  if (!uidA) throw new Error('No authenticated user');
  const tripId = `trip_test_${runId}`;
  createdTripIds.push(tripId);
  await setDoc(doc(dbA, 'travelHistory', tripId), {
    trip_id: tripId,
    uid: uidA,
    destination: 'Central Metro Junction',
    starting_location: 'University Main Gate',
    departure_date: '2026-12-12',
    return_date: '',
    number_of_travellers: 2,
    travel_category: 'City Bus',
    booking_id: null,
    booking_status: 'Upcoming',
    trip_description: 'Weekend study commute',
    images: [],
    trip_source: 'Manual',
    day_of_week: 'Saturday',
    is_weekend: true,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  return `Saved travelHistory/${tripId}`;
});

// 8. Previously saved history loads
await runTest(8, 'Previously saved history loads', async () => {
  if (!uidA) throw new Error('No authenticated user');
  const q = query(
    collection(dbA, 'travelHistory'),
    where('uid', '==', uidA),
    limit(20)
  );
  const snap = await getDocs(q);
  if (snap.empty) throw new Error('Expected saved travelHistory record, got empty');
  const found = snap.docs.some((d) => d.id === createdTripIds[0]);
  if (!found) throw new Error('Saved tripId missing from query');
  return `Loaded ${snap.size} trip(s) from Firestore`;
});

// 9. Manual trips can be edited and deleted
await runTest(9, 'Manual trips can be edited and deleted', async () => {
  if (!uidA || createdTripIds.length === 0) throw new Error('Missing trip');
  const tripId = createdTripIds[0];
  const tripRef = doc(dbA, 'travelHistory', tripId);

  await updateDoc(tripRef, {
    destination: 'Connaught Place Terminal',
    starting_location: 'University Main Gate',
    departure_date: '2026-12-12',
    return_date: '',
    number_of_travellers: 3,
    travel_category: 'Metro Rail',
    booking_status: 'Completed',
    trip_description: 'Edited trip in test',
    images: [],
    day_of_week: 'Saturday',
    is_weekend: true,
    updated_at: serverTimestamp(),
  });

  const edited = (await getDoc(tripRef)).data();
  if (edited?.destination !== 'Connaught Place Terminal' || edited?.booking_status !== 'Completed') {
    throw new Error('Manual trip edit did not persist');
  }

  // Create a second manual trip to keep for Test 11, then delete trip 1
  const tripId2 = `trip_persist_${runId}`;
  createdTripIds.push(tripId2);
  await setDoc(doc(dbA, 'travelHistory', tripId2), {
    trip_id: tripId2,
    uid: uidA,
    destination: 'IGI Airport T3',
    starting_location: 'Kashmere Gate',
    departure_date: '2026-12-13',
    return_date: '',
    number_of_travellers: 1,
    travel_category: 'City Bus',
    booking_id: null,
    booking_status: 'Upcoming',
    trip_description: 'Persistence verification trip',
    images: [],
    trip_source: 'Manual',
    day_of_week: 'Sunday',
    is_weekend: true,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });

  await deleteDoc(tripRef);
  const afterDel = await getDoc(tripRef);
  if (afterDel.exists()) throw new Error('Deleted manual trip still exists');
  return `Edited and deleted ${tripId}; persisted ${tripId2}`;
});

// 10. Database security works (unauthenticated & cross-user isolation + shadow field block)
await runTest(10, 'Database security works', async () => {
  // Unauthenticated reads/writes must always fail
  let unauthBlocked = 0;
  try {
    await getDoc(doc(dbB, 'users', 'some_user_1'));
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) unauthBlocked += 1;
  }
  try {
    await setDoc(doc(dbB, 'travelHistory', `unauth_${runId}`), {
      trip_id: `unauth_${runId}`,
      uid: 'some_user_1',
      destination: 'Test',
      starting_location: 'Test',
      departure_date: '2026-12-12',
      return_date: '',
      number_of_travellers: 1,
      travel_category: 'City Bus',
      booking_id: null,
      booking_status: 'Upcoming',
      trip_description: '',
      images: [],
      trip_source: 'Manual',
      day_of_week: 'Saturday',
      is_weekend: true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) unauthBlocked += 1;
  }
  try {
    await getDocs(query(collection(dbB, 'bookings'), limit(5)));
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) unauthBlocked += 1;
  }
  if (unauthBlocked !== 3) {
    throw new Error(`Expected 3 unauthenticated denials, got ${unauthBlocked}`);
  }

  if (!uidA) {
    throw new Error(
      'Unauthenticated reads/writes/lists denied (3/3); authenticated cross-user isolation check could not run because Email/Password sign-in is disabled in Firebase Console.'
    );
  }
  const credB = await createUserWithEmailAndPassword(authB, emailB, passB);
  uidB = credB.user.uid;

  // Cross-user read on users/{uidA} must fail
  let blockedRead = false;
  try {
    await getDoc(doc(dbB, 'users', uidA));
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) blockedRead = true;
  }
  if (!blockedRead) throw new Error('User B was allowed to read User A profile!');

  // Cross-user write on User A trip must fail
  let blockedWrite = false;
  try {
    await updateDoc(doc(dbB, 'travelHistory', createdTripIds[1]), {
      destination: 'Tampered',
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) blockedWrite = true;
  }
  if (!blockedWrite) throw new Error('User B was allowed to update User A trip!');

  // Shadow field write on User B own profile must fail
  let blockedShadow = false;
  try {
    await setDoc(doc(dbB, 'users', uidB), {
      uid: uidB,
      full_name: 'Meera Nair',
      email: emailB,
      phone_number: '',
      country: 'India',
      state: '',
      city: '',
      address: '',
      postal_code: '',
      date_of_birth: '',
      profile_photo_url: '',
      preferred_language: 'en',
      high_contrast_mode: false,
      saved_route_ids: [],
      isAdmin: true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) blockedShadow = true;
  }
  if (!blockedShadow) throw new Error('Shadow field isAdmin was accepted!');

  // Blanket list on /users must fail
  let blockedListUsers = false;
  try {
    await getDocs(query(collection(dbB, 'users'), limit(5)));
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission')) blockedListUsers = true;
  }
  if (!blockedListUsers) throw new Error('Blanket list on /users succeeded!');

  return 'Cross-user read/write, shadow field write, and /users list blocked with permission-denied';
});

// 11. User data remains available after logging out and logging back in
await runTest(11, 'User data remains available after logout/login', async () => {
  if (!uidA) throw new Error('No authenticated user');
  await signOut(authA);
  const cred = await signInWithEmailAndPassword(authA, emailA, passA);
  const profSnap = await getDoc(doc(dbA, 'users', cred.user.uid));
  const tripSnap = await getDocs(
    query(collection(dbA, 'travelHistory'), where('uid', '==', cred.user.uid), limit(20))
  );
  if (!profSnap.exists() || profSnap.data()?.city !== 'South Delhi') {
    throw new Error('User profile missing after re-login');
  }
  if (tripSnap.empty) {
    throw new Error('Saved travel history missing after re-login');
  }
  return `Restored profile (city=${profSnap.data().city}) and ${tripSnap.size} trip(s) after re-login`;
});

// Cleanup test documents & temporary auth users
try {
  if (uidA && authA.currentUser) {
    for (const tid of createdTripIds) {
      await deleteDoc(doc(dbA, 'travelHistory', tid)).catch(() => {});
    }
    await deleteDoc(doc(dbA, 'users', uidA)).catch(() => {});
    await authA.currentUser.delete().catch(() => {});
  }
  if (uidB && authB.currentUser) {
    await deleteDoc(doc(dbB, 'users', uidB)).catch(() => {});
    await authB.currentUser.delete().catch(() => {});
  }
} catch {
  // Ignore cleanup errors
}

console.log('\n=== Firebase Live Integration Test Report ===');
let passed = 0;
for (const r of results) {
  if (r.status === 'PASS') passed += 1;
  console.log(`[${r.status}] Test ${String(r.num).padStart(2, '0')} - ${r.name}: ${r.detail}`);
}
console.log(`\nSummary: ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
