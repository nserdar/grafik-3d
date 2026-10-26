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
  | 'vector-in-scalar'; // grad/curl sonucu (vektör) skaler yerde kullanılmış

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
