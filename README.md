# further-app-inventor (`JuegoMusicalV2` / `ogr__10`)

MIT App Inventor ile geliştirilmiş ritim oyunu projesi (`ogr__10.aia`), sadeleştirilmiş blok yapısı, GitHub Releases üzerinden uygulama içi otomatik güncelleme kontrolü ve otomatik `.aia -> .apk` derleme + sürüm yayınlama iş akışı içerir.

## Yapılan İyileştirmeler

### 1. Proje Kodlarının Sadeleştirilmesi (`ogr__10.aia`)
- **`Screen1`**:
  - Üç ayrı zorluk seviyesi butonundaki (`btnkolay`, `btnnormal`, `btnimkansız`) tekrar eden ekran açma blokları tek bir `OyunuBaslat(seviye)` prosedüründe birleştirildi.
  - Açılışta varsayılan müzik (`musica1.mp3`) otomatik atanır hale getirildi.
  - GitHub Releases API (`https://api.github.com/repos/baharmikail58-crypto/further-app-inventor/releases/latest`) üzerinden sürüm kontrolü eklendi (`WebGuncelleme`, `NotifierGuncelleme`, `ActivityStarterGuncelleme`). Yeni sürüm bulunduğunda `.apk` indirme bağlantısını açar.
- **`Screen2`**:
  - Tekrarlanan sprite hazırlama ve sütun/vuruş/çarpışma prosedürleri (`TumBilesenleriHazirla`, `Konum_*`, `Vurus_*`, 12 adet `TouchDown` ve 4 adet `CollidedWith` olayı); listeler (`HedefOklar`, `HareketliOklar`, `AltOklar`, `OkHizlari`), genel (`Any ImageSprite`) olaylar ve parametreli prosedürlerle (`SutunX`, `OkSifirla`, `SahneyiHazirla`, `VurusKontrol`, `OyunuSifirla`, `OyunBitir`) sadeleştirildi (587 bloktan 369 bloğa düşürüldü).
  - **Hata düzeltmesi:** Yanlışlıkla `yukarı_ok_2.TouchDown` içinde kalmış olan oyun döngüsü `Clock1.Timer` olayına taşındı.
  - **Hata düzeltmesi:** Oyun sonu diyalogu (`Yeniden Başlat` / `Bitir`) için eksik olan `Notifier1.AfterChoosing` olayı eklendi.

### 2. Otomatik `.apk` Derleme ve Sürüm Yayınlama (GitHub Actions)
- `.github/workflows/release.yml` her `.aia` güncellemesinde (`main`) veya sürüm etiketinde (`v1.1`, `1.1`, veya manuel `workflow_dispatch`):
  1. `ogr__10.aia` arşivini doğrular.
  2. Resmi `mit-cml/appinventor-sources` (`BlocklyCompile`, `BlocklyTestbed`, `BuildServer`) araçlarıyla `.scm` + `.bky` dosyalarından `.yail` üretir (`scripts/generate_yail.mjs`) ve imzalı `.apk` oluşturur (`scripts/build_apk.sh`).
  3. Üretilen `.apk` ve `.aia` dosyalarını workflow artifact olarak yükler; bir sürüm etiketi (`v*` veya `1.1` vb.) tetiklendiğinde ise otomatik olarak **GitHub Release** yayınlar.

## Yeni Sürüm Yayınlama Adımları

1. App Inventor'da `Project Properties -> VersionName` değerini güncelleyin (ör. `1.1`) ve `Screen1` üzerindeki `MEVCUT_SURUM` global değişkenini aynı sürüme ayarlayın.
2. Güncel `.aia` dosyasını repoya pushlayın.
3. Yeni sürüm etiketi oluşturup pushlayın:
   ```bash
   git tag v1.1
   git push origin v1.1
   ```
   GitHub Actions otomatik olarak `.apk` dosyasını derleyip Release varlıklarına ekleyecektir.
