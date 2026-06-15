const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();

// Render ve Yerel ortam için dinamik Port ayarı
const PORT = process.env.PORT || 3000;

// JSON ve Form verilerini okuyabilmek için middleware'ler
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Statik dosyaları (HTML, CSS, JS, ZIP'ler) dışarı açıyoruz
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// DATABASE AYARI (database.json yoksa otomatik oluşturalım ki Render hata vermesin)
const dbPath = path.join(__dirname, 'database.json');
if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify({ domains: {} }, null, 2));
}

// 🌐 TRAFİK POLİSİ: Dinamik Subdomain Yönlendirici (Middleware)
app.use((req, res, next) => {
    const host = req.headers.host; // Örn: ardil.waydomains.onrender.com veya localhost:3000
    
    // Port numarasını temizle (localhost:3000 -> localhost)
    const cleanHost = host.split(':')[0]; 
    
    // Host adını noktalardan parçala
    const parts = cleanHost.split('.');

    // Render'da url "waydomains.onrender.com" olacak (3 parça). 
    // Eğer başında alt alan adı varsa "ardil.waydomains.onrender.com" (4 parça) olur.
    // Yerelde ise "localhost" (1 parça), subdomain varsa "ardil.localhost" (2 parça) olur.
    let subdomain = null;

    if (cleanHost.includes('onrender.com') && parts.length > 3) {
        subdomain = parts[0]; // ardil
    } else if (!cleanHost.includes('onrender.com') && parts.length > 1 && parts[0] !== 'www') {
        subdomain = parts[0]; // Yerel test için (ardil.localhost)
    }

    // Eğer bir subdomain algılandıysa ve bu ana sitemiz (waydomains) değilse yönlendir
    if (subdomain && subdomain !== 'waydomains') {
        const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        
        // Veri tabanında bu domain kayıtlı mı bakıyoruz
        if (db.domains && db.domains[subdomain]) {
            // Kullanıcının deploy ettiği klasördeki index.html dosyasını fırlatıyoruz
            const userSitePath = path.join(__dirname, 'uploads', subdomain, 'index.html');
            
            if (fs.existsSync(userSitePath)) {
                return res.sendFile(userSitePath);
            } else {
                return res.status(404).send('<h1>WayDomains: Site dosyaları bulunamadı!</h1>');
            }
        } else {
            return res.status(404).send('<h1>WayDomains: Böyle bir domain tescil edilmemiş!</h1>');
        }
    }

    // Eğer subdomain yoksa, normal ana sitemiz (WayDomains paneli) çalışsın
    next();
});

// 📁 ANA SAYFA (Yönetim Paneli)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 🔍 DOMAIN SORGULAMA API'Sİ
app.get('/api/check', (req, res) => {
    const { domain } = req.query;
    if (!domain) return res.json({ available: false, error: 'Domain adı boş olamaz!' });

    const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    const isAvailable = !(db.domains && db.domains[domain]);

    res.json({ available: isAvailable });
});

// 📝 DOMAIN TESCİL VE DEPLOY API'Sİ (Burayı kendi dosya yükleme mantığına göre uyarlarsın)
app.post('/api/deploy', (req, res) => {
    // Kendi multer veya zip açma kodların buraya gelecek kral
    res.json({ success: true, message: 'Deploy başarılı!' });
});

// 🚀 SUNUCUYU ATEŞLE
app.listen(PORT, () => {
    console.log(`\n==================================================`);
    console.log(`🚀 Sunucu ${PORT} portunda canavar gibi çalışıyor!`);
    console.log(`🌐 Ana Panel: http://localhost:${PORT}`);
    console.log(`==================================================\n`);
});