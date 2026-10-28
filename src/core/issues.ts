/**
 * Ayrıştırma ve sınıflandırma sorunları. Çekirdek dilden bağımsızdır:
 * kullanıcıya gösterilecek metni arayüz `code` ve `detail`'den üretir.
 */
export type IssueCode =
  | 'syntax' // math.js sözdizimi hatası; detail = math.js mesajı
  | 'unsupported' // desteklenmeyen yapı; detail = yapı adı (ör. "factorial")
  | 'unknown-function' // detail = fonksiyon adı
  | 'arity' // detail = fonksiyon adı
  | 'multiple-equals'
  | 'tuple-size' // detail = bileşen sayısı
  | 'mixed-variables' // detail = değişkenler, ör. "t,u"
  | 'unexpected-variable' // detail = değişken adı
  | 'reserved-name' // detail = ad
  | 'needs-equation' // x, y, z'nin üçü de var ama eşitlik yok
  | 'not-an-object' // koordinat içermeyen, adsız ifade
  | 'named-expression' // f = x^2 + y gibi: adlı ama koordinat içeren skaler
  | 'invalid-equation' // eşitliğin bir tarafında üçlü ya da vektör
  | 'undefined-symbol' // detail = tanımsız adlar, ör. "a,b"
  | 'cycle' // parametreler birbirine dairesel bağlı; detail = ad
  | 'duplicate-name' // aynı parametre birden çok kez tanımlı; detail = ad
  | 'invalid-value' // parametre değeri sayı değil (1/0 gibi)
  | 'invalid-point' // segment/vector argümanı nokta değil; detail = argüman
  | 'invalid-condition' // koşul yerinde karşılaştırma yok ya da değer yerinde karşılaştırma var
  | 'misplaced-restriction' // {koşul} kısıtı satırın sonunda değil
  | 'not-a-field' // div/curl argümanı vektör alanı değil; detail = ad
  | 'vector-in-scalar' // grad/curl sonucu (vektör) skaler yerde kullanılmış
  | 'integral-argument' // integral argümanı bir ad değil; detail = argüman
  | 'integral-target' // ad var ama türü yanlış (eğri yerine yüzey gibi); detail = "op:ad"
  | 'frame-not-matrix' // çerçeve satırı matris değil, sayı veriyor
  | 'frame-argument' // çerçeve işlecine yanlış türde argüman; detail = işlem/fonksiyon
  | 'frame-matrix-size'; // matris değişmezi 3×3, 3×4 ya da 4×4 değil; detail = boyut

/**
 * Sorunların kullanıcıya gösterilen sınıfı: mesajın başında küçük bir etiket olarak durur,
 * böylece "neyi düzeltmeliyim?" sorusu mesajı okumadan da yanıtlanır.
 */
export type IssueCategory =
  | 'syntax' // yazım: eksik parantez, fazla "=", yanlış yerde koşul
  | 'name' // ad: tanımsız, bilinmeyen fonksiyon, ayrılmış ya da çift tanımlı ad
  | 'arity' // sayı: argüman ya da bileşen sayısı
  | 'type' // tür/boyut: yanlış değişken, vektör yerine skaler, nokta olmayan argüman
  | 'cycle' // döngüsel tanım
  | 'value' // değer: sayı olmayan parametre, geçersiz aralık
  | 'unsupported'; // dilin desteklemediği yapı

export const ISSUE_CATEGORY: Readonly<Record<IssueCode, IssueCategory>> = {
  syntax: 'syntax',
  'multiple-equals': 'syntax',
  'invalid-condition': 'syntax',
  'misplaced-restriction': 'syntax',
  'unknown-function': 'name',
  'undefined-symbol': 'name',
  'reserved-name': 'name',
  'duplicate-name': 'name',
  arity: 'arity',
  'tuple-size': 'arity',
  'mixed-variables': 'type',
  'unexpected-variable': 'type',
  'needs-equation': 'type',
  'not-an-object': 'type',
  'named-expression': 'type',
  'invalid-equation': 'type',
  'invalid-point': 'type',
  'not-a-field': 'type',
  'vector-in-scalar': 'type',
  'integral-argument': 'type',
  'integral-target': 'type',
  'frame-not-matrix': 'type',
  'frame-argument': 'type',
  'frame-matrix-size': 'arity',
  cycle: 'cycle',
  'invalid-value': 'value',
  unsupported: 'unsupported',
};

export interface Issue {
  code: IssueCode;
  detail?: string;
}

export class ParseIssue extends Error {
  constructor(
    readonly code: IssueCode,
    readonly detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }

  toIssue(): Issue {
    return this.detail === undefined
      ? { code: this.code }
      : { code: this.code, detail: this.detail };
  }
}
