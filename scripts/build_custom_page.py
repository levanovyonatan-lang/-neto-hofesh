import os

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

html = html.replace('href="official-sun-neto-transparent.png', 'href="../official-sun-neto-transparent.png')
html = html.replace('src="official-sun-neto-transparent.png', 'src="../official-sun-neto-transparent.png')
html = html.replace('href="icon-neto-sunglasses-white.png', 'href="../icon-neto-sunglasses-white.png')
html = html.replace('src="icon-neto-sunglasses-white.png', 'src="../icon-neto-sunglasses-white.png')
html = html.replace('href="manifest.json', 'href="../manifest.json')
html = html.replace('href="assets/', 'href="../assets/')
html = html.replace('src="assets/', 'src="../assets/')
html = html.replace('src="tips.js', 'src="../tips.js')
html = html.replace('href="avigail-camp.html"', 'href="../avigail-camp.html"')
html = html.replace('href="fitness.html"', 'href="../fitness.html"')
html = html.replace('href="custom/index.html"', 'href="../custom/index.html"')

# Fix relative links
import re
html = re.sub(r'href="(?:\.\./)?(hanukkah|taanit-esther|purim|pesach|asru-chag|atzmaut|lag-baomer|shavuot|summer-high|summer)/"', r'href="../\1/"', html)

custom_style = """<style>
    #main-screen, #setup-screen, .holiday-switcher-wrapper, .settings-btn, #footer, #neto-splash, #fitness-banner, #jobs-banner {
        display: none !important;
    }
    html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #0f172a !important;
        min-height: 100% !important;
        overflow-x: hidden !important;
    }
    #custom-countdown-modal {
        display: flex !important;
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100% !important;
        height: 100% !important;
        background: #0f172a !important;
        z-index: 10000 !important;
        align-items: center !important;
        justify-content: center !important;
        overflow-y: auto !important;
        -webkit-overflow-scrolling: touch !important;
        padding: 16px 12px 96px !important;
        box-sizing: border-box !important;
    }
    #custom-countdown-modal .premium-modal-content {
        margin: auto !important;
        max-width: 440px !important;
        width: 100% !important;
        border-radius: 22px !important;
        box-shadow: 0 25px 60px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.12) !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        background: linear-gradient(150deg, #1e293b 0%, #0f172a 100%) !important;
        padding: 22px 18px 18px !important;
        box-sizing: border-box !important;
    }
</style>
</head>"""

html = html.replace('</head>', custom_style, 1)

script = """
<script>
document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.remove('splash-active');
    document.body.classList.add('premium-active');

    const splash = document.getElementById('neto-splash');
    if (splash) splash.remove();

    const dateInput = document.getElementById('custom-date');
    if (dateInput) {
        const today = new Date();
        dateInput.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    }

    if (typeof initCustomDateTimePickers === 'function') {
        initCustomDateTimePickers();
    }

    if (typeof syncCustomDesignUI === 'function') {
        syncCustomDesignUI('theme', 'default', '#1e293b');
    }

    const modal = document.getElementById('custom-countdown-modal');
    if (modal) {
        modal.style.display = 'flex';
        const closeBtn = modal.querySelector('.premium-modal-close');
        if (closeBtn) {
            closeBtn.style.display = 'block';
            closeBtn.onclick = function(e) {
                if (e) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                closeCustomModal();
            };
        }
    }
});
</script>
</body>
"""

html = html.replace('</body>', script)

os.makedirs('custom', exist_ok=True)
with open('custom/index.html', 'w', encoding='utf-8') as f:
    f.write(html)
print("Created custom/index.html")
