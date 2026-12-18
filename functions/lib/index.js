"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("firebase-admin/app");
(0, app_1.initializeApp)();
__exportStar(require("./scheduled/notificarContasVencendo"), exports);
__exportStar(require("./scheduled/notificarContasPorEmail"), exports);
__exportStar(require("./scheduled/consolidarResumosMensais"), exports);
__exportStar(require("./scheduled/notificarUsuariosInativos"), exports);
__exportStar(require("./scheduled/enviarResumoMovimentacoes"), exports);
__exportStar(require("./scheduled/replicarContasRecorrentes"), exports);
__exportStar(require("./testNotificarUsuariosInativos"), exports);
__exportStar(require("./testReplicarContasRecorrentes"), exports);
__exportStar(require("./auth/webauthn"), exports);
__exportStar(require("./triggers/onContaWritten"), exports);
__exportStar(require("./notifications/unsubscribe"), exports);
//# sourceMappingURL=index.js.map