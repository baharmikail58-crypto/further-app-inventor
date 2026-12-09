# Further App Inventor

MIT App Inventor projesi ve GitHub Releases tabanlı otomatik güncelleme altyapısı.

## Klasör Yapısı

- `.github/workflows/release.yml`: Repodaki `.aia` ve `.apk` dosyalarını doğrulayıp otomatik GitHub Release yayınlar.
- `builds/` (veya ana dizin): Yayınlamak istediğiniz `.aia` ve `.apk` dosyalarını buraya ekleyebilirsiniz.

## Yeni Sürüm Nasıl Yayınlanır?

1. Güncel `.aia` ve `.apk` dosyalarınızı `builds/` klasörüne (veya ana dizine) yükleyin.
2. **Yöntem A (Etiket ile):** `v1.0.1` gibi `v` ile başlayan bir git tag oluşturup pushlayın.
3. **Yöntem B (Manuel):** GitHub'da **Actions → App Inventor Release → Run workflow** adımından sürüm etiketini (`v1.0.1`) yazıp çalıştırın.

## Uygulama İçi Güncelleme Kontrolü

Uygulama şu GitHub API uç noktasından en son sürümü kontrol eder:

```
https://api.github.com/repos/baharmikail58-crypto/further-app-inventor/releases/latest
```

Dönen JSON içindeki `tag_name` (ör. `"v1.0.1"`) mevcut uygulama sürümü ile karşılaştırılır; yeni sürüm varsa `assets[0].browser_download_url` (`.apk` bağlantısı) üzerinden indirme başlatılır.
