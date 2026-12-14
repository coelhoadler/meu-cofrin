/**
 * Converte valor numérico ou string formatada em BRL para número float.
 * Suporta formatos: 1234.56, "1.234,56", "3500,00", "R$ 1.234,56", "R$ 30", etc.
 */
export function parseValorConta(valor: string | number | null | undefined): number {
  if (!valor) return 0;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const cleanValue = String(valor)
    .trim()
    .replace(/R\$\s?/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const numValue = parseFloat(cleanValue);
  return isNaN(numValue) ? 0 : numValue;
}

/**
 * Formata um número como moeda brasileira (BRL) com espaço regular após "R$".
 */
export function formatarMoeda(valor: number): string {
  const safeValor = Number.isFinite(valor) ? valor : 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  })
    .format(safeValor)
    .replace(/\u00A0/g, " ");
}

/**
 * Formata qualquer representação de valor de conta no padrão "R$ 3.500,00".
 */
export function formatarValorConta(valor: string | number | null | undefined): string {
  return formatarMoeda(parseValorConta(valor));
}
