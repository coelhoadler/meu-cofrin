"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificarUsuariosInativos = void 0;
const scheduler_1 = require("firebase-functions/v2/scheduler");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const logger = require("firebase-functions/logger");
const params_1 = require("firebase-functions/params");
const postmark = require("postmark");
const emailApiKey = (0, params_1.defineSecret)("POSTMARK_MEU_COFRIN_SERVER_TOKEN");
/**
 * Cloud Function agendada para rodar de 15 em 15 dias (dias 1 e 15 de cada mês às 09:00 BRT).
 * Busca usuários na coleção 'users' que possuem 'lastAccessAt' há mais de 15 dias
 * e envia um e-mail de reengajamento ("Sentimos sua falta").
 */
exports.notificarUsuariosInativos = (0, scheduler_1.onSchedule)({
    schedule: "0 9 1,15 * *",
    timeZone: "America/Sao_Paulo",
    secrets: [emailApiKey],
}, async (event) => {
    const db = (0, firestore_1.getFirestore)();
    // Data limite: 15 dias atrás a partir de agora
    const limite15Dias = new Date();
    limite15Dias.setDate(limite15Dias.getDate() - 15);
    try {
        // Consulta documentos em 'users' onde lastAccessAt é anterior ou igual a 15 dias atrás
        const snapshot = await db.collection("users")
            .where("lastAccessAt", "<=", limite15Dias)
            .get();
        if (snapshot.empty) {
            logger.info("Nenhum usuário inativo há mais de 15 dias foi encontrado.");
            return;
        }
        const emails = [];
        const validDocs = snapshot.docs.filter((doc) => {
            const userData = doc.data();
            return userData.notificacoesEmail !== false && userData.emailNotificationsEnabled !== false;
        });
        for (let i = 0; i < validDocs.length; i += 100) {
            const chunk = validDocs.slice(i, i + 100);
            const userIdentifiers = chunk.map((doc) => ({ uid: doc.id }));
            try {
                const authUsersResult = await (0, auth_1.getAuth)().getUsers(userIdentifiers);
                for (const authUser of authUsersResult.users) {
                    if (authUser.email) {
                        const doc = chunk.find((d) => d.id === authUser.uid);
                        if (doc) {
                            const userData = doc.data();
                            const userId = doc.id;
                            const nomeCompleto = authUser.displayName || userData.nome || "Usuário";
                            const primeiroNome = nomeCompleto.split(" ")[0];
                            const unsubscribeUrl = `https://meu-cofrin.app.br/unsubscribe?email=${encodeURIComponent(authUser.email)}&userId=${userId}`;
                            emails.push({
                                From: "naoresponder@meu-cofrin.app.br",
                                To: authUser.email,
                                TemplateId: 46163306,
                                TemplateModel: {
                                    primeiro_nome: primeiroNome,
                                    unsubscribe_url: unsubscribeUrl,
                                },
                                Headers: [
                                    {
                                        Name: "List-Unsubscribe",
                                        Value: `<https://meu-cofrin.app.br/unsubscribe?email=${encodeURIComponent(authUser.email)}&userId=${userId}>`
                                    },
                                    {
                                        Name: "List-Unsubscribe-Post",
                                        Value: "List-Unsubscribe=One-Click"
                                    }
                                ],
                                MessageStream: "outbound"
                            });
                        }
                    }
                }
                for (const notFoundUser of authUsersResult.notFound) {
                    const uid = notFoundUser.uid || "desconhecido";
                    logger.warn(`Erro ao buscar dados de autenticação para o usuário ${uid}: Usuário não encontrado no Auth.`);
                }
            }
            catch (authError) {
                logger.warn(`Erro ao buscar dados de autenticação em lote:`, authError);
            }
        }
        if (emails.length > 0) {
            const client = new postmark.ServerClient(emailApiKey.value());
            await client.sendEmailBatchWithTemplates(emails);
            logger.info(`E-mails de reengajamento enviados com sucesso via Postmark para ${emails.length} usuário(s) inativo(s).`);
        }
        else {
            logger.info("Nenhum usuário com e-mail verificado para notificar.");
        }
    }
    catch (error) {
        logger.error("Erro ao processar notificação de usuários inativos:", error);
    }
});
//# sourceMappingURL=notificarUsuariosInativos.js.map