"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatarValorConta = exports.formatarMoeda = exports.parseValorConta = void 0;
/**
 * Converte valor numérico ou string formatada em BRL para número float.
 * Suporta formatos: 1234.56, "1.234,56", "3500,00", "R$ 1.234,56", "R$ 30", etc.
 */
function parseValorConta(valor) {
    if (!valor)
        return 0;
    if (typeof valor === "number")
        return Number.isFinite(valor) ? valor : 0;
    const cleanValue = String(valor)
        .trim()
        .replace(/R\$\s?/g, "")
        .replace(/\./g, "")
        .replace(",", ".");
    const numValue = parseFloat(cleanValue);
    return isNaN(numValue) ? 0 : numValue;
}
exports.parseValorConta = parseValorConta;
/**
 * Formata um número como moeda brasileira (BRL) com espaço regular após "R$".
 */
function formatarMoeda(valor) {
    const safeValor = Number.isFinite(valor) ? valor : 0;
    return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
    })
        .format(safeValor)
        .replace(/\u00A0/g, " ");
}
exports.formatarMoeda = formatarMoeda;
/**
 * Formata qualquer representação de valor de conta no padrão "R$ 3.500,00".
 */
function formatarValorConta(valor) {
    return formatarMoeda(parseValorConta(valor));
}
exports.formatarValorConta = formatarValorConta;
//# sourceMappingURL=formatacao.js.map