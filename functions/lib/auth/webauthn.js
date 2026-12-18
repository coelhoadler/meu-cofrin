"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyAuthenticationResponseFn = exports.generateAuthenticationOptionsFn = exports.verifyRegistrationResponseFn = exports.generateRegistrationOptionsFn = void 0;
const https_1 = require("firebase-functions/v2/https");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const server_1 = require("@simplewebauthn/server");
// We store webauthn data in Firestore under "users/{userId}/webauthn" or a global "passkeys" collection.
// To login, we need to find the user by their email or directly prompt with no username if supported.
// Let's use a "users" collection.
exports.generateRegistrationOptionsFn = (0, https_1.onCall)(async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be authenticated to register a passkey.");
    }
    const userId = request.auth.uid;
    const tokenEmail = (_a = request.auth.token) === null || _a === void 0 ? void 0 : _a.email;
    const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
    const userDocRef = (0, firestore_1.getFirestore)().collection("users").doc(userId);
    // Busca passkeys existentes e (apenas se o token não trouxer o e-mail) os dados do usuário em paralelo
    const [credentialsSnap, userRecord] = await Promise.all([
        userDocRef.collection("passkeys").get(),
        tokenEmail ? Promise.resolve(null) : (0, auth_1.getAuth)().getUser(userId),
    ]);
    const userName = tokenEmail || (userRecord === null || userRecord === void 0 ? void 0 : userRecord.email) || userId;
    const excludeCredentials = credentialsSnap.docs.map((doc) => ({
        id: doc.id,
        type: "public-key",
    }));
    const options = await (0, server_1.generateRegistrationOptions)({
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
    return Object.assign(Object.assign({}, options), { uid: userId });
});
exports.verifyRegistrationResponseFn = (0, https_1.onCall)(async (request) => {
    var _a, _b;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be authenticated.");
    }
    const userId = request.auth.uid;
    const response = request.data.response;
    const userDocRef = (0, firestore_1.getFirestore)().collection("users").doc(userId);
    const userDoc = await userDocRef.get();
    const expectedChallenge = (_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.currentChallenge;
    if (!expectedChallenge) {
        throw new https_1.HttpsError("failed-precondition", "No challenge found.");
    }
    const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
    const origin = request.rawRequest.headers.origin || "http://localhost:4200";
    let verification;
    try {
        verification = await (0, server_1.verifyRegistrationResponse)({
            response,
            expectedChallenge,
            expectedOrigin: origin,
            expectedRPID: rpID,
        });
    }
    catch (error) {
        throw new https_1.HttpsError("invalid-argument", error.message);
    }
    if (verification.verified && verification.registrationInfo) {
        const { credential } = verification.registrationInfo;
        const credentialIdBase64url = credential.id;
        const transports = ((_b = response === null || response === void 0 ? void 0 : response.response) === null || _b === void 0 ? void 0 : _b.transports) ||
            credential.transports ||
            ["internal"];
        // Grava a credencial e limpa o challenge em um único batch atômico
        const batch = (0, firestore_1.getFirestore)().batch();
        const passkeyDocRef = userDocRef.collection("passkeys").doc(credentialIdBase64url);
        batch.set(passkeyDocRef, {
            publicKey: Buffer.from(credential.publicKey).toString("base64"),
            counter: credential.counter,
            transports,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
        batch.update(userDocRef, {
            currentChallenge: firestore_1.FieldValue.delete(),
        });
        await batch.commit();
        return { success: true, uid: userId };
    }
    return { success: false };
});
exports.generateAuthenticationOptionsFn = (0, https_1.onCall)(async (request) => {
    var _a, _b;
    const email = (_a = request.data) === null || _a === void 0 ? void 0 : _a.email;
    const providedUid = (_b = request.data) === null || _b === void 0 ? void 0 : _b.uid;
    if (!email && !providedUid) {
        throw new https_1.HttpsError("invalid-argument", "Email or UID is required.");
    }
    let uid = providedUid;
    if (!uid) {
        try {
            const user = await (0, auth_1.getAuth)().getUserByEmail(email);
            uid = user.uid;
        }
        catch (error) {
            throw new https_1.HttpsError("not-found", "User not found.");
        }
    }
    const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
    const userDocRef = (0, firestore_1.getFirestore)().collection("users").doc(uid);
    // Get user credentials
    let credentialsSnap = await userDocRef.collection("passkeys").get();
    // Fallback caso o uid em cache local esteja desatualizado em relação ao e-mail informado
    if (credentialsSnap.empty && providedUid && email) {
        try {
            const userByEmail = await (0, auth_1.getAuth)().getUserByEmail(email);
            if (userByEmail.uid !== uid) {
                uid = userByEmail.uid;
                credentialsSnap = await (0, firestore_1.getFirestore)().collection("users").doc(uid).collection("passkeys").get();
            }
        }
        catch (_c) {
            // Mantém o fluxo normal se o e-mail não for encontrado
        }
    }
    const allowCredentials = credentialsSnap.docs.map((doc) => {
        const savedTransports = doc.data().transports;
        return {
            id: doc.id,
            type: "public-key",
            transports: Array.isArray(savedTransports) && savedTransports.length > 0
                ? savedTransports
                : ["internal"],
        };
    });
    const options = await (0, server_1.generateAuthenticationOptions)({
        rpID,
        allowCredentials,
        userVerification: "preferred",
    });
    await (0, firestore_1.getFirestore)().collection("users").doc(uid).set({
        currentChallenge: options.challenge,
    }, { merge: true });
    return Object.assign(Object.assign({}, options), { uid });
});
exports.verifyAuthenticationResponseFn = (0, https_1.onCall)(async (request) => {
    var _a, _b, _c, _d;
    const email = (_a = request.data) === null || _a === void 0 ? void 0 : _a.email;
    const providedUid = (_b = request.data) === null || _b === void 0 ? void 0 : _b.uid;
    const response = (_c = request.data) === null || _c === void 0 ? void 0 : _c.response;
    if (!(response === null || response === void 0 ? void 0 : response.id)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid authentication response.");
    }
    let uid = providedUid;
    if (!uid) {
        if (!email) {
            throw new https_1.HttpsError("invalid-argument", "Email or UID is required.");
        }
        try {
            const user = await (0, auth_1.getAuth)().getUserByEmail(email);
            uid = user.uid;
        }
        catch (error) {
            throw new https_1.HttpsError("not-found", "User not found.");
        }
    }
    const userDocRef = (0, firestore_1.getFirestore)().collection("users").doc(uid);
    const credentialIdBase64url = response.id;
    const credDocRef = userDocRef.collection("passkeys").doc(credentialIdBase64url);
    // Busca documento do usuário (challenge) e credencial (chave pública) em paralelo
    const [userDoc, credDoc] = await Promise.all([
        userDocRef.get(),
        credDocRef.get(),
    ]);
    const expectedChallenge = (_d = userDoc.data()) === null || _d === void 0 ? void 0 : _d.currentChallenge;
    if (!expectedChallenge) {
        throw new https_1.HttpsError("failed-precondition", "No challenge found.");
    }
    if (!credDoc.exists) {
        throw new https_1.HttpsError("not-found", "Credential not found.");
    }
    const rpID = new URL(request.rawRequest.headers.origin || "http://localhost:4200").hostname;
    const origin = request.rawRequest.headers.origin || "http://localhost:4200";
    const credData = credDoc.data();
    // Verify
    let verification;
    try {
        verification = await (0, server_1.verifyAuthenticationResponse)({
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
    }
    catch (error) {
        throw new https_1.HttpsError("invalid-argument", error.message);
    }
    if (verification.verified && verification.authenticationInfo) {
        const batch = (0, firestore_1.getFirestore)().batch();
        batch.update(credDocRef, {
            counter: verification.authenticationInfo.newCounter,
        });
        batch.update(userDocRef, {
            currentChallenge: firestore_1.FieldValue.delete(),
        });
        // Executa o commit no Firestore e a geração do Custom Token em paralelo
        const [customToken] = await Promise.all([
            (0, auth_1.getAuth)().createCustomToken(uid),
            batch.commit(),
        ]);
        return { token: customToken, uid };
    }
    return { verified: false };
});
//# sourceMappingURL=webauthn.js.map