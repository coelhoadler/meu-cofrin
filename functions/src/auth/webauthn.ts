import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";

// We store webauthn data in Firestore under "users/{userId}/webauthn" or a global "passkeys" collection.
// To login, we need to find the user by their email or directly prompt with no username if supported.
// Let's use a "users" collection.

export const generateRegistrationOptionsFn = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated to register a passkey.");
  }

  const userId = request.auth.uid;
  const tokenEmail = request.auth.token?.email;
  const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
  const userDocRef = admin.firestore().collection("users").doc(userId);

  // Busca passkeys existentes e (apenas se o token não trouxer o e-mail) os dados do usuário em paralelo
  const [credentialsSnap, userRecord] = await Promise.all([
    userDocRef.collection("passkeys").get(),
    tokenEmail ? Promise.resolve(null) : admin.auth().getUser(userId),
  ]);

  const userName = tokenEmail || userRecord?.email || userId;
  const excludeCredentials = credentialsSnap.docs.map((doc) => ({
    id: doc.id,
    type: "public-key" as const,
  }));

  const options = await generateRegistrationOptions({
    rpName: "Meu Cofrin",
    rpID,
    userID: new Uint8Array(Buffer.from(userId)),
    userName,
    attestationType: "none",
    excludeCredentials,
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });

  // Save challenge to verify later
  await userDocRef.set({
      currentChallenge: options.challenge,
    }, { merge: true });

    return { ...options, uid: userId };
  });

  export const verifyRegistrationResponseFn = onCall(async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "User must be authenticated.");
    }

    const userId = request.auth.uid;
    const response = request.data.response;

    const userDocRef = admin.firestore().collection("users").doc(userId);
    const userDoc = await userDocRef.get();
    const expectedChallenge = userDoc.data()?.currentChallenge;

    if (!expectedChallenge) {
      throw new HttpsError("failed-precondition", "No challenge found.");
    }

    const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
    const origin = request.rawRequest.headers.origin || "http://localhost:4200";

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      });
    } catch (error: any) {
      throw new HttpsError("invalid-argument", error.message);
    }

    if (verification.verified && verification.registrationInfo) {
      const { credential } = verification.registrationInfo;
      const credentialIdBase64url = credential.id;
      const transports =
        response?.response?.transports ||
        credential.transports ||
        ["internal"];

        // Grava a credencial e limpa o challenge em um único batch atômico
        const batch = admin.firestore().batch();
        const passkeyDocRef = userDocRef.collection("passkeys").doc(credentialIdBase64url);

        batch.set(passkeyDocRef, {
          publicKey: Buffer.from(credential.publicKey).toString("base64"),
          counter: credential.counter,
          transports,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

    batch.update(userDocRef, {
            currentChallenge: admin.firestore.FieldValue.delete(),
          });

          await batch.commit();

          return { success: true, uid: userId };
        }

  return { success: false };
      });

      export const generateAuthenticationOptionsFn = onCall(async (request) => {
          const email = request.data?.email;
          const providedUid = request.data?.uid;

          if (!email && !providedUid) {
            throw new HttpsError("invalid-argument", "Email or UID is required.");
          }

            let uid: string = providedUid;
            if (!uid) {
              try {
                const user = await admin.auth().getUserByEmail(email);
                uid = user.uid;
              } catch (error) {
                throw new HttpsError("not-found", "User not found.");
              }
            }

            const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
            const userDocRef = admin.firestore().collection("users").doc(uid);

            // Get user credentials
            let credentialsSnap = await userDocRef.collection("passkeys").get();

            // Fallback caso o uid em cache local esteja desatualizado em relação ao e-mail informado
            if (credentialsSnap.empty && providedUid && email) {
              try {
                const userByEmail = await admin.auth().getUserByEmail(email);
                if (userByEmail.uid !== uid) {
                  uid = userByEmail.uid;
                  credentialsSnap = await admin.firestore().collection("users").doc(uid).collection("passkeys").get();
                }
              } catch {
                // Mantém o fluxo normal se o e-mail não for encontrado
              }
            }

            const allowCredentials = credentialsSnap.docs.map((doc) => {
              const savedTransports = doc.data().transports;
              return {
                id: doc.id,
                type: "public-key" as const,
                transports: Array.isArray(savedTransports) && savedTransports.length > 0
                  ? savedTransports
                  : ["internal"],
              };
            });

            const options = await generateAuthenticationOptions({
              rpID,
              allowCredentials,
              userVerification: "preferred",
            } as any);

  await admin.firestore().collection("users").doc(uid).set({
                currentChallenge: options.challenge,
              }, { merge: true });

              return { ...options, uid };
            });

            export const verifyAuthenticationResponseFn = onCall(async (request) => {
              const email = request.data?.email;
              const providedUid = request.data?.uid;
              const response = request.data?.response;

                if (!response?.id) {
                  throw new HttpsError("invalid-argument", "Invalid authentication response.");
                }

                let uid: string = providedUid;
                if (!uid) {
                  if (!email) {
                    throw new HttpsError("invalid-argument", "Email or UID is required.");
                  }
                  try {
                    const user = await admin.auth().getUserByEmail(email);
                    uid = user.uid;
                  } catch (error) {
                    throw new HttpsError("not-found", "User not found.");
                  }
                }

                const userDocRef = admin.firestore().collection("users").doc(uid);
                const credentialIdBase64url = response.id;
                const credDocRef = userDocRef.collection("passkeys").doc(credentialIdBase64url);

                // Busca documento do usuário (challenge) e credencial (chave pública) em paralelo
                const [userDoc, credDoc] = await Promise.all([
                  userDocRef.get(),
                  credDocRef.get(),
                ]);

                const expectedChallenge = userDoc.data()?.currentChallenge;

                if (!expectedChallenge) {
                  throw new HttpsError("failed-precondition", "No challenge found.");
                }

                if (!credDoc.exists) {
                  throw new HttpsError("not-found", "Credential not found.");
                }

                const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
                const origin = request.rawRequest.headers.origin || "http://localhost:4200";
                const credData = credDoc.data()!;

                // Verify
                let verification;
                try {
                  verification = await verifyAuthenticationResponse({
                    response,
                    expectedChallenge,
                    expectedOrigin: origin,
                    expectedRPID: rpID,
                    credential: {
                      id: credentialIdBase64url,
                      publicKey: new Uint8Array(Buffer.from(credData.publicKey, "base64")),
                      counter: credData.counter,
                      transports: credData.transports,
                  },
    });
          } catch (error: any) {
            throw new HttpsError("invalid-argument", error.message);
          }

          if (verification.verified && verification.authenticationInfo) {
    const batch = admin.firestore().batch();
              batch.update(credDocRef, {
                counter: verification.authenticationInfo.newCounter,
              });
    batch.update(userDocRef, {
                  currentChallenge: admin.firestore.FieldValue.delete(),
                });

                // Executa o commit no Firestore e a geração do Custom Token em paralelo
                const [customToken] = await Promise.all([
                  admin.auth().createCustomToken(uid),
                  batch.commit(),
                ]);

                return { token: customToken, uid };
              }

  return { verified: false };
            });
