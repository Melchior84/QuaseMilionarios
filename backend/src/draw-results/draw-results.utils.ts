export function normalizeDrawKey(rawReference: string): string {
  const cleaned = (rawReference || '').trim();
  if (!cleaned) return '';

  // Se houver número de concurso (ex.: "Concurso 2810", "Nº 2810", "2810"), usa os dígitos sem zeros à esquerda
  const digitMatches = cleaned.match(/\d+/g);
  if (digitMatches && digitMatches.length > 0) {
    // Pega o maior bloco numérico (ex.: em "2026 - Concurso 2810" ou "Concurso 2810", último número costuma ser o concurso)
    const lastDigits = digitMatches[digitMatches.length - 1];
    return String(Number(lastDigits));
  }

  return cleaned
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function parseNormalizedDrawNumbers(raw: string): string[] {
  const tokens = (raw || '')
    .split(/[\s,;|-]+/)
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => (/^\d+$/.test(n) ? n.padStart(2, '0') : n.toUpperCase()));

  return Array.from(new Set(tokens)).sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });
}
