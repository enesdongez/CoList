// Web ve mobilde aynı kopya olarak durur (src/lib, mobile/lib). Birini değiştirirsen diğerini de değiştir.

// foldTurkish kullanılmaz: ı/i ayrımı kalkınca "sıkma", "götür" gibi masum kelimeler de yakalanır.
const TR_EXACT = new Set([
  'sik', 'siki', 'sikim', 'sikin', 'siken', 'sikiş', 'göt', 'götü', 'götün', 'götüne', 'götler', 'götlek',
  'piç', 'piçi', 'piçin', 'piçler', 'pic', 'amına', 'amını', 'amk', 'amq', 'aq', 'oç', 'yarak', 'yarağım', 'yarağı',
]);
const TR_PREFIXES = [
  'orospu', 'oruspu', 'siktir', 'sikeyim', 'sikerim', 'sikerler', 'sikik', 'sikti', 'yarrak', 'yarrağ', 'yarrag',
  'amcık', 'amcik', 'amınako', 'aminako', 'pezevenk', 'kahpe', 'ibne', 'gavat', 'şerefsiz', 'serefsiz', 'götveren',
  'yavşak', 'yavsak', 'taşşak', 'tassak', 'kaltak', 'porno',
];
const EN_EXACT = new Set(['shit', 'shitty', 'bullshit', 'cunt', 'cunts', 'slut', 'sluts', 'whore', 'whores', 'fag', 'fags', 'porn']);
const EN_PREFIXES = ['fuck', 'motherfuck', 'bitch', 'asshole', 'nigger', 'nigga', 'faggot'];

function tokens(lowered: string): string[] {
  return lowered
    .split(/[^a-zçğıöşü]+/)
    .filter(Boolean)
    // "siktiiiir" gibi uzatmalar
    .map((word) => word.replace(/(.)\1{2,}/g, '$1'));
}

const matches = (words: string[], exact: Set<string>, prefixes: string[]) =>
  words.some((word) => exact.has(word) || prefixes.some((prefix) => word.startsWith(prefix)));

export function hasObjectionableText(input: string): boolean {
  const text = input.normalize('NFC');
  const turkish = tokens(text.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase());
  const plain = tokens(text.replace(/İ/g, 'i').toLowerCase());
  return (
    matches(turkish, TR_EXACT, TR_PREFIXES) ||
    // Türkçe klavye olmadan büyük harfle yazılanlar: "SIKTIR"
    matches(plain, EN_EXACT, [...EN_PREFIXES, 'siktir', 'pezevenk', 'serefsiz', 'ibne'])
  );
}

export function assertCleanText(...texts: Array<string | undefined>): void {
  if (texts.some((text) => text && hasObjectionableText(text))) {
    throw new Error('Metinde uygunsuz bir kelime var. Lütfen değiştirip tekrar deneyin.');
  }
}
