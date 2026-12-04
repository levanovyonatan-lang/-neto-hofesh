const loadingPhrases = ["טוען פאנץ' מוחץ... 🤖", "מחשב אנרגיות לקיץ... ☀️", "מחפש כוח רצון... 🔍"];
const tipsDataVersion = 'tips-file-v3';
const dailyTipsStorageKey = `holiday_calc_daily_tips_${tipsDataVersion}`;
const tipHistoryStorageKey = `holiday_calc_tip_history_${tipsDataVersion}`;
const isSubpagePath = document.querySelector('link[href^="../"]') !== null || (window.location.pathname.replace(/^\/|-neto-hofesh\/?/g, '').split('/').filter(Boolean).length > 0);
const tipsScriptSrc = `${isSubpagePath ? '../' : ''}tips.js?v=${tipsDataVersion}`;
const schoolTipKeys = { elem: 'elementary', middle: 'highschool', high: 'highschool' };
let tipsDatabasePromise = null;
let dailyTipsPromise = null;
let userConfig = { schoolType: '', studyFriday: false, activeTargetId: '' };
let activeEventsList = [];
let timerInterval = null;
let dailyTipsState = { date: '', targets: {} };
let confettiFired = false;
let deferredPrompt = null;
let vimeoPlayerInstance = null;
let isAnimatingNetDays = false;
let netDaysAnimationId = null;
let isAnimatingAbs = false;
let absAnimationId = null;
let safariInstallModalOpened = false;
const shouldOpenInstallVideo = (() => {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        return (
            urlParams.get('install') === '1' ||
            urlParams.get('install') === 'true' ||
            window.location.href.includes('install=1') ||
            window.location.search.includes('install=1') ||
            window.location.hash.includes('install=1')
        );
    } catch (e) { return false; }
})();

// שמירת ה-Prompt להתקנה אוטומטית באנדרואיד
window.addEventListener('beforeinstallprompt', (e) => {
    // הסרנו את e.preventDefault() כדי לאפשר לדפדפן להקפיץ את הפס הלבן האוטומטי בתחתית המסך
    deferredPrompt = e;
});

window.addEventListener('appinstalled', () => {
    trackEvent('android_pwa_installed');
    const a2hsBtn = document.getElementById('a2hs-btn');
    if (a2hsBtn) a2hsBtn.style.display = 'none';
    deferredPrompt = null;
});

function trackEvent(eventName, params = {}) {
    console.log("Track Event:", eventName, params);
    if (typeof gtag === 'function') {
        gtag('event', eventName, { ...params, transport: 'beacon' });
    }
}

// Holidays data moved to modules/holidays.js

function initPWA() {
    if ('serviceWorker' in navigator) {
        const hadController = !!navigator.serviceWorker.controller;
        const swPath = (isSubpagePath ? '../' : '') + 'sw.js?v=20261204-anchor-ad-bottom';
        const swOptions = isSubpagePath ? { scope: '../' } : {};
        navigator.serviceWorker.register(swPath, swOptions).then(reg => {
            reg.update();

            setInterval(() => {
                reg.update();
            }, 30 * 60 * 1000);
        }).catch(() => { });

        navigator.serviceWorker.addEventListener('controllerchange', () => {
            // An update must not interrupt a run, a replay, or its ad break.
            if (document.getElementById('dino-score-val')) return;
            const customModal = document.getElementById('custom-countdown-modal');
            if (customModal && getComputedStyle(customModal).display !== 'none') return;

            if (hadController && !isRefreshing) {
                const lastReload = sessionStorage.getItem('pwa_last_reload');
                const now = Date.now();
                if (lastReload && (now - parseInt(lastReload, 10) < 20000)) {
                    return;
                }
                sessionStorage.setItem('pwa_last_reload', String(now));
                isRefreshing = true;
                window.location.reload();
            }
        });

        navigator.serviceWorker.addEventListener('message', e => {
            if (e.data && (e.data.type === 'SW_UPDATED' || e.data.type === 'UPDATE_ICONS')) {
                refreshPWAIconsSilently();
            }
        });
    }

    refreshPWAIconsSilently();

    const isInStandaloneMode = () => ('standalone' in window.navigator) && (window.navigator.standalone) || window.matchMedia('(display-mode: standalone)').matches;

    if (isInStandaloneMode()) {
        const a2hsBtn = document.getElementById('a2hs-btn');
        if (a2hsBtn) a2hsBtn.style.display = 'none';

        // מעקב התקנה ופתיחה ב-IOS
        const isIOS = /iPad|iPhone|iPod/.test(window.navigator.userAgent) && !window.MSStream;
        if (isIOS) {
            if (!localStorage.getItem('ios_pwa_installed_tracked')) {
                trackEvent('ios_pwa_installed');
                localStorage.setItem('ios_pwa_installed_tracked', 'true');
            }
            trackEvent('ios_pwa_open');
        } else {
            trackEvent('pwa_open_standalone');
        }
    }
}

function detectIOSBrowser() {
    const ua = window.navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIOS) return 'not-ios';
    const isNonSafari = /CriOS|FxiOS|GSA|Instagram|FBAV|FBAN|TikTok|WhatsApp|Snapchat|Telegram|LinkedIn|Twitter|MicroMessenger|WeChat|Viber|EdgiOS|OPiOS|DuckDuckGo|Brave|crios|fxios|gsa|instagram|tiktok|whatsapp|fb_iab|fbav|wv/i.test(ua);
    if (isNonSafari) return 'ios-non-safari';
    return 'ios-safari';
}

function openSafariInstallVideoModal() {
    try {
        const modal = document.getElementById('ios-modal');
        if (!modal) return;
        if (safariInstallModalOpened && modal.style.display === 'flex') {
            return;
        }
        safariInstallModalOpened = true;

        const safariContent = document.getElementById('modal-safari-content');
        const nonsafariContent = document.getElementById('modal-nonsafari-content');
        const androidContent = document.getElementById('modal-android-content');
        if (safariContent) safariContent.style.display = 'block';
        if (nonsafariContent) nonsafariContent.style.display = 'none';
        if (androidContent) androidContent.style.display = 'none';

        const videoContainer = document.getElementById('video-instruction-container');
        const writtenContent = document.getElementById('written-instructions');
        const toggleBtn = document.getElementById('toggle-instruction-mode');

        if (videoContainer) videoContainer.style.display = 'block';
        if (writtenContent) writtenContent.style.display = 'none';
        if (toggleBtn) toggleBtn.innerHTML = 'הסבר כתוב 📝';

        const video = videoContainer ? videoContainer.querySelector('video') : null;
        if (video) {
            video.play().catch(() => { });
        }

        modal.style.display = 'flex';
        modal.focus();
        trackEvent('opened_safari_install_video');
    } catch (e) { }
}

function handleA2HS() {
    if (deferredPrompt) {
        trackEvent('click_install_pwa');
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(() => { deferredPrompt = null; });
    } else {
        trackEvent('open_ios_install_modal');
        const iosBrowserType = detectIOSBrowser();
        if (iosBrowserType === 'ios-safari') {
            openSafariInstallVideoModal();
            return;
        }

        document.getElementById('modal-safari-content').style.display = 'none';
        document.getElementById('modal-nonsafari-content').style.display = 'none';
        document.getElementById('modal-android-content').style.display = 'none';

        if (iosBrowserType === 'not-ios') {
            document.getElementById('modal-android-content').style.display = 'block';
            document.getElementById('ios-modal').style.display = 'flex';
            document.getElementById('ios-modal').focus();
        } else if (iosBrowserType === 'ios-non-safari') {
            trackEvent('attempt_auto_safari_redirect');
            const targetUrl = `x-safari-https://${window.location.hostname}${window.location.pathname}?install=1`;
            const copyInput = document.getElementById('site-url-input');
            if (copyInput) {
                copyInput.value = `${window.location.hostname}${window.location.pathname}?install=1`;
            }
            window.location.href = targetUrl;

            setTimeout(() => {
                if (document.getElementById('ios-modal').style.display !== 'flex') {
                    document.getElementById('modal-nonsafari-content').style.display = 'block';
                    document.getElementById('ios-modal').style.display = 'flex';
                    document.getElementById('ios-modal').focus();
                    trackEvent('showed_nonsafari_warning');
                    trackEvent('ios_auto_safari_failed');
                }
            }, 1200);
            return;
        }
    }
}

function openDirectlyInSafari() {
    trackEvent('click_open_directly_safari');
    const targetUrl = `x-safari-https://${window.location.hostname}${window.location.pathname}?install=1`;
    window.location.href = targetUrl;
}

function copySiteUrlForSafari(btn) {
    const installUrl = `https://${window.location.hostname}${window.location.pathname}?install=1`;
    const copyText = document.getElementById("site-url-input");
    if (copyText) {
        copyText.value = `${window.location.hostname}${window.location.pathname}?install=1`;
        copyText.select();
        copyText.setSelectionRange(0, 99999);
        try { document.execCommand("copy"); } catch (e) { }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(installUrl).catch(() => { });
    }
    trackEvent('copied_url_for_safari');
    btn.innerHTML = "הועתק! ✅";
    btn.style.background = "#dcfce7"; btn.style.color = "#166534"; btn.style.borderColor = "#86efac";
    setTimeout(() => { btn.innerHTML = "העתק קישור 📋"; btn.style.background = "#fef08a"; btn.style.color = "#854d0e"; btn.style.borderColor = "#fde047"; }, 3000);
}

function closeIosModal() {
    trackEvent('close_ios_install_modal');
    safariInstallModalOpened = false;
    document.getElementById('ios-modal').style.display = 'none';
    const video = document.querySelector('#modal-safari-content video');
    if (video) video.pause();
}

function refreshPWAIconsSilently() {
    // Disabled heavy uncached background icon downloads to preserve mobile bandwidth and speed
}

function toggleInstructionMode() {
    const videoContainer = document.getElementById('video-instruction-container');
    const writtenInstructions = document.getElementById('written-instructions');
    const toggleBtn = document.getElementById('toggle-instruction-mode');
    const video = videoContainer ? videoContainer.querySelector('video') : null;

    if (writtenInstructions.style.display === 'none') {
        // Switch to written
        videoContainer.style.display = 'none';
        writtenInstructions.style.display = 'block';
        toggleBtn.innerHTML = 'סרטון הסבר 🎬';
        if (video) video.pause();
        trackEvent('switch_to_written_instructions');
    } else {
        // Switch to video
        videoContainer.style.display = 'block';
        writtenInstructions.style.display = 'none';
        toggleBtn.innerHTML = 'הסבר כתוב 📝';
        if (video) {
            video.currentTime = 0;
            video.play().catch(() => { });
        }
        trackEvent('switch_to_video_instructions');
    }
}

let hasCopiedPromoCode = false;

function openVipModal() {
    hasCopiedPromoCode = false;
    document.getElementById('small-request-alert').style.display = 'none';
    const hint = document.getElementById('video-click-hint');
    if (hint) hint.style.display = 'flex';

    const copyBtn = document.getElementById('dedicated-copy-btn');
    if (copyBtn) {
        copyBtn.innerHTML = "העתק 📋";
        copyBtn.style.background = "#fef08a"; copyBtn.style.color = "#854d0e"; copyBtn.style.borderColor = "#fde047";
        copyBtn.classList.remove('copied'); copyBtn.classList.remove('video-ended-highlight');
    }

    const spinner = document.getElementById('video-loading-spinner');
    if (spinner) spinner.style.display = 'none';

    trackEvent('open_vip_funnel');
    document.getElementById('vip-modal').style.display = 'flex';
    document.getElementById('vip-modal').focus();
}

function closeVipModal() {
    trackEvent('close_vip_funnel');
    document.getElementById('vip-modal').style.display = 'none';
    const vid = document.getElementById('promo-video');
    if (vid) {
        if (vid.tagName === 'VIDEO' && typeof vid.pause === 'function') vid.pause();
        else if (vid.tagName === 'IFRAME' && vimeoPlayerInstance) {
            vimeoPlayerInstance.pause().catch(() => { });
        }
    }
}

function togglePromoVideo() {
    const vid = document.getElementById('promo-video');
    if (!vid) return;

    if (vid.tagName === 'VIDEO') {
        if (vid.paused) { vid.play().catch(e => console.log('Video play prevented', e)); trackEvent('play_promo_video'); }
        else { vid.pause(); trackEvent('pause_promo_video'); }
    } else if (vid.tagName === 'IFRAME' && typeof Vimeo !== 'undefined') {
        if (!vimeoPlayerInstance) {
            vimeoPlayerInstance = new Vimeo.Player(vid);
            vimeoPlayerInstance.on('ended', () => { highlightCopyButton(); trackEvent('ended_promo_video_vimeo'); });
            vimeoPlayerInstance.on('play', () => {
                const hint = document.getElementById('video-click-hint');
                if (hint) hint.style.display = 'none';
                // Final attempt to ensure sound after play starts
                setTimeout(() => {
                    if (vimeoPlayerInstance) {
                        vimeoPlayerInstance.setMuted(false).catch(() => { });
                        vimeoPlayerInstance.setVolume(1).catch(() => { });
                    }
                }, 100);
            });
        }

        // Show loading spinner
        const spinner = document.getElementById('video-loading-spinner');
        if (spinner) spinner.style.display = 'block';

        // Chain the audio commands and play call
        // We do them both before and after play for maximum compatibility
        vimeoPlayerInstance.setVolume(1).catch(() => { });
        vimeoPlayerInstance.setMuted(false).catch(() => { });

        vimeoPlayerInstance.play().then(() => {
            vimeoPlayerInstance.setMuted(false).catch(() => { });
            vimeoPlayerInstance.setVolume(1).catch(() => { });
        }).catch(err => {
            console.error('Vimeo play error:', err);
            if (spinner) spinner.style.display = 'none';
        });
    }
}

function highlightCopyButton() {
    const copyBtn = document.getElementById('dedicated-copy-btn');
    if (copyBtn && !copyBtn.classList.contains('copied')) copyBtn.classList.add('video-ended-highlight');
}

function copyPromoCode(btnElement) {
    const tempInput = document.createElement("input");
    tempInput.value = 'חופש';
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand("copy");
    document.body.removeChild(tempInput);

    hasCopiedPromoCode = true; trackEvent('copied_promo_code_via_btn');

    btnElement.classList.remove('video-ended-highlight'); btnElement.classList.add('copied');
    btnElement.innerHTML = "הועתק! ✅"; btnElement.style.background = "#dcfce7"; btnElement.style.color = "#166534"; btnElement.style.borderColor = "#86efac";
}

function setupManualCopyListener() {
    const promoTextElement = document.getElementById('promo-code-text');
    if (promoTextElement) {
        promoTextElement.addEventListener('copy', function () {
            hasCopiedPromoCode = true; trackEvent('copied_promo_code_manually');
            const btnElement = document.getElementById('dedicated-copy-btn');
            if (btnElement) { btnElement.classList.remove('video-ended-highlight'); btnElement.classList.add('copied'); btnElement.innerHTML = "הועתק! ✅"; btnElement.style.background = "#dcfce7"; btnElement.style.color = "#166534"; btnElement.style.borderColor = "#86efac"; }
        });
    }
}

function attemptRegistration() {
    const registrationLink = "https://teenk.co.il/teenkerz/";
    if (hasCopiedPromoCode) {
        trackEvent('success_reg_with_copy');
    } else {
        trackEvent('success_reg_without_copy');
    }
    // הקישור נפתח מיד בכל מצב
    const a = document.createElement('a');
    a.href = registrationLink;
    a.target = '_blank';
    a.rel = 'nofollow noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function handleSponsorClick() {
    trackEvent('click_tip_roei_katav_sponsor');
    window.open('https://roei-katav.framer.website/', '_blank');
}

function loadTipsDatabase() {
    if (window.tipsDatabase && typeof window.tipsDatabase === 'object') {
        return Promise.resolve(window.tipsDatabase);
    }

    if (tipsDatabasePromise) return tipsDatabasePromise;

    tipsDatabasePromise = new Promise((resolve, reject) => {
        const finishLoading = () => {
            if (window.tipsDatabase && typeof window.tipsDatabase === 'object') {
                resolve(window.tipsDatabase);
            } else {
                tipsDatabasePromise = null;
                reject(new Error('tips.js loaded without window.tipsDatabase'));
            }
        };

        const existingScript = document.querySelector('script[src*="tips.js"]');
        if (existingScript) {
            if (window.tipsDatabase && typeof window.tipsDatabase === 'object') {
                return finishLoading();
            }
            existingScript.addEventListener('load', finishLoading, { once: true });
            existingScript.addEventListener('error', () => {
                tipsDatabasePromise = null;
                reject(new Error('Failed to load tips.js'));
            }, { once: true });
            return;
        }

        const script = document.createElement('script');
        script.src = tipsScriptSrc;
        script.async = true;
        script.dataset.tipsDatabase = 'true';
        script.onload = finishLoading;
        script.onerror = () => {
            tipsDatabasePromise = null;
            reject(new Error('Failed to load tips.js'));
        };
        document.head.appendChild(script);
    });

    return tipsDatabasePromise;
}

async function loadDailyTipsDatabase() {
    if (window.dailyTips) return window.dailyTips;
    if (dailyTipsPromise) return dailyTipsPromise;

    const isSub = document.querySelector('link[href^="../"]') !== null || (window.location.pathname.replace(/^\/|-neto-hofesh\/?/g, '').split('/').filter(Boolean).length > 0);
    const prefix = isSub ? '../' : '';
    const fetchUrl = `${prefix}assets/data/daily-tips.json?v=10165`;

    dailyTipsPromise = fetch(fetchUrl)
        .catch(() => fetch('/assets/data/daily-tips.json?v=10165'))
        .then(response => {
            if (!response.ok) throw new Error('Failed to load daily-tips.json');
            return response.json();
        })
        .then(data => {
            window.dailyTips = data;
            return data;
        })
        .catch(err => {
            console.error('Error loading daily tips:', err);
            dailyTipsPromise = null;
            return null; // Return null on failure so it can fallback
        });

    return dailyTipsPromise;
}

function flattenTips(source) {
    const tips = [];
    const collect = (value) => {
        if (typeof value === 'string' && value.trim()) {
            tips.push(value.trim());
        } else if (Array.isArray(value)) {
            value.forEach(collect);
        } else if (value && typeof value === 'object') {
            Object.values(value).forEach(collect);
        }
    };

    collect(source);
    return [...new Set(tips)];
}

function getSchoolTipKey(schoolType) {
    return schoolTipKeys[schoolType] || schoolTipKeys.high;
}

function resolveTipPool(tipsDb, targetId, schoolType) {
    tipsDb = tipsDb || {};
    const fallbackSchoolType = (schoolType === 'middle' || schoolType === 'high') ? 'high' : 'elem';
    let baseTargetName = (targetId || '').replace(/\d+$/, '');
    if (baseTargetName === 'kippurSukkot') baseTargetName = 'sukkot';

    const preferredKeys = [
        `waiting_${baseTargetName}_${fallbackSchoolType}`,
        `vacation_${baseTargetName}_${fallbackSchoolType}_1`,
        `waiting_summer_${fallbackSchoolType}`,
        `vacation_summer_${fallbackSchoolType}_1`
    ];

    for (const key of preferredKeys) {
        if (tipsDb[key] && Array.isArray(tipsDb[key]) && tipsDb[key].length > 0) {
            return {
                pool: flattenTips(tipsDb[key]),
                poolKey: key
            };
        }
    }

    const fallbackPool = flattenTips(tipsDb);
    return {
        pool: fallbackPool.length ? fallbackPool : ["חופש נעים ומלא אנרגיות חיוביות! ✨🏖️"],
        poolKey: `${targetId}_fallback`
    };
}

function getDailyTipStateKey(targetId, schoolType = userConfig.schoolType) {
    return `${targetId}::${schoolType || 'default'}`;
}

function normalizeDailyTipState(state) {
    if (typeof state === 'number') return { clicks: state, texts: [] };
    if (!state || typeof state !== 'object') return { clicks: 0, texts: [] };

    return {
        clicks: Number(state.clicks) || 0,
        texts: Array.isArray(state.texts) ? state.texts : []
    };
}

function getDailyTipState(targetId) {
    if (!dailyTipsState || typeof dailyTipsState !== 'object') dailyTipsState = { date: '', targets: {} };
    if (!dailyTipsState.targets || typeof dailyTipsState.targets !== 'object') dailyTipsState.targets = {};
    const keyedState = dailyTipsState.targets[getDailyTipStateKey(targetId)];
    if (keyedState) return normalizeDailyTipState(keyedState);
    return normalizeDailyTipState(dailyTipsState.targets[targetId]);
}

function setDailyTipState(targetId, state) {
    if (!dailyTipsState || typeof dailyTipsState !== 'object') dailyTipsState = { date: '', targets: {} };
    if (!dailyTipsState.targets || typeof dailyTipsState.targets !== 'object') dailyTipsState.targets = {};
    dailyTipsState.targets[getDailyTipStateKey(targetId)] = normalizeDailyTipState(state);
}

function loadDailyState() {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    const saved = localStorage.getItem(dailyTipsStorageKey);
    if (saved) { try { const parsed = JSON.parse(saved); if (parsed.date === todayStr) { dailyTipsState = parsed; return; } } catch (e) { } }
    dailyTipsState = { date: todayStr, targets: {} };
}

function saveDailyState() { localStorage.setItem(dailyTipsStorageKey, JSON.stringify(dailyTipsState)); }

function hasDailyTips(targetId, schoolType = userConfig.schoolType) {
    if (!targetId || targetId.startsWith('custom_')) return false;
    const target = typeof activeEventsList !== 'undefined' ? activeEventsList.find(e => e.id === targetId) : null;
    if (target && (target.isCustom || target.id.startsWith('custom_'))) return false;
    return true;
}

function renderTipBox(targetId, isNewlyClicked = false) {
    const currentState = getDailyTipState(targetId);

    const aiToolsContainer = document.querySelector('.ai-tools');
    const target = typeof activeEventsList !== 'undefined' ? activeEventsList.find(e => e.id === targetId) : null;

    let shouldShowTips = false;
    if (target && activeEventsList && activeEventsList.length > 0) {
        if (target.isCustom || target.id.startsWith('custom_')) {
            shouldShowTips = false;
        } else {
            const schoolVacations = activeEventsList.filter(e => !e.isCustom && !e.id.startsWith('custom_'));
            if (schoolVacations.length > 0) {
                const firstId = schoolVacations[0].id;
                const lastId = schoolVacations[schoolVacations.length - 1].id;
                if (target.id === firstId || target.id === lastId) {
                    shouldShowTips = true;
                }
            }
        }
        if (shouldShowTips && !hasDailyTips(targetId)) {
            shouldShowTips = false;
        }
    }

    const gameBtn = document.getElementById('main-game-btn');
    const btn = document.getElementById('main-ai-btn');

    if (aiToolsContainer) {
        aiToolsContainer.style.display = '';
        if (shouldShowTips) {
            if (btn) btn.style.display = '';
            if (gameBtn) gameBtn.style.display = 'none';
        } else {
            if (btn) btn.style.display = 'none';
            if (gameBtn) {
                gameBtn.style.display = '';
                gameBtn.style.marginTop = '20px';

            }
        }
    }

    const btnText = document.getElementById('ai-btn-text');
    const sponsorBanner = document.getElementById('tip-sponsor-banner');

    if (sponsorBanner) {
        if (!shouldShowTips) {
            sponsorBanner.style.display = 'none';
        } else {
            sponsorBanner.style.display = 'none'; // Hidden until tip is clicked
            sponsorBanner.style.background = 'linear-gradient(135deg, #f0fdf4, #dcfce7)';
            sponsorBanner.style.borderColor = '#86efac';
            sponsorBanner.style.color = '#000000';
            if (isNewlyClicked) {
                trackEvent('view_tip_sponsor_fitness');
            }
        }
    }

    const urlParams = new URLSearchParams(window.location.search);
    const isDemo = urlParams.get('show_demo') === 'true';
    const isVacation = (isDemo && target) || (target && target.isHappeningNow);

    if (currentState.clicks > 0 && currentState.texts && currentState.texts.length > 0) {
        const latestTip = currentState.texts[currentState.texts.length - 1];
        const title = currentState.clicks === 1 ? (isVacation ? "המשימה היומית" : "הטיפ היומי") : "טיפ נוסף";
        const secondTipText = isVacation ? "לחצו לטיפ אופטימיות יומי ✨" : "לחצו כאן לטיפ נוסף ✨";
        let extraHTML = currentState.clicks === 1 ? `<span style="font-size: calc(13px * var(--text-scale, 1)); color: var(--primary-hover); margin-top: 8px; display: block;">${secondTipText}</span>` : `<span style="font-size: calc(13px * var(--text-scale, 1)); color: var(--text-muted); margin-top: 8px; display: block;">טיפ חדש יופיע מחר ✨</span>`;

        const titleIcon = isVacation && currentState.clicks === 1 ? "⚡" : "✨";
        btnText.innerHTML = `<b style="color: var(--text-main); font-size: calc(16px * var(--text-scale, 1));">${title} ${titleIcon}</b><br><span class="daily-tip-text" style="color: var(--text-main); font-weight: 600;">${latestTip}</span>${extraHTML}`;
        btn.classList.add('has-tip', 'expanded');

        if (isNewlyClicked) {
            btn.style.transition = 'none'; btn.style.animation = 'none'; void btn.offsetWidth;
            btn.style.animation = 'tipUpdateAnim 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
            setTimeout(() => { btn.style.transition = 'transform 0.3s ease, box-shadow 0.3s ease'; }, 600);

            if (sponsorBanner && userConfig.schoolType === 'elem' && (!window.currentUserProfile || !window.currentUserProfile.isPremium)) {
                // sponsorBanner.style.display = 'block';
                // if (currentState.clicks === 1) {
                //     sponsorBanner.style.animation = 'none'; void sponsorBanner.offsetWidth;
                //     sponsorBanner.style.animation = 'tipUpdateAnim 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
                //     trackEvent('view_tip_sponsor_elem');
                // }
            }
            setTimeout(() => {
                if (currentState.clicks === 1) {
                    window.scrollBy({ top: 40, behavior: 'smooth' });
                }
            }, 150);
        } else {
            // if (sponsorBanner && userConfig.schoolType === 'elem' && (!window.currentUserProfile || !window.currentUserProfile.isPremium)) sponsorBanner.style.display = 'block';
        }

        if (currentState.clicks >= 2) { btn.disabled = true; btn.style.pointerEvents = 'none'; btn.setAttribute('aria-disabled', 'true'); }
        else { btn.disabled = false; btn.style.pointerEvents = 'auto'; btn.removeAttribute('aria-disabled'); }
    } else {
        btnText.innerHTML = isVacation ? "לחצו למשימה היומית ⚡" : "לחצו לטיפ אופטימיות יומי ✨";
        btn.classList.remove('has-tip'); btn.disabled = false; btn.style.pointerEvents = 'auto';
        if (sponsorBanner) sponsorBanner.style.display = 'none';
    }
}

async function getSmartTip(targetId, schoolType, tipNumber) {
    const urlParams = new URLSearchParams(window.location.search);
    const isDemo = urlParams.get('show_demo') === 'true';

    // Check window.dailyTips for today
    let d = new Date();
    if (isDemo && urlParams.has('demo_date')) {
        d = new Date('2024-' + urlParams.get('demo_date'));
    }
    const ilDate = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
    const month = String(ilDate.getMonth() + 1).padStart(2, '0');
    const day = String(ilDate.getDate()).padStart(2, '0');
    const dateKey = `${month}-${day}`;

    // Safely load daily tips, without blocking the rest of the flow on error
    let dailyTipsData = null;
    try {
        dailyTipsData = await loadDailyTipsDatabase();
    } catch (e) {
        console.error('Safe fallback: Daily tips failed to load', e);
    }

    if (dailyTipsData && dailyTipsData[dateKey]) {
        const dailyData = dailyTipsData[dateKey];
        const isHigh = schoolType === 'high' || schoolType === 'middle';
        let foundTip = '';

        if (tipNumber === 1) {
            if (isHigh && dailyData.tip1High) foundTip = dailyData.tip1High;
            else if (!isHigh && dailyData.tip1Elem) foundTip = dailyData.tip1Elem;
            else foundTip = dailyData.tip1 || (isHigh ? dailyData.tip1Elem : dailyData.tip1High) || dailyData.missionHigh || dailyData.tipHigh || '';
        } else if (tipNumber === 2) {
            if (isHigh && dailyData.tip2High) foundTip = dailyData.tip2High;
            else if (!isHigh && dailyData.tip2Elem) foundTip = dailyData.tip2Elem;
            else foundTip = dailyData.tip2 || (isHigh ? dailyData.tip2Elem : dailyData.tip2High) || dailyData.tip || dailyData.tipElem || '';
        }

        if (foundTip && typeof foundTip === 'string' && foundTip.trim().length > 5) {
            return foundTip.trim();
        }
    }

    if (tipNumber === 1) {
        const _d = new Date();
        const _il = new Date(_d.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
        const _str = `${_il.getFullYear()}-${String(_il.getMonth() + 1).padStart(2, '0')}-${String(_il.getDate()).padStart(2, '0')}`;
        if (_str === '2026-06-27') {
            return "המורה אמרה “נשאר לנו רק נושא קטן” ואז התחילה סופת שלגים של סיכומים, דפים ומבטי ייאוש. 📚😵💫";
        }
        if (_str === '2026-06-28') {
            return "המזגן בכיתה עובד כאילו הוא קיבל משימה אישית להפוך את יוני לסופת שלגים. 🥶☀️";
        }
    }

    const tipsDb = await loadTipsDatabase();

    // Check if we are in vacation mode AND demo parameter is true
    const target = typeof activeEventsList !== 'undefined' ? activeEventsList.find(e => e.id === targetId) : null;

    let poolKeyOverride = null;
    let fallbackSchoolType = schoolType === 'middle' ? 'high' : schoolType;
    let baseTargetName = targetId.replace(/\d+$/, ''); // remove year

    // Map the internal target names to the ones used in tips.js
    const targetMap = {
        'summerHigh': 'summer',
        'summerElem': 'summer',
        'summerElemLow': 'summer',
        'summerMiddlePrep': 'summer',
        'pesach': 'pesach',
        'atzmaut': 'atzmaut',
        'roshHashana': 'roshHashana',
        'kippurSukkot': 'kippurSukkot',
        'hanukkah': 'hanukkah',
        'purim': 'purim',
        'shavuot': 'shavuot',
        'lagbaomer': 'lagbaomer'
    };
    if (targetMap[baseTargetName]) baseTargetName = targetMap[baseTargetName];

    const isCountdown = target && !target.isHappeningNow && !isDemo;

    if (isCountdown) {
        const waitTargetName = baseTargetName === 'kippurSukkot' ? 'sukkot' : baseTargetName;
        poolKeyOverride = `waiting_${waitTargetName}_${fallbackSchoolType}`;
    } else {
        poolKeyOverride = `vacation_${baseTargetName}_${fallbackSchoolType}_${tipNumber}`;
        if (!tipsDb[poolKeyOverride]) {
            poolKeyOverride = `vacation_${baseTargetName}_${fallbackSchoolType}_1`;
        }
    }

    let pool = [];
    if (poolKeyOverride && tipsDb[poolKeyOverride]) {
        pool = flattenTips(tipsDb[poolKeyOverride]);
    } else {
        const resolved = resolveTipPool(tipsDb, targetId, schoolType);
        pool = resolved.pool;
    }

    if (!pool.length) throw new Error('No tips are available for the selected context');

    // יצירת אינדקס דטרמיניסטי לפי התאריך (מאופס מהיום כדי שטיפים חדשים יופיעו קודם)
    const now = new Date();
    const start = new Date('2026-05-16');
    let dayIndex = Math.floor((now - start) / (1000 * 60 * 60 * 24));
    if (dayIndex < 0) dayIndex = 0;

    // בחירת אינדקס בצורה עוקבת כדי למנוע חזרות ככל הניתן
    let finalIndex;
    if (poolKeyOverride && tipsDb[poolKeyOverride]) {
        if (isCountdown) {
            if (tipNumber === 1) {
                finalIndex = (dayIndex * 2) % pool.length;
            } else {
                finalIndex = (dayIndex * 2 + 1) % pool.length;
            }
        } else {
            // For vacation mode, each tipNumber is a separate list, so we just use dayIndex
            finalIndex = dayIndex % pool.length;
        }
    } else {
        if ((isDemo && target) || (target && target.isHappeningNow)) {
            // During vacation, tip 1 is a recommendation, so tip 2 is the ONLY regular tip per day.
            // Advance regular pool by 1 per day instead of 2.
            finalIndex = dayIndex % pool.length;
        } else {
            // כל יום "מתקדמים" ב-2 טיפים בתוך המאגר
            finalIndex = (dayIndex * 2 + (tipNumber - 1)) % pool.length;
        }
    }

    return pool[finalIndex];
}

function handleAiTip() {
    loadDailyState();
    const targetId = userConfig.activeTargetId;
    const currentState = getDailyTipState(targetId);
    if (currentState.clicks >= 2) return;

    const btn = document.getElementById('main-ai-btn'); const btnText = document.getElementById('ai-btn-text'); const loader = document.getElementById('ai-btn-loader');
    btn.style.opacity = '0.7'; btn.style.pointerEvents = 'none'; btn.style.transform = 'scale(0.98)';
    loader.style.display = 'inline-block'; btnText.innerHTML = loadingPhrases[Math.floor(Math.random() * loadingPhrases.length)];

    const target = activeEventsList.find(e => e.id === targetId);
    if (!target || target.isCustom || target.id.startsWith('custom_')) {
        btn.style.opacity = '1'; btn.style.transform = 'scale(1)'; loader.style.display = 'none'; btn.style.pointerEvents = 'auto';
        return;
    }
    const schoolNamesEng = { 'elem': 'elementary', 'middle': 'middle', 'high': 'high' };
    const schoolNameEng = schoolNamesEng[userConfig.schoolType] || userConfig.schoolType;

    // שליחת אירוע עם שם ייחודי באנגלית
    const descriptiveEventName = `tip_${currentState.clicks + 1}_${schoolNameEng}`;
    trackEvent(descriptiveEventName, {
        'target_id': target.id,
        'school_type': userConfig.schoolType,
        'tip_number': currentState.clicks + 1,
        'tip_label': `Tip ${currentState.clicks + 1} ${schoolNameEng}`
    });

    // גיבוי עם השם הכללי
    trackEvent('click_ai_tip', {
        'school_type': schoolNameEng,
        'tip_number': currentState.clicks + 1
    });

    setTimeout(async () => {
        try {
            const selectedTip = await getSmartTip(target.id, userConfig.schoolType, currentState.clicks + 1);
            currentState.clicks++; if (!currentState.texts) currentState.texts = [];
            currentState.texts.push(selectedTip); setDailyTipState(targetId, currentState); saveDailyState();
            renderTipBox(targetId, true);
        } catch (error) {
            console.error(error);
            trackEvent('tip_load_failed', { 'target_id': target.id });
            btnText.innerHTML = "לא הצלחנו לטעון טיפ כרגע. נסו שוב עוד רגע ✨";
            btn.disabled = false; btn.style.pointerEvents = 'auto'; btn.removeAttribute('aria-disabled');
        } finally {
            btn.style.opacity = '1'; btn.style.transform = 'scale(1)'; loader.style.display = 'none';
        }
    }, 800);
}
function updateNextVacationButtonText() {
    const btn = document.getElementById('btn-next-vacation');
    const demoBtn = document.getElementById('btn-demo-next-vacation');
    if (!btn && !demoBtn) return;

    const choice = document.querySelector('input[name="schoolType"]:checked');
    const schoolType = choice ? choice.value : 'elem';

    const now = Date.now();
    const currentTargets = [...allTargets, ...targets2027];

    let isVacationNow = false;
    for (const e of currentTargets) {
        if (e.type && e.type !== schoolType && !(schoolType === 'middle' && e.id.startsWith('summerHigh'))) continue;
        if (e.id === 'summerMiddlePrep' || e.id === 'summerElemLow' || e.id.startsWith('atzmaut') || e.id.startsWith('lagbaomer')) continue;

        if (e.isSummer) {
            const summerEnd = new Date(e.date.getFullYear(), 8, 1);
            if (e.date.getTime() <= now && now < summerEnd.getTime()) {
                isVacationNow = true;
                break;
            }
        } else {
            const durationMap = {
                'atzmaut': 1, 'lagbaomer': 1, 'shavuot': 3,
                'roshHashana': 3, 'kippurSukkot': schoolType === 'high' ? 15 : 14, 'hanukkah': 7,
                'purim': 2, 'pesach': 16
            };
            const baseName = e.id.replace(/\d+$/, '');
            const days = durationMap[baseName] || 1;
            const endDate = new Date(e.date);
            endDate.setDate(endDate.getDate() + days);
            endDate.setHours(0, 0, 0, 0);
            if (e.date.getTime() <= now && now < endDate.getTime()) {
                isVacationNow = true;
                break;
            }
        }
    }

    if (isVacationNow) {
        if (btn) btn.innerHTML = 'כמה ימים נשאר עד תחילת הלימודים? <span aria-hidden="true" style="font-size: 1.15em;">⏳</span>';
        if (demoBtn) demoBtn.innerHTML = 'תחילת הלימודים ⏳';
    } else {
        if (btn) btn.innerHTML = 'התחל ספירה לחופש הקרוב <span aria-hidden="true" style="font-size: 1.15em;">🚀</span>';
        if (demoBtn) demoBtn.innerHTML = 'לחופש הקרוב 🚀';
    }
}

window.onload = () => {
    updateSponsorTexts();
    updateNextVacationButtonText();
    initPWA();
    setupManualCopyListener();
    const urlParams = new URLSearchParams(window.location.search);

    if (urlParams.get('show_demo') === 'true') {
        document.title = "מתי באמת החופש? ספירה לאחור בלי שבתות שישי וחגים | נטו חופש";
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute("content", "מתי באמת החופש? ספירה לאחור בלי שבתות שישי וחגים | נטו חופש");

        const seoFooterH2 = document.querySelector('.seo-footer h2');
        if (seoFooterH2) seoFooterH2.textContent = "מתי באמת החופש 2026? ספירה לאחור - נטו חופש";

        const setupSteps = document.querySelectorAll('.setup-step');
        if (setupSteps.length >= 2) {
            setupSteps[1].style.marginTop = '2px';
        }

        const defaultBtns = document.getElementById('default-action-buttons');
        const demoBtns = document.getElementById('demo-action-buttons');
        if (defaultBtns && demoBtns) {
            defaultBtns.style.display = 'none';
            demoBtns.style.display = 'block';
        }
    }

    if (shouldOpenInstallVideo) {
        openSafariInstallVideoModal();
    }

    // תמיכה במקלדת ונגישות לסגירת חלונות
    document.addEventListener('keydown', function (event) {
        if (event.key === "Escape") {
            if (typeof closeIosModal === 'function') closeIosModal();
            if (typeof closeVipModal === 'function') closeVipModal();
            if (typeof closeLegalModal === 'function') closeLegalModal();
            if (!isDedicatedCustomPage()) {
                const customModal = document.getElementById('custom-countdown-modal');
                if (customModal && customModal.style.display !== 'none') closeCustomModal();
            }
            const a11yMenu = document.getElementById('a11y-menu');
            if (a11yMenu) a11yMenu.style.display = 'none';
        }
    });
};

function getCountdownNavigationUrl(target) {
    const url = new URL(window.location.href);
    const choice = document.querySelector('input[name="schoolType"]:checked');
    url.hash = '';
    url.searchParams.delete('dino');
    url.searchParams.delete('modal');
    url.searchParams.set('started', 'true');
    url.searchParams.set('targetIntent', target);
    if (choice) url.searchParams.set('schoolType', choice.value);
    else url.searchParams.delete('schoolType');
    url.searchParams.set('studyFriday', document.getElementById('friday-toggle').checked ? '1' : '0');
    return url.href;
}

function isNetoStandalone() {
    return (window.navigator && window.navigator.standalone === true) ||
           (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
}

function isNetoIOS() {
    const ua = window.navigator.userAgent || '';
    return (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !window.MSStream;
}

function isNetoIOSStandalone() {
    // Only iOS Safari in standalone mode (Home Screen WebClip) requires SPA in-page transition
    // to prevent Safari from opening external tabs or reloading with a white flash.
    // Android PWA handles internal navigation natively within the app window and triggers AdSense Vignettes cleanly!
    return isNetoIOS() && isNetoStandalone();
}

function updateCountdownStartLinks() {
    const isIOSStandalone = isNetoIOSStandalone();
    const hasSchool = !!document.querySelector('input[name="schoolType"]:checked');
    document.querySelectorAll('[data-countdown-start]').forEach(link => {
        if (isIOSStandalone) {
            link.href = 'javascript:void(0)';
        } else {
            link.href = hasSchool ? getCountdownNavigationUrl(link.dataset.countdownStart) : '#setup-screen';
        }
    });
}

function prepareCountdownNavigation(event, link) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    }
    const choice = document.querySelector('input[name="schoolType"]:checked');
    if (!choice) {
        const errMsg = document.getElementById('error-message');
        if (errMsg) {
            errMsg.style.display = 'block';
            errMsg.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return false;
    }
    const targetIntent = (link && link.dataset && link.dataset.countdownStart) ? link.dataset.countdownStart : 'next';

    try {
        localStorage.setItem('neto_userConfig', JSON.stringify({
            schoolType: choice.value,
            studyFriday: document.getElementById('friday-toggle').checked,
            targetIntent: targetIntent,
            activeTargetId: (targetIntent === 'next' || targetIntent === 'summer') ? '' : userConfig.activeTargetId
        }));
    } catch (e) { }

    const navUrl = getCountdownNavigationUrl(targetIntent);
    try {
        sessionStorage.removeItem('neto_justStarted');
        history.replaceState(null, '', navUrl);
    } catch (e) { }

    // Instantly pin scroll to top so the user never sees any bottom elements
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Smooth aesthetic transition from setup screen to main countdown screen
    const setupScreen = document.getElementById('setup-screen');
    if (setupScreen) {
        setupScreen.style.transition = 'opacity 0.2s cubic-bezier(0.4, 0, 0.2, 1)';
        setupScreen.style.opacity = '0';
        setTimeout(() => {
            setupScreen.style.display = 'none';
            setupScreen.style.opacity = '';
            setupScreen.style.transition = '';
            initApp(targetIntent, true);
        }, 180);
    } else {
        initApp(targetIntent, true);
    }

    return false;
}

function startCountdownFromUrl() {
    if (isDedicatedCustomPage()) return false;

    // If the countdown is already running / visible, never run a duplicate start
    const mainScreen = document.getElementById('main-screen');
    if (mainScreen && mainScreen.style.display === 'flex') {
        return true;
    }

    const params = new URLSearchParams(window.location.search);
    let school = params.get('schoolType');
    if (!school) {
        try {
            const saved = JSON.parse(localStorage.getItem('neto_userConfig'));
            if (saved && saved.schoolType) school = saved.schoolType;
        } catch (e) { }
    }
    if (['elem', 'middle', 'high'].includes(school)) {
        const radio = document.querySelector(`input[name="schoolType"][value="${school}"]`);
        if (radio) {
            radio.checked = true;
            updateSchoolSelection(radio);
        }
    }
    let friday = params.get('studyFriday');
    if (friday === null || friday === undefined) {
        try {
            const saved = JSON.parse(localStorage.getItem('neto_userConfig'));
            if (saved && saved.studyFriday !== undefined) friday = saved.studyFriday ? '1' : '0';
        } catch (e) { }
    }
    if (friday === '0' || friday === '1') {
        const toggle = document.getElementById('friday-toggle');
        if (toggle) {
            toggle.checked = friday === '1';
            updateFridayToggle();
        }
    }
    updateCountdownStartLinks();
    let target = params.get('targetIntent') || (params.get('started') === 'true' ? 'next' : null);
    if (!target) {
        try {
            const justStarted = sessionStorage.getItem('neto_justStarted');
            if (justStarted) {
                sessionStorage.removeItem('neto_justStarted');
                target = justStarted;
            }
        } catch (e) { }
    }
    if (!target || !document.querySelector('input[name="schoolType"]:checked')) return false;

    // Clean up temporary session flag so back/forward won't re-trigger
    try { sessionStorage.removeItem('neto_justStarted'); } catch (e) { }

    // This document loads after an offered vignette is dismissed, or immediately if none is served.
    const splash = document.getElementById('neto-splash');
    if (splash) {
        splash.classList.add('splash-hiding');
        setTimeout(() => {
            splash.style.display = 'none';
        }, 350);
    }
    document.body.classList.remove('splash-active');
    initApp(target, true);
    return true;
}

let lastInitAppTimestamp = 0;

function initApp(countdownTarget = 'summer', forceStart = false) {
    const restartingDino = new URLSearchParams(window.location.search).get('dino') === '1';
    const now = Date.now();
    // Guard against rapid duplicate trigger (within 2 seconds) when main screen is already up
    if (!forceStart && (now - lastInitAppTimestamp < 2000) && document.getElementById('main-screen').style.display === 'flex') {
        return;
    }
    lastInitAppTimestamp = now;

    let choice = document.querySelector('input[name="schoolType"]:checked');
    if (!choice) {
        try {
            const saved = JSON.parse(localStorage.getItem('neto_userConfig'));
            if (saved && saved.schoolType) {
                const radio = document.querySelector(`input[name="schoolType"][value="${saved.schoolType}"]`);
                if (radio) {
                    radio.checked = true;
                    updateSchoolSelection(radio);
                    choice = radio;
                }
            }
        } catch (e) { }
    }
    if (!choice) { document.getElementById('error-message').style.display = 'block'; return; }
    window.scrollTo(0, 0);
    userConfig.schoolType = choice.value; userConfig.studyFriday = document.getElementById('friday-toggle').checked;
    userConfig.targetIntent = countdownTarget;
    if (countdownTarget === 'next' || countdownTarget === 'summer') {
        if (userConfig.activeTargetId && userConfig.activeTargetId.startsWith('custom_')) {
            userConfig.activeTargetId = '';
        }
    }

    try {
        localStorage.setItem('neto_userConfig', JSON.stringify({
            schoolType: userConfig.schoolType,
            studyFriday: userConfig.studyFriday,
            targetIntent: userConfig.targetIntent,
            activeTargetId: userConfig.activeTargetId
        }));
    } catch (e) { }

    const schoolNamesEng = { 'elem': 'elementary', 'middle': 'middle', 'high': 'high' };
    const schoolNameEng = schoolNamesEng[userConfig.schoolType] || userConfig.schoolType;

    // שליחת אירוע ספציפי לסוג בית הספר (באנגלית)
    trackEvent('start_' + schoolNameEng);
    
    // Prevent flooding analytics with unique timestamps for custom countdowns
    const safeTargetName = countdownTarget.startsWith('custom_') ? 'custom_personal' : countdownTarget;
    trackEvent('start_countdown_' + safeTargetName);

    // אירוע כללי עם פרמטרים לניתוח קל יותר
    trackEvent('app_start', {
        'school_type': schoolNameEng,
        'study_friday': userConfig.studyFriday ? 'yes' : 'no',
        'countdown_target': safeTargetName
    });

    showMainScreen();
    // גלילה קלה למטה כדי שיראו את ה"בחרו יעד ספירה" והבאנר לא יסתיר
    if (!restartingDino) {
        setTimeout(() => {
            const isAndroid = /Android/i.test(navigator.userAgent);
            window.scrollTo({ top: isAndroid ? 15 : 50, behavior: 'smooth' });
        }, 100);
    }
}

function resetApp() {
    window.scrollTo(0, 0); trackEvent('click_change_settings');
    try { localStorage.removeItem('neto_userConfig'); } catch (e) { }
    try { sessionStorage.removeItem('neto_justStarted'); } catch (e) { }
    const subPages = ['/hanukkah', '/taanit-esther', '/purim', '/pesach', '/asru-chag', '/atzmaut', '/lag-baomer', '/shavuot', '/summer-high', '/summer'];
    if (subPages.some(p => window.location.pathname.includes(p))) {
        if (window.location.hostname.includes('neto-hofesh.co.il') || (!window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1') && window.location.protocol !== 'file:')) {
            window.location.href = 'https://www.neto-hofesh.co.il/';
        } else {
            window.location.href = '../index.html';
        }
        return;
    }
    if (window.cleanupDinoGame) window.cleanupDinoGame();
    const setupUrl = new URL(window.location.href);
    ['started', 'targetIntent', 'schoolType', 'studyFriday'].forEach(key => setupUrl.searchParams.delete(key));
    if (setupUrl.hash.startsWith('#go-')) setupUrl.hash = '';
    if (window.__netoAdSenseLoaded || document.getElementById('neto-adsense-script')) {
        window.location.replace(setupUrl.href);
        return;
    }
    window.history.replaceState(null, '', setupUrl.href);
    if (timerInterval) clearInterval(timerInterval);
    lastInitAppTimestamp = 0;
    userConfig = { schoolType: '', studyFriday: false, activeTargetId: '' }; confettiFired = false;
    document.getElementById('main-screen').style.display = 'none'; document.getElementById('setup-screen').style.display = 'flex';
    document.documentElement.classList.remove('started-instant');

    const premiumSelector = document.getElementById('premium-theme-selector');
    if (premiumSelector) {
        if (document.body.classList.contains('premium-active')) {
            premiumSelector.style.display = 'block';
            const isGold = document.body.classList.contains('theme-gold');
            const themeValue = isGold ? 'gold' : 'default';
            const radio = document.querySelector(`input[name="vipTheme"][value="${themeValue}"]`);
            if (radio) {
                radio.checked = true;
                if (typeof updateThemeSelection === 'function') updateThemeSelection(radio);
            }
        } else {
            premiumSelector.style.display = 'none';
        }
    }

    const btn = document.getElementById('main-ai-btn'); document.getElementById('ai-btn-text').innerHTML = "לחצו לטיפ אופטימיות יומי ✨";
    btn.classList.remove('has-tip'); btn.disabled = false; btn.style.pointerEvents = 'auto';
    const sponsorBanner = document.getElementById('tip-sponsor-banner'); if (sponsorBanner) sponsorBanner.style.display = 'none';
    const elemSocial = document.getElementById('social-elem-banner'); if (elemSocial) elemSocial.style.display = 'none';
    const highSocial = document.getElementById('social-high-banner'); if (highSocial) highSocial.style.display = 'none';
    const demoBanner = document.getElementById('demo-banner'); if (demoBanner) demoBanner.style.display = 'none';
    const avigailBanner = document.getElementById('avigail-banner'); if (avigailBanner) avigailBanner.style.display = 'none';
    const jobsBanner = document.getElementById('jobs-banner'); if (jobsBanner) jobsBanner.style.display = 'none';
    const fitnessBanner = document.getElementById('fitness-banner'); if (fitnessBanner) fitnessBanner.style.display = 'none';
}

function updateSchoolSelection(radio) {
    document.querySelectorAll('.option-card').forEach(c => c.classList.remove('selected'));
    radio.parentElement.classList.add('selected');
    document.getElementById('error-message').style.display = 'none';
    updateNextVacationButtonText();
    updateCountdownStartLinks();
}

function updateThemeSelection(radio) {
    document.querySelectorAll('input[name="vipTheme"]').forEach(input => {
        if (input.parentElement) {
            input.parentElement.classList.remove('selected');
        }
    });
    if (radio && radio.parentElement) {
        radio.parentElement.classList.add('selected');
    }
}

function updateFridayToggle() {
    const toggle = document.getElementById('friday-toggle'); trackEvent('toggle_friday', { 'study_friday': toggle.checked });
    const hint = document.getElementById('friday-hint-text');
    hint.textContent = toggle.checked ? 'כן, יש לנו לימודים בשישי ☹️' : 'לא, אצלנו שישי זה חופש 😊';
    hint.style.color = toggle.checked ? '#ef4444' : 'var(--text-muted)';
    updateCountdownStartLinks();
}

const netDaysCache = {};

function calculateNetDays(targetDate, forceNoFriday = false, targetId = null) {
    const now = new Date();
    const cacheKey = `${targetDate.getTime()}_${userConfig.schoolType}_${userConfig.studyFriday}_${forceNoFriday}_${targetId}_${now.toDateString()}_${now.getHours() >= 15 ? 'pm' : 'am'}`;
    if (netDaysCache[cacheKey] !== undefined) return netDaysCache[cacheKey];
    let count = 0, current = new Date(now);
    // אם השעה 15:00 ומעלה, היום הנוכחי כבר לא נחשב כיום לימודים (התלמידים סיימו)
    if (now.getHours() >= 15) current.setDate(current.getDate() + 1);
    current.setHours(0, 0, 0, 0);

    // מאפסים את שעת יעד הספירה לחצות כדי שיום תחילת החופש עצמו לא ייספר כיום לימודים
    const targetNormalized = new Date(targetDate);
    targetNormalized.setHours(0, 0, 0, 0);

    while (current < targetNormalized) {
        const dStr = current.getFullYear() + '-' + String(current.getMonth() + 1).padStart(2, '0') + '-' + String(current.getDate()).padStart(2, '0');

        let isSummerDay = false;
        if (userConfig.schoolType === 'elem') {
            if (current.getMonth() === 6 || current.getMonth() === 7) isSummerDay = true;
        } else {
            if ((current.getMonth() === 5 && current.getDate() >= 21) || current.getMonth() === 6 || current.getMonth() === 7) isSummerDay = true;
            if (current.getFullYear() === 2026 && current.getMonth() === 5 && current.getDate() >= 19) isSummerDay = true;
        }

        if (isSummerDay && targetId !== 'summerMiddlePrep' && targetId !== 'summerElemLow') {
            current.setDate(current.getDate() + 1);
            continue;
        }

        // ימי שישי של בית הספר של החופש הגדול ביולי אינם נלמדים (גם אם לומדים בשישי בשגרת הלימודים)
        const isJulyOrLater = current.getMonth() >= 6; // 6 = July
        const isFridayStudy = userConfig.studyFriday && !(forceNoFriday && isJulyOrLater);
        if (current.getDay() !== 6 && (current.getDay() !== 5 || isFridayStudy) && !activeHolidays.includes(dStr)) count++;
        current.setDate(current.getDate() + 1);
    }
    netDaysCache[cacheKey] = count;
    return count;
}

function animateNetDays(finalValue, targetId = null) {
    if (netDaysAnimationId) { cancelAnimationFrame(netDaysAnimationId); netDaysAnimationId = null; }
    const obj = document.getElementById('main-net-days');
    if (!obj) return;
    if (typeof finalValue !== 'number' || finalValue <= 0) {
        obj.textContent = finalValue <= 0 ? "הגיע!" : finalValue;
        isAnimatingNetDays = false;
        return;
    }

    isAnimatingNetDays = true;
    const currentId = targetId || userConfig.activeTargetId || '';

    // בדיקה האם מדובר בחג רחוק / מאוחר יותר בלוח השנה
    const isLateHoliday = (
        finalValue >= 90 ||
        currentId.includes('summer') ||
        currentId.includes('shavuot') ||
        currentId.includes('pesach') ||
        currentId.includes('atzmaut') ||
        currentId.includes('lagbaomer') ||
        currentId.includes('purim')
    );

    // התאמת טווח הימים היורדים ומשך הזמן (ארוך ומותח יותר ככל שהחג רחוק יותר)
    let offset = 65;
    let duration = 1500;

    if (finalValue <= 35) {
        offset = 50;
        duration = 1300;
    } else if (finalValue <= 75) {
        offset = 70;
        duration = 1700;
    } else if (finalValue <= 130) {
        offset = isLateHoliday ? 95 : 80;
        duration = isLateHoliday ? 2200 : 1900;
    } else {
        // חגים רחוקים במיוחד (פסח, שבועות, החופש הגדול וכו') - טעינה מוארכת וכיפית
        offset = 115;
        duration = 2700; // 2.7 שניות כדי שהמשתמש יספיק לראות את הספירה במלואה גם אחרי הגלילה למעלה
    }

    const startValue = finalValue + offset;
    let startTimestamp = null;

    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeProgress = 1 - Math.pow(1 - progress, 3);
        const currentVal = Math.round(startValue - (startValue - finalValue) * easeProgress);
        obj.textContent = currentVal;

        if (progress < 1) {
            netDaysAnimationId = window.requestAnimationFrame(step);
        } else {
            obj.textContent = finalValue;
            isAnimatingNetDays = false;
            netDaysAnimationId = null;
        }
    };
    netDaysAnimationId = window.requestAnimationFrame(step);
}

function animateAbsoluteTimer(diff) {
    if (absAnimationId) { cancelAnimationFrame(absAnimationId); absAnimationId = null; }
    if (diff <= 0) {
        isAnimatingAbs = false;
        return;
    }
    
    const finalDays = Math.floor(diff / 86400000);
    const finalHours = Math.floor((diff % 86400000) / 3600000);
    const finalMins = Math.floor((diff % 3600000) / 60000);
    const finalSecs = Math.floor((diff % 60000) / 1000);
    
    setDomText('abs-hours', String(finalHours).padStart(2, '0'));
    setDomText('abs-mins', String(finalMins).padStart(2, '0'));
    setDomText('abs-secs', String(finalSecs).padStart(2, '0'));

    isAnimatingAbs = true;
    const startValue = finalDays + 75;
    const duration = 1500;
    let startTimestamp = null;

    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        
        const currentVal = Math.floor(startValue - (startValue - finalDays) * easeProgress);
        setDomText('abs-days', currentVal);

        if (progress < 1) {
            absAnimationId = window.requestAnimationFrame(step);
        } else {
            setDomText('abs-days', finalDays);
            isAnimatingAbs = false;
            absAnimationId = null;
        }
    };
    
    absAnimationId = window.requestAnimationFrame(step);
}

function getActiveHolidayFromUrlOrWindow() {
    if (window.NETO_ACTIVE_HOLIDAY) return window.NETO_ACTIVE_HOLIDAY;
    try {
        const hash = window.location.hash;
        if (hash && hash.startsWith('#go-')) {
            return hash.substring(4);
        }
        const path = window.location.pathname;
        const holidaySlugs = {
            '/hanukkah': 'hanukkah2026',
            '/taanit-esther': 'purim2027',
            '/purim': 'purim2027',
            '/pesach': 'pesach2027',
            '/asru-chag': 'pesach2027',
            '/atzmaut': 'atzmaut2027',
            '/lag-baomer': 'lagbaomer',
            '/shavuot': 'shavuot2027',
            '/summer-high': 'summerHigh2027',
            '/summer': 'summerElem2027'
        };
        for (const [slug, targetId] of Object.entries(holidaySlugs)) {
            if (path.includes(slug)) return targetId;
        }
    } catch (e) { }
    return null;
}

function applyHolidayLandingPageMode() {
    try {
        const activeHolidayId = window.NETO_ACTIVE_HOLIDAY || getActiveHolidayFromUrlOrWindow();
        if (activeHolidayId) {
            const holidayObj = allTargets.find(t => t.id === activeHolidayId) || targets2027.find(t => t.id === activeHolidayId);
            if (holidayObj) {
                const btnNext = document.getElementById('btn-demo-next-vacation');
                if (btnNext) {
                    btnNext.innerHTML = `ספירה לאחור ל${holidayObj.name} ${holidayObj.icon || '⏳'}`;
                }
                const demoTitle = document.querySelector('.demo-buttons-title');
                if (demoTitle) {
                    demoTitle.textContent = 'התחל ספירה לאחור עד:';
                }
                if (activeHolidayId === 'summerHigh2027' || activeHolidayId === 'summerHigh') {
                    const radioHigh = document.querySelector('input[name="schoolType"][value="high"]');
                    if (radioHigh) radioHigh.checked = true;
                } else if (activeHolidayId === 'summerElem2027' || activeHolidayId === 'summerElem' || activeHolidayId === 'summerElemLow') {
                    const radioElem = document.querySelector('input[name="schoolType"][value="elem"]');
                    if (radioElem) radioElem.checked = true;
                }
            }
        }
    } catch (e) { }
}

function showMainScreen(options = {}) {
    ensureSchoolTypeHydrated();
    if (typeof window.loadNetoAdSense === 'function') {
        window.loadNetoAdSense();
    }
    const setupScreenEl = document.getElementById('setup-screen');
    const mainScreenEl = document.getElementById('main-screen');
    if (setupScreenEl) setupScreenEl.style.display = 'none';
    if (mainScreenEl) mainScreenEl.style.display = 'flex';
    document.body.classList.add('app-ready');
    const excludingEl = document.getElementById('excluding-label');
    if (excludingEl) excludingEl.textContent = userConfig.studyFriday ? "(בלי חגים ושבת)" : "(בלי חגים, שישי ושבת)";

    const demoBanner = document.getElementById('demo-banner');
    const avigailBanner = document.getElementById('avigail-banner');
    const fitnessBanner = document.getElementById('fitness-banner');
    const jobsBanner = document.getElementById('jobs-banner');
    const highSocial = document.getElementById('social-high-banner');
    const elemSocial = document.getElementById('social-elem-banner');

    const isExperimentalSite = window.location.hostname.includes('github.io');
    const urlParams = new URLSearchParams(window.location.search);
    const isDemo = urlParams.get('show_demo') === 'true' || isExperimentalSite;

    if (!document.getElementById('dino-school-script') && typeof window.startDinoGame !== 'function') {
        const script = document.createElement('script');
        script.id = 'dino-school-script';
        script.src = 'assets/js/games/dino-school.js?v=20261013-dino-vignette-1';
        document.body.appendChild(script);
    }

    if (!allTargets.find(t => t.id === 'roshHashana2026')) {
        allTargets.push(...targets2027);
        activeHolidays.push(...holidays2027);
    }
    activeHolidays = activeHolidays.filter(date => date !== '2026-10-04');
    if (userConfig.schoolType === 'high') activeHolidays.push('2026-10-04');

    if (userConfig.schoolType === 'elem') {
        if (demoBanner) {
            demoBanner.style.display = 'none';
            // trackEvent('view_ad_summer_wheels_sticky');
        }
        if (avigailBanner) {
            // avigailBanner.style.display = 'flex';
            // trackEvent('view_ad_avigail_sticky');
            avigailBanner.style.display = 'none';
        }
        if (jobsBanner) jobsBanner.style.display = 'none';

        if (highSocial) highSocial.style.display = 'none';
        if (elemSocial) elemSocial.style.display = 'block';



    } else if (userConfig.schoolType === 'high') {
        if (demoBanner) demoBanner.style.display = 'none';
        if (avigailBanner) avigailBanner.style.display = 'none';
        if (jobsBanner) jobsBanner.style.display = 'none';
        if (fitnessBanner) fitnessBanner.style.display = 'none';
        if (highSocial) highSocial.style.display = 'block';
        if (elemSocial) elemSocial.style.display = 'none';


    } else {
        if (demoBanner) demoBanner.style.display = 'none';
        if (avigailBanner) avigailBanner.style.display = 'none';
        if (jobsBanner) jobsBanner.style.display = 'none';
        if (fitnessBanner) fitnessBanner.style.display = 'none';
        if (highSocial) highSocial.style.display = 'block';
        if (elemSocial) elemSocial.style.display = 'none';


    }

    if (userConfig.schoolType === 'elem' && fitnessBanner) {
        // fitnessBanner.style.display = 'flex';
        // trackEvent('view_ad_roei_katav_sticky');
    }

    const summerHighObj = allTargets.find(t => t.id === 'summerHigh');
    if (summerHighObj) { if (!userConfig.studyFriday) summerHighObj.date = new Date('2026-06-18T08:15:00'); else summerHighObj.date = new Date('2026-06-19T08:15:00'); }

    // 2027 High school summer vacation ALWAYS starts on June 21, since June 20 is a Sunday.
    // No dynamic adjustment needed for summerHigh2027.

    const summerElemLowObj = allTargets.find(t => t.id === 'summerElemLow');
    if (summerElemLowObj) { if (!userConfig.studyFriday) summerElemLowObj.date = new Date('2026-07-30T08:15:00'); else summerElemLowObj.date = new Date('2026-07-31T08:15:00'); }

    const now = Date.now();
    activeEventsList = allTargets.filter(e => {
        if (e.isSchoolDay) return false;
        let isHappening = false;
        e.isHappeningNow = false;

        if (e.isSummer) {
            const summerEnd = new Date(e.date.getFullYear(), 8, 1);
            if (e.date.getTime() <= now && now < summerEnd.getTime()) {
                isHappening = true;
                e.isHappeningNow = true;
                e.endDate = summerEnd;
            }
        } else {
            const durationMap = {
                'atzmaut': 1, 'lagbaomer': 1, 'shavuot': 3,
                'roshHashana': 3, 'kippurSukkot': userConfig.schoolType === 'high' ? 15 : 14, 'hanukkah': 7,
                'purim': 2, 'pesach': 16
            };
            const baseName = e.id.replace(/\d+$/, '');
            const days = durationMap[baseName] || 1;
            const endDate = new Date(e.date);
            endDate.setDate(endDate.getDate() + days);
            endDate.setHours(0, 0, 0, 0);

            if (!e.isSchoolDay && e.date.getTime() <= now && now < endDate.getTime()) {
                isHappening = true;
                e.isHappeningNow = true;
                e.endDate = endDate;
            }
        }

        if (e.date.getTime() <= now && !isHappening) return false;

        if (e.type) {
            if (userConfig.schoolType === 'elem' && e.type !== 'elem') return false;
            if (userConfig.schoolType === 'middle' && !(e.type === 'middle' || (e.type === 'high' && e.id.startsWith('summerHigh')))) return false;
            if (userConfig.schoolType === 'high' && e.type !== 'high') return false;
        }

        if (!e.isSummer) return true;

        if (userConfig.schoolType === 'elem') return e.type === 'elem';
        if (userConfig.schoolType === 'middle') return e.type === 'middle' || (e.type === 'high' && e.id.startsWith('summerHigh'));
        if (userConfig.schoolType === 'high') return e.type === 'high';
        return false;
    });
    
    // Add custom countdowns
    try {
        const customCountdowns = loadCustomCountdowns({ pruneExpired: true });
        customCountdowns.forEach(c => {
            const cDate = new Date(c.date);
            if (!isNaN(cDate.getTime()) && cDate.getTime() > now) {
                const rawName = String(c.name || '');
                const hasEmoji = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u.test(rawName);
                const rawIcon = c.icon || c.emoji || '';
                const isDefaultIcon = (!rawIcon || rawIcon === '📅' || rawIcon === '🗓️');
                const finalIcon = (hasEmoji && isDefaultIcon) ? '' : (rawIcon || '🗓️');
                activeEventsList.push({
                    id: c.id,
                    name: rawName,
                    date: cDate,
                    icon: finalIcon,
                    bg: '#f1f5f9',
                    theme: c.theme || 'default',
                    color: c.color || null,
                    lengthText: 'ספירה אישית',
                    isCustom: true
                });
            }
        });
    } catch (e) {
        console.warn('Error loading custom countdowns:', e);
    }

    activeEventsList.sort((a, b) => a.date - b.date);

    const activeHolidayFromUrl = window.NETO_ACTIVE_HOLIDAY || getActiveHolidayFromUrlOrWindow();
    const schoolVacations = activeEventsList.filter(t => !t.isCustom && !t.id.startsWith('custom_'));
    const defaultSchoolVacationId = schoolVacations.length > 0 ? schoolVacations[0].id : '';
    const preserveCurrentTarget = Boolean(
        options && options.preserveCurrentTarget &&
        userConfig.activeTargetId &&
        activeEventsList.some(t => t.id === userConfig.activeTargetId)
    );

    if (preserveCurrentTarget) {
        userConfig.targetIntent = null;
    } else if (userConfig.targetIntent && userConfig.targetIntent.startsWith('custom_') && activeEventsList.some(t => t.id === userConfig.targetIntent)) {
        userConfig.activeTargetId = userConfig.targetIntent;
        userConfig.targetIntent = null;
    } else if (activeHolidayFromUrl && activeEventsList.some(t => t.id === activeHolidayFromUrl)) {
        userConfig.activeTargetId = activeHolidayFromUrl;
        userConfig.targetIntent = null;
    } else if (userConfig.targetIntent) {
        let selectedId = '';
        if (userConfig.targetIntent === 'next') {
            const nextVacation = schoolVacations.find(t =>
                !t.id.startsWith('atzmaut') &&
                !t.id.startsWith('lagbaomer') &&
                t.id !== 'summerMiddlePrep' &&
                t.id !== 'summerElemLow'
            );
            selectedId = nextVacation ? nextVacation.id : defaultSchoolVacationId;
        } else if (userConfig.targetIntent === 'summer') {
            const nextSummer = schoolVacations.find(t => t.isSummer && !t.isHappeningNow) || schoolVacations.find(t => t.isSummer);
            selectedId = nextSummer ? nextSummer.id : defaultSchoolVacationId;
        } else {
            // Generic: targetIntent is a direct targetId (e.g. 'purim2027', 'pesach2027', etc.)
            const directMatch = activeEventsList.find(t => t.id === userConfig.targetIntent);
            selectedId = directMatch ? directMatch.id : defaultSchoolVacationId;
        }
        userConfig.activeTargetId = selectedId;
        userConfig.targetIntent = null;
    }

    if (!userConfig.activeTargetId || !activeEventsList.some(t => t.id === userConfig.activeTargetId)) {
        userConfig.activeTargetId = defaultSchoolVacationId;
    }
    renderHolidays();
    selectTarget(userConfig.activeTargetId, false);
    if (timerInterval) clearInterval(timerInterval); timerInterval = setInterval(updateDashboard, 1000);

    if (urlParams.get('dino') === '1') {
        const launchDino = () => {
            if (typeof window.startDinoGame !== 'function') return false;
            if (urlParams.get('dinoAdAttempt') === '1') {
                sessionStorage.setItem('dinoLastAdTime', String(Date.now()));
                sessionStorage.setItem('dinoGamesSinceAd', '0');
            }
            urlParams.delete('dino');
            urlParams.delete('dinoAdAttempt');
            const newUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '') + window.location.hash;
            window.history.replaceState({}, '', newUrl);
            window.startDinoGame();
            return true;
        };

        if (!launchDino()) {
            let attempts = 0;
            const tryStart = setInterval(() => {
                if (launchDino()) clearInterval(tryStart);
                else if (++attempts >= 30) {
                    clearInterval(tryStart);
                    document.documentElement.classList.remove('dino-restarting');
                }
            }, 100);
        }
    }
}

function updateActiveHolidayCard(id) {
    const container = document.getElementById('holidays-container');
    if (!container) return;
    const cards = container.querySelectorAll('.holiday-card');
    if (cards.length > 0) {
        cards.forEach(card => {
            if (card.dataset && card.dataset.targetId === id) {
                card.classList.add('active');
            } else {
                card.classList.remove('active');
            }
        });
    } else {
        renderHolidays();
    }
}

function isDedicatedCustomPage() {
    const path = window.location.pathname || '';
    return path.includes('/custom/') || path.endsWith('/custom') || path.endsWith('/custom/index.html');
}

function saveUserConfig() {
    try {
        if (!userConfig || !userConfig.schoolType) return;
        localStorage.setItem('neto_userConfig', JSON.stringify({
            schoolType: userConfig.schoolType,
            studyFriday: !!userConfig.studyFriday,
            targetIntent: userConfig.targetIntent || null,
            activeTargetId: userConfig.activeTargetId || ''
        }));
    } catch (e) {
        console.warn('Cannot save userConfig:', e);
    }
}

function ensureSchoolTypeHydrated() {
    if (userConfig.schoolType) return true;
    try {
        const checked = document.querySelector('input[name="schoolType"]:checked');
        if (checked && checked.value) {
            userConfig.schoolType = checked.value;
            const toggle = document.getElementById('friday-toggle');
            if (toggle) userConfig.studyFriday = !!toggle.checked;
            return true;
        }
        const saved = localStorage.getItem('neto_userConfig');
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && ['elem', 'middle', 'high'].includes(parsed.schoolType)) {
                userConfig.schoolType = parsed.schoolType;
                userConfig.studyFriday = !!parsed.studyFriday;
                return true;
            }
        }
    } catch (e) {}
    return false;
}

function loadCustomCountdowns({ pruneExpired = true } = {}) {
    let rawList = [];
    let needsPersist = false;
    try {
        const saved = localStorage.getItem('neto_customCountdowns');
        if (!saved) return [];
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) {
            console.warn('Resetting corrupted neto_customCountdowns data');
            localStorage.setItem('neto_customCountdowns', '[]');
            return [];
        }
        rawList = parsed;
    } catch (e) {
        console.warn('Failed to parse neto_customCountdowns, resetting:', e);
        try { localStorage.setItem('neto_customCountdowns', '[]'); } catch (_) {}
        return [];
    }

    const now = Date.now();
    const cleaned = [];
    for (const item of rawList) {
        if (!item || typeof item !== 'object' || !item.id || !item.name || !item.date) {
            needsPersist = true;
            continue;
        }
        const d = new Date(item.date);
        if (isNaN(d.getTime())) {
            needsPersist = true;
            continue;
        }
        if (pruneExpired && d.getTime() <= now) {
            needsPersist = true;
            continue;
        }
        const normalized = {
            id: String(item.id),
            name: String(item.name).trim(),
            date: d.toISOString(),
            icon: item.icon || item.emoji || '📅',
            theme: item.theme || 'default',
            color: item.color || null
        };
        if (!normalized.name) {
            needsPersist = true;
            continue;
        }
        cleaned.push(normalized);
    }

    if (needsPersist) {
        try {
            localStorage.setItem('neto_customCountdowns', JSON.stringify(cleaned));
        } catch (e) {}
    }
    return cleaned;
}

function saveCustomCountdownsList(list) {
    try {
        localStorage.setItem('neto_customCountdowns', JSON.stringify(list));
        return { ok: true };
    } catch (error) {
        console.error('Cannot save personal countdown:', error);
        return { ok: false, error };
    }
}

function formatLocalDateInput(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatLocalTimeInput(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return '08:00';
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function syncCustomDesignUI(typeVal, themeVal, colorVal) {
    const safeColor = colorVal || '#1e293b';
    const safeTheme = themeVal || 'default';
    const themeInput = document.getElementById('custom-theme');
    const colorInput = document.getElementById('custom-color');
    const typeInput = document.getElementById('custom-design-type');

    if (themeInput) themeInput.value = typeVal === 'theme' ? safeTheme : '';
    if (colorInput) colorInput.value = safeColor;
    if (typeInput) typeInput.value = typeVal;

    document.querySelectorAll('.theme-btn').forEach(btn => {
        const isMatch = typeVal === 'theme' && btn.getAttribute('data-theme') === safeTheme;
        btn.classList.toggle('active', isMatch);
    });

    let matchedColor = false;
    document.querySelectorAll('.color-btn').forEach(btn => {
        const isMatch = btn.getAttribute('data-color') === safeColor;
        if (isMatch) matchedColor = true;
        btn.style.borderColor = isMatch ? 'white' : 'transparent';
        btn.classList.toggle('active', isMatch);
    });
    if (!matchedColor) {
        const firstColorBtn = document.querySelector('.color-btn');
        if (firstColorBtn) {
            firstColorBtn.style.borderColor = 'white';
            firstColorBtn.classList.add('active');
            if (colorInput && !colorVal) {
                colorInput.value = firstColorBtn.getAttribute('data-color') || '#1e293b';
            }
        }
    }

    if (typeof toggleDesignType === 'function') {
        toggleDesignType(typeVal);
    }
}

function cleanCustomTargetFromUrl(targetId) {
    try {
        const url = new URL(window.location.href);
        let changed = false;
        if (url.searchParams.get('targetIntent') === targetId) {
            url.searchParams.delete('targetIntent');
            changed = true;
        }
        if (url.hash === '#go-' + targetId) {
            url.hash = '';
            changed = true;
        }
        if (changed) {
            window.history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
        }
    } catch (e) {}
}

function importSharedCustomCountdownFromUrl() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('custom_share') !== '1') return null;

        const customName = (urlParams.get('name') || '').trim();
        const customDateStr = urlParams.get('date');
        if (!customName || !customDateStr) return null;

        const parsedDate = new Date(customDateStr);
        if (isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
            return null;
        }

        const customCountdowns = loadCustomCountdowns({ pruneExpired: true });
        const normalizedIso = parsedDate.toISOString();
        const existing = customCountdowns.find(c => c.name === customName && c.date === normalizedIso);
        let customId = existing ? existing.id : ('custom_' + Date.now());

        if (!existing) {
            if (customCountdowns.length >= 5) {
                alert('ניתן להוסיף עד 5 ספירות אישיות מקסימום. יש למחוק אחת קיימת כדי להוסיף חדשה.');
                return null;
            }
            customCountdowns.push({
                id: customId,
                name: customName,
                date: normalizedIso,
                icon: urlParams.get('emoji') || urlParams.get('icon') || '📅',
                theme: urlParams.get('theme') || 'default',
                color: urlParams.get('color') || null
            });
            const saveRes = saveCustomCountdownsList(customCountdowns);
            if (!saveRes.ok) return null;
            alert(`הספירה לאחור: "${customName}" נוספה בהצלחה!`);
        }

        let config = { schoolType: 'elem', studyFriday: false };
        try {
            const configStr = localStorage.getItem('neto_userConfig');
            if (configStr) {
                const parsedCfg = JSON.parse(configStr);
                if (parsedCfg && typeof parsedCfg === 'object') {
                    config = Object.assign(config, parsedCfg);
                }
            }
        } catch (e) {}
        config.activeTargetId = customId;
        config.targetIntent = customId;
        try {
            localStorage.setItem('neto_userConfig', JSON.stringify(config));
        } catch (e) {}

        const cleanUrl = new URL(window.location.href);
        ['custom_share', 'name', 'date', 'emoji', 'icon', 'theme', 'color'].forEach(k => cleanUrl.searchParams.delete(k));
        cleanUrl.searchParams.set('started', 'true');
        cleanUrl.searchParams.set('targetIntent', customId);
        window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search);
        return customId;
    } catch (e) {
        console.error('Failed to import shared custom countdown', e);
        return null;
    }
}

function renderHolidays() {
    const container = document.getElementById('holidays-container');
    if (!container) return;
    container.innerHTML = '';
    activeEventsList.forEach(ev => {
        const card = document.createElement('div');
        card.className = `holiday-card ${ev.id === userConfig.activeTargetId ? 'active' : ''}`;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.dataset.targetId = ev.id;
        card.style.cursor = 'pointer';

        let subText = `ב-${ev.date.toLocaleDateString('he-IL')}`;
        if (ev.description) subText = ev.description;
        if (isPersonalCountdownPremium(ev)) subText = formatPersonalDate(ev.date);

        const contentWrapper = document.createElement('div');
        const titleEl = document.createElement('b');
        titleEl.appendChild(document.createTextNode(`${ev.name} `));
        if (ev.icon) {
            const iconSpan = document.createElement('span');
            iconSpan.setAttribute('aria-hidden', 'true');
            iconSpan.textContent = ev.icon;
            titleEl.appendChild(iconSpan);
        }
        const br = document.createElement('br');
        const smallEl = document.createElement('small');
        smallEl.textContent = subText;
        contentWrapper.appendChild(titleEl);
        contentWrapper.appendChild(br);
        contentWrapper.appendChild(smallEl);
        card.appendChild(contentWrapper);

        card.setAttribute('aria-label', `${isPersonalCountdownPremium(ev) ? 'ספירה אישית' : 'ספירה לחג'} ${ev.name}`);
        
        let editBtn = null;
        // Add edit button if it's a custom countdown
        if (ev.isCustom) {
            editBtn = document.createElement('span');
            editBtn.textContent = '✏️';
            editBtn.setAttribute('role', 'button');
            editBtn.setAttribute('aria-label', `עריכת ספירה אישית ${ev.name}`);
            editBtn.style.cssText = 'position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 16px; cursor: pointer; padding: 5px;';
            editBtn.onclick = (e) => {
                e.stopPropagation();
                e.preventDefault();
                if (typeof trackEvent === 'function') {
                    trackEvent('click_edit_custom_countdown');
                }
                openCustomCountdownModal(ev.id);
            };
            card.style.position = 'relative';
            card.appendChild(editBtn);
        }
        
        const handleCardSelect = (e) => {
            if (e) {
                if (editBtn && (e.target === editBtn || editBtn.contains(e.target))) return;
                e.preventDefault();
            }
            selectTarget(ev.id, true);
        };

        card.addEventListener('click', handleCardSelect);
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCardSelect(e);
            }
        });
        
        container.appendChild(card);
    });
}

function openCustomCountdownModal(id = null) {
    customSaveInProgress = false;
    if (!id) {
        trackEvent('open_custom_countdown_modal');
    }

    const currentCountdowns = loadCustomCountdowns({ pruneExpired: true });
    
    if (!id && currentCountdowns.length >= 5) {
        alert("ניתן להוסיף עד 5 ספירות אישיות מקסימום. יש למחוק אחת קיימת כדי להוסיף חדשה.");
        return;
    }

    const modal = document.getElementById('custom-countdown-modal');
    if (!modal) return;

    const modalTitle = modal.querySelector('.premium-modal-title');
    if (modalTitle) {
        modalTitle.textContent = id ? 'עריכת ספירה אישית' : 'הוספת ספירה אישית';
    }

    const idInput = document.getElementById('custom-id');
    const deleteBtn = document.getElementById('custom-delete-btn');
    if (idInput) idInput.value = id || '';
    if (deleteBtn) deleteBtn.style.display = id ? 'block' : 'none';

    let name = '', dateVal = '', timeVal = '08:00', emojiVal = '📅', themeVal = 'default', colorVal = '#1e293b', typeVal = 'theme';

    if (id) {
        const existing = currentCountdowns.find(c => c.id === id);
        if (existing) {
            name = existing.name || '';
            const d = new Date(existing.date);
            if (!isNaN(d.getTime())) {
                dateVal = formatLocalDateInput(d);
                timeVal = formatLocalTimeInput(d);
            }
            emojiVal = existing.icon || existing.emoji || '📅';
            if (existing.color) {
                typeVal = 'color';
                colorVal = existing.color;
                themeVal = 'default';
            } else {
                typeVal = 'theme';
                themeVal = existing.theme || 'default';
                colorVal = '#1e293b';
            }
        }
    }

    const nameInput = document.getElementById('custom-name');
    if (nameInput) nameInput.value = name;
    
    const dateInput = document.getElementById('custom-date');
    if (dateInput) {
        dateInput.min = formatLocalDateInput(new Date());
        dateInput.value = dateVal;
    }
    
    const timeInput = document.getElementById('custom-time');
    if (timeInput) timeInput.value = timeVal;
    
    if (typeof initCustomDateTimePickers === 'function') {
        initCustomDateTimePickers();
    }
    
    const emojiInput = document.getElementById('custom-emoji');
    if (emojiInput) emojiInput.value = emojiVal;

    const emojiWrap = document.getElementById('custom-emoji-grid-wrap');
    if (emojiWrap) emojiWrap.style.display = 'none';
    
    if (window.renderEmojiGrid) {
        window.renderEmojiGrid('custom-emoji-grid', 'custom-emoji');
    }
    
    syncCustomDesignUI(typeVal, themeVal, colorVal);
    modal.style.display = 'flex';
}

function closeCustomModal() {
    customSaveInProgress = false;
    const idInput = document.getElementById('custom-id');
    if (idInput) idInput.value = '';

    const modal = document.getElementById('custom-countdown-modal');
    if (modal) modal.style.display = 'none';

    if (isDedicatedCustomPage()) {
        // Return to the specific holiday countdown screen the user came from
        try {
            const params = new URLSearchParams(window.location.search);
            const fromUrl = params.get('from');
            if (fromUrl) {
                const parsed = new URL(fromUrl, window.location.origin);
                if (parsed.origin === window.location.origin && !parsed.pathname.includes('/custom')) {
                    window.location.href = parsed.href;
                    return;
                }
            }
        } catch (e) {}

        if (document.referrer && document.referrer.includes(window.location.host) && !document.referrer.includes('/custom')) {
            window.location.href = document.referrer;
            return;
        }

        if (window.history.length > 1) {
            window.history.back();
            return;
        }

        try {
            const saved = localStorage.getItem('neto_userConfig');
            if (saved) {
                const cfg = JSON.parse(saved);
                if (cfg && cfg.targetIntent && cfg.targetIntent !== 'next') {
                    window.location.href = '../index.html?started=true&targetIntent=' + encodeURIComponent(cfg.targetIntent);
                    return;
                }
            }
        } catch (e) {}

        window.location.href = '../index.html';
        return;
    }

    // On in-page modals (both main page and holiday landing pages), closing simply keeps user on their current countdown screen
    try {
        if (window.location.search.includes('modal=add-personal')) {
            history.pushState('', document.title, window.location.pathname + window.location.search.replace(/[?&]modal=add-personal/, ''));
        }
    } catch(e) {}
}

function saveCustomCountdown() {
    const nameInput = document.getElementById('custom-name');
    const name = nameInput ? nameInput.value.trim() : '';
    
    const dateInput = document.getElementById('custom-date');
    const dateStr = dateInput ? dateInput.value.trim() : '';
    
    const timeInput = document.getElementById('custom-time');
    const timeStr = timeInput ? timeInput.value.trim() : '';
    
    const emojiInput = document.getElementById('custom-emoji');
    const emojiStr = (emojiInput && emojiInput.value) ? emojiInput.value : '📅';
    
    const themeInput = document.getElementById('custom-theme');
    const themeStr = (themeInput && themeInput.value) ? themeInput.value : 'default';
    
    const colorInput = document.getElementById('custom-color');
    const colorStr = (colorInput && colorInput.value) ? colorInput.value : '#1e293b';
    
    const designTypeInput = document.getElementById('custom-design-type');
    const designTypeStr = (designTypeInput && designTypeInput.value === 'color') ? 'color' : 'theme';
    
    if (!name) {
        alert('יש להזין שם לספירה האישית.');
        if (nameInput) nameInput.focus();
        return false;
    }
    
    if (!dateStr) {
        alert('יש לבחור תאריך יעד לספירה.');
        if (dateInput) dateInput.focus();
        return false;
    }
    
    let targetDate;
    if (dateStr.includes('-')) {
        const parts = dateStr.split('-').map(Number);
        const [hours, minutes] = (timeStr && timeStr.includes(':')) ? timeStr.split(':').map(Number) : [8, 0];
        if (parts.length !== 3 || parts.some(isNaN) || isNaN(hours) || isNaN(minutes)) {
            alert('תאריך או שעת היעד שהוזנו אינם תקינים.');
            return false;
        }
        targetDate = new Date(parts[0], parts[1] - 1, parts[2], hours, minutes, 0, 0);
    } else {
        targetDate = new Date(dateStr);
    }
    
    if (isNaN(targetDate.getTime())) {
        alert('תאריך היעד שהוזן אינו תקין.');
        return false;
    }
    
    if (targetDate.getTime() <= Date.now()) {
        alert('יש לבחור תאריך או שעה בעתיד.');
        return false;
    }
    
    const customCountdowns = loadCustomCountdowns({ pruneExpired: true });
    
    const idInput = document.getElementById('custom-id');
    const existingId = idInput ? idInput.value.trim() : '';

    if (!existingId && customCountdowns.length >= 5) {
        alert('ניתן להוסיף עד 5 ספירות אישיות מקסימום.');
        return false;
    }

    const newCustom = {
        id: existingId || ('custom_' + Date.now()),
        name: name,
        date: targetDate.toISOString(),
        icon: emojiStr,
        theme: designTypeStr === 'theme' ? themeStr : 'default',
        color: designTypeStr === 'color' ? colorStr : null
    };
    
    if (existingId) {
        const idx = customCountdowns.findIndex(c => c.id === existingId);
        if (idx !== -1) customCountdowns[idx] = newCustom;
        else customCountdowns.push(newCustom);
    } else {
        customCountdowns.push(newCustom);
    }

    const saveResult = saveCustomCountdownsList(customCountdowns);
    if (!saveResult.ok) {
        alert('לא הצלחנו לשמור את הספירה. בדקו שיש מקום פנוי בדפדפן ונסו שוב.');
        return false;
    }

    if (existingId) {
        trackEvent('update_custom_countdown', { theme: newCustom.theme, color: newCustom.color });
        trackEvent('update_custom_countdown_success', { theme: newCustom.theme, color: newCustom.color });
    } else {
        trackEvent('add_custom_countdown', { theme: newCustom.theme, color: newCustom.color });
        trackEvent('add_custom_countdown_success', { theme: newCustom.theme, color: newCustom.color, total_count: customCountdowns.length });
        trackEvent('complete_add_personal_target', { theme: newCustom.theme, color: newCustom.color });
    }

    const isDedicatedPage = isDedicatedCustomPage();
    if (isDedicatedPage) {
        try {
            const savedCfg = localStorage.getItem('neto_userConfig');
            if (savedCfg) {
                const cfg = JSON.parse(savedCfg);
                if (cfg && typeof cfg === 'object') {
                    cfg.activeTargetId = newCustom.id;
                    cfg.targetIntent = newCustom.id;
                    localStorage.setItem('neto_userConfig', JSON.stringify(cfg));
                }
            }
        } catch (e) {}
    } else {
        const modal = document.getElementById('custom-countdown-modal');
        if (modal) modal.style.display = 'none';
        if (idInput) idInput.value = '';

        userConfig.targetIntent = newCustom.id;
        userConfig.activeTargetId = newCustom.id;
        saveUserConfig();
        showMainScreen();

        setTimeout(() => {
            const activeCard = document.querySelector('.holiday-card.active');
            if (activeCard) activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            scrollToAppTop();
        }, 100);
    }

    return newCustom;
}

let customSaveInProgress = false;
function handleSaveCustomCountdown(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    if (customSaveInProgress) return false;
    customSaveInProgress = true;

    try {
        const savedCustom = saveCustomCountdown();
        if (!savedCustom) {
            customSaveInProgress = false;
            return false;
        }

        if (isDedicatedCustomPage()) {
            const destination = new URL('../index.html', window.location.href);
            const params = new URLSearchParams(window.location.search);
            params.delete('from');
            params.delete('modal');
            params.set('started', 'true');
            params.set('targetIntent', savedCustom.id);
            if (!params.get('schoolType')) {
                try {
                    const savedCfg = JSON.parse(localStorage.getItem('neto_userConfig') || 'null');
                    if (savedCfg && savedCfg.schoolType) {
                        params.set('schoolType', savedCfg.schoolType);
                        params.set('studyFriday', savedCfg.studyFriday ? '1' : '0');
                    }
                } catch (e) {}
            }
            destination.search = params.toString();
            window.location.assign(destination.href);
        } else {
            customSaveInProgress = false;
        }
    } catch (error) {
        console.error('Error while saving custom countdown:', error);
        customSaveInProgress = false;
        alert('אירעה שגיאה בשמירת הספירה האישית. נסו שוב.');
    }
    return false;
}

function deleteCustomCountdown(id) {
    if (!id) return false;
    if (typeof trackEvent === 'function') {
        trackEvent('delete_custom_countdown');
    }

    const customCountdowns = loadCustomCountdowns({ pruneExpired: false });
    const filtered = customCountdowns.filter(c => c.id !== id);
    const saveRes = saveCustomCountdownsList(filtered);
    if (!saveRes.ok) {
        alert('לא הצלחנו למחוק את הספירה. נסו שוב.');
        return false;
    }

    cleanCustomTargetFromUrl(id);

    const isDeletingActive = userConfig.activeTargetId === id;
    if (isDeletingActive) {
        userConfig.activeTargetId = '';
        userConfig.targetIntent = 'next';
        if (absAnimationId) { cancelAnimationFrame(absAnimationId); absAnimationId = null; }
        isAnimatingAbs = false;
    }
    saveUserConfig();

    if (isDedicatedCustomPage()) {
        closeCustomModal();
        return true;
    }

    showMainScreen({ preserveCurrentTarget: !isDeletingActive });
    return true;
}

function deleteCustomCountdownFromModal(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const idInput = document.getElementById('custom-id');
    const idToDelete = idInput ? idInput.value.trim() : '';
    if (!idToDelete) return false;

    if (!confirm('למחוק את הספירה האישית הזו?')) {
        return false;
    }

    const modal = document.getElementById('custom-countdown-modal');
    const deleted = deleteCustomCountdown(idToDelete);
    if (deleted) {
        customSaveInProgress = false;
        if (idInput) idInput.value = '';
        if (modal) modal.style.display = 'none';
    }
    return false;
}

function setTargetTitle(text) {
    const el = document.getElementById('main-target-title');
    if (!el) return;
    if (el.textContent !== text) {
        el.style.opacity = '0.5';
        el.textContent = text;
        requestAnimationFrame(() => {
            el.style.opacity = '1';
        });
    }
}

function scrollToAppTop() {
    const currentY = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
    if (currentY <= 5) return;
    try {
        window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    } catch (e) {
        window.scrollTo(0, 0);
    }
}

function selectTarget(id, shouldScroll = true) {
    if (window.cleanupDinoGame) {
        try { window.cleanupDinoGame(); } catch (e) { }
    }
    if (userConfig.activeTargetId !== id && userConfig.activeTargetId !== '') {
        try { trackEvent('select_target_holiday', { 'holiday_id': id }); } catch (e) { }
    }
    if (shouldScroll) {
        scrollToAppTop();
    }
    userConfig.activeTargetId = id; confettiFired = false;

    try {
        if (userConfig.schoolType) {
            localStorage.setItem('neto_userConfig', JSON.stringify({
                schoolType: userConfig.schoolType,
                studyFriday: userConfig.studyFriday,
                activeTargetId: userConfig.activeTargetId
            }));
        }
    } catch (e) { }

    const target = activeEventsList.find(e => e.id === id); if (!target) return;
    const timerBg = document.getElementById('main-timer-bg');
    
    // Manage themes
    timerBg.classList.remove('theme-vacation', 'theme-celebration', 'theme-exam', 'theme-military', 'theme-license', 'theme-color');
    timerBg.style.removeProperty('--base-color');
    
    let appliedTheme = target.theme && target.theme !== 'default' ? target.theme : null;
    
    if (!appliedTheme && target.isCustom && window.currentUserProfile && window.currentUserProfile.isPremium && window.currentUserProfile.theme && window.currentUserProfile.theme !== 'default') {
        let globalTheme = window.currentUserProfile.theme;
        if (globalTheme === 'gold') globalTheme = 'celebration'; 
        if (['vacation', 'celebration', 'exam', 'military', 'license'].includes(globalTheme)) {
            appliedTheme = globalTheme;
        }
    }

    if (appliedTheme) {
        timerBg.classList.add('theme-' + appliedTheme);
        timerBg.style.background = '';
    } else {
        if (target.isCustom && target.bg === 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)') {
             // Keep the light custom background for standard custom events unless we want dark mode
        }
        if (target.color) {
            timerBg.classList.add('theme-color');
            timerBg.style.setProperty('--base-color', target.color);
            timerBg.style.background = 'none';
        } else {
            timerBg.style.background = target.bg;
        }
    }

    const netDaysPrefix = document.getElementById('net-days-prefix');
    const netDaysSuffix = document.getElementById('net-days-suffix');
    const excludingLabel = document.getElementById('excluding-label');
    const vacationBox = document.getElementById('vacation-length-box');
    const absoluteTimer = document.getElementById('absolute-timer-container');
    const vacationMessage = document.getElementById('vacation-message');
    const totalDaysLabel = document.getElementById('total-days-label');

    if (target.isHappeningNow) {
        timerBg.style.background = '#fefce8';
        timerBg.classList.add('vacation-mode');
        timerBg.classList.remove('premium-countdown');
        setTargetTitle(`${target.name} כבר כאן! ${target.icon}`);
        if (netDaysPrefix) {
            netDaysPrefix.style.display = 'block';
            netDaysPrefix.textContent = 'נשארו:';
        }
        if (netDaysSuffix) netDaysSuffix.textContent = 'ימים עד חזרה ללימודים';
        if (excludingLabel) excludingLabel.style.display = 'none';
        if (vacationBox) vacationBox.style.display = 'none';
        if (absoluteTimer) absoluteTimer.style.display = 'none';
        if (totalDaysLabel) totalDaysLabel.style.display = 'none';
        if (vacationMessage) vacationMessage.style.display = 'block';
    } else {
        if (!target.theme || target.theme === 'default') {
            if (target.color) {
                timerBg.style.setProperty('--base-color', target.color);
                timerBg.style.background = 'none';
            } else {
                timerBg.style.background = target.bg;
            }
        }
        timerBg.classList.remove('vacation-mode');

        if (target.isCustom && (!target.theme || target.theme === 'default')) {
            timerBg.classList.remove('premium-countdown');
        } else {
            timerBg.classList.add('premium-countdown');
        }

        setTargetTitle(`עד ${target.name} ${target.icon}`);
        if (netDaysPrefix) {
            netDaysPrefix.style.display = 'block';
            netDaysPrefix.textContent = 'נשארו רק:';
        }
        if (netDaysSuffix) netDaysSuffix.textContent = 'ימי לימוד נטו!';
        if (excludingLabel) {
            excludingLabel.style.display = 'block';
            if (target.noFriday) {
                excludingLabel.textContent = userConfig.studyFriday ? "(בלי חגים ושבת, וימי שישי של קייטנת הקיץ)" : "(בלי חגים, שישי ושבת)";
            } else {
                excludingLabel.textContent = userConfig.studyFriday ? "(בלי חגים ושבת)" : "(בלי חגים, שישי ושבת)";
            }
        }
        if (vacationBox) {
            let lengthText = '';
            if (target.isCustom) {
                lengthText = '';
            } else if (target.isSummer) {
                const endOfSchool = new Date(target.date); endOfSchool.setHours(0, 0, 0, 0); const startOfSchool = new Date(target.date.getFullYear(), 8, 1);
                lengthText = `<b>${Math.round((startOfSchool - endOfSchool) / 86400000)} ימים</b>`;
            } else if (target.id === 'kippurSukkot2026') {
                lengthText = userConfig.schoolType === 'high' ? '<b>15 ימים</b> - מראשון עד ראשון' : '<b>14 ימים</b> - מראשון עד שבת';
            } else if (target.id === 'hanukkah2026') {
                lengthText = '<b>7 ימים</b> - מראשון עד שבת';
            } else if (target.id === 'roshHashana2026') {
                lengthText = '<b>שלושה ימים</b> - משישי עד ראשון';
            } else if (target.id === 'elections2026') {
                lengthText = '<b>יום אחד (שבתון)</b> - בשלישי';
            } else if (target.id === 'purim2027') {
                lengthText = '<b>יומיים</b> - משלישי עד רביעי';
            } else if (target.id === 'pesach2027') {
                lengthText = '<b>16 ימים</b> - משלישי עד רביעי';
            } else if (target.id === 'atzmaut2027' || target.id === 'atzmaut') {
                lengthText = '<b>יום אחד</b> - ברביעי';
            } else if (target.id === 'shavuot2027' || target.id === 'shavuot') {
                lengthText = '<b>שלושה ימים</b> - מחמישי עד שבת';
            } else if (target.lengthText) {
                lengthText = target.lengthText;
            }
            if (lengthText) {
                document.getElementById('vacation-days-count').innerHTML = `החופש יימשך ${lengthText}`;
                vacationBox.style.display = 'inline-block';
            } else {
                vacationBox.style.display = 'none';
            }
        }
        if (absoluteTimer) {
            absoluteTimer.style.display = 'flex';
        }
        if (totalDaysLabel) totalDaysLabel.style.display = 'block';
        if (vacationMessage) vacationMessage.style.display = 'none';
    }

    const personalPremium = Boolean(isPersonalCountdownPremium(target));
    if (personalPremium) {
        timerBg.setAttribute('data-personal-countdown', 'true');
    } else {
        timerBg.removeAttribute('data-personal-countdown');
    }
    
    let personalDate = document.getElementById('personal-event-date');
    if (personalPremium) {
        if (!personalDate) {
            personalDate = document.createElement('time');
            personalDate.id = 'personal-event-date';
            document.getElementById('main-target-title').after(personalDate);
        }
        personalDate.dateTime = target.date.toISOString();
        personalDate.textContent = formatPersonalDate(target.date);
        
        let personalLabel = document.getElementById('personal-countdown-label');
        if (!personalLabel) {
            personalLabel = document.createElement('div');
            personalLabel.id = 'personal-countdown-label';
            if (absoluteTimer) absoluteTimer.before(personalLabel);
        }
        personalLabel.textContent = 'הזמן שנותר לאירוע';
        
        setTargetTitle(`${target.name} ${target.icon}`);
        if (netDaysPrefix) netDaysPrefix.textContent = 'עוד';
        if (netDaysSuffix) netDaysSuffix.textContent = 'ימים לאירוע';
        if (excludingLabel) excludingLabel.style.display = 'none';
        if (vacationBox) vacationBox.style.display = 'none';
        if (totalDaysLabel) totalDaysLabel.style.display = 'none';
    } else {
        if (personalDate) personalDate.remove();
        let personalLabel = document.getElementById('personal-countdown-label');
        if (personalLabel) personalLabel.remove();
    }
    if (absoluteTimer) absoluteTimer.setAttribute('aria-hidden', 'true');

    try { loadDailyState(); } catch (e) { console.warn('loadDailyState error', e); }
    try { renderTipBox(id); } catch (e) { console.warn('renderTipBox error', e); }
    try { updateActiveHolidayCard(id); } catch (e) { console.warn('updateActiveHolidayCard error', e); }
    let targetDaysForAnim = 0;
    if (personalPremium) {
        targetDaysForAnim = Math.max(0, Math.floor((target.date.getTime() - Date.now()) / 86400000));
    } else if (target.isHappeningNow) {
        const diff = target.endDate.getTime() - Date.now();
        targetDaysForAnim = Math.ceil(diff / 86400000);
    } else {
        targetDaysForAnim = calculateNetDays(target.date, target.noFriday, target.id);
    }
    animateNetDays(targetDaysForAnim, id);
    
    let diff = target.date.getTime() - Date.now();
    if (target.isHappeningNow) { diff = target.endDate.getTime() - Date.now(); }
    
    if (target.isCustom) {
        animateAbsoluteTimer(diff);
    } else {
        if (absAnimationId) { cancelAnimationFrame(absAnimationId); absAnimationId = null; }
        isAnimatingAbs = false;
    }
    
    updateDashboard();
}

function isPersonalCountdownPremium(target) {
    return target.isCustom;
}

function formatPersonalDate(date) {
    return new Intl.DateTimeFormat('he-IL', {day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit'}).format(date);
}

function setDomText(id, val) {
    const el = document.getElementById(id);
    if (el && el.textContent !== String(val)) el.textContent = String(val);
}

function updateDashboard() {
    const event = activeEventsList.find(e => e.id === userConfig.activeTargetId); if (!event) return;
    const nowTime = new Date(); const todayStr = `${nowTime.getFullYear()}-${nowTime.getMonth() + 1}-${nowTime.getDate()}`;
    if (dailyTipsState.date && dailyTipsState.date !== todayStr) { loadDailyState(); renderTipBox(userConfig.activeTargetId); }

    let diff = event.date.getTime() - Date.now();
    if (event.isHappeningNow) {
        diff = event.endDate.getTime() - Date.now();
    }

    if (diff <= 0) {
        setDomText('main-net-days', "הגיע!");
        if (isPersonalCountdownPremium(event)) {
            setDomText('personal-countdown-label', 'האירוע הגיע!');
            setDomText('net-days-prefix', '');
            setDomText('net-days-suffix', 'הגיע הזמן!');
            ['abs-days', 'abs-hours', 'abs-mins', 'abs-secs'].forEach(id => setDomText(id, '00'));
        }
        if (!event.isHappeningNow && !confettiFired) { confettiFired = true; if (typeof confetti === 'function') confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } }); }
    } else {
        if (!isAnimatingAbs) {
            setDomText('abs-days', Math.floor(diff / 86400000));
            setDomText('abs-hours', String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0'));
            setDomText('abs-mins', String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0'));
            
            const secsVal = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
            const secsEl = document.getElementById('abs-secs');
            if (secsEl && secsEl.textContent !== secsVal) {
                secsEl.textContent = secsVal;
                secsEl.classList.remove('tick-pop');
                void secsEl.offsetWidth; // force reflow
                secsEl.classList.add('tick-pop');
            }
        }
        if (event.isCustom) {
            setDomText('net-days-prefix', 'זמן שנותר:');
            setDomText('net-days-suffix', 'ימים!');
            const el = document.getElementById('excluding-label');
            if (el) el.style.display = 'none';
        } else if (event.isHappeningNow) {
            setDomText('net-days-prefix', "נשארו רק:");
            setDomText('net-days-suffix', "ימי חופש נטו!");
            const el = document.getElementById('excluding-label');
            if (el) el.style.display = 'block';
        } else {
            setDomText('net-days-prefix', "נשארו רק:");
            setDomText('net-days-suffix', "ימי לימוד נטו!");
            const el = document.getElementById('excluding-label');
            if (el) el.style.display = 'block';
        }

        if (!isAnimatingNetDays) {
            if (event.isCustom) {
                setDomText('main-net-days', Math.floor(diff / 86400000));
            } else if (event.isHappeningNow) {
                setDomText('main-net-days', Math.ceil(diff / 86400000));
            } else {
                setDomText('main-net-days', calculateNetDays(event.date, event.noFriday, event.id));
            }
        }
    }
}

function shareWhatsApp(event) {
    event.preventDefault(); trackEvent('share_whatsapp_click');
    const activeHolidayId = window.NETO_ACTIVE_HOLIDAY || userConfig.activeTargetId || getActiveHolidayFromUrlOrWindow();
    let shareUrl = 'https://www.neto-hofesh.co.il/';

    if (activeHolidayId) {
        const targetObj = activeEventsList.find(t => t.id === activeHolidayId) || allTargets.find(t => t.id === activeHolidayId) || targets2027.find(t => t.id === activeHolidayId);
        if (targetObj) {
            if (targetObj.isCustom) {
                try {
                    const savedCustoms = localStorage.getItem('neto_customCountdowns');
                    if (savedCustoms) {
                        const customs = JSON.parse(savedCustoms);
                        const originalCustom = customs.find(c => c.id === activeHolidayId);
                        if (originalCustom) {
                            const params = new URLSearchParams();
                            params.set('custom_share', '1');
                            if (originalCustom.name) params.set('name', originalCustom.name);
                            if (originalCustom.date) params.set('date', originalCustom.date);
                            const customIcon = originalCustom.icon || originalCustom.emoji;
                            if (customIcon) params.set('emoji', customIcon);
                            if (originalCustom.theme) params.set('theme', originalCustom.theme);
                            if (originalCustom.color) params.set('color', originalCustom.color);
                            shareUrl = `https://www.neto-hofesh.co.il/?${params.toString()}`;
                        }
                    }
                } catch(e) {
                    console.error('Failed to parse custom countdown for sharing', e);
                }
            } else {
                const slugMap = {
                    'hanukkah2026': 'hanukkah',
                    'purim2027': 'purim',
                    'pesach2027': 'pesach',
                    'atzmaut2027': 'atzmaut',
                    'atzmaut': 'atzmaut',
                    'lagbaomer': 'lag-baomer',
                    'shavuot2027': 'shavuot',
                    'shavuot': 'shavuot',
                    'summerHigh2027': 'summer-high',
                    'summerHigh': 'summer-high',
                    'summerElem2027': 'summer',
                    'summerElem': 'summer'
                };
                const slug = slugMap[targetObj.id] || window.NETO_ACTIVE_HOLIDAY_SLUG || '';
                if (slug) {
                    shareUrl = `https://www.neto-hofesh.co.il/${slug}/`;
                }
            }
        }
    }

    let text = `אמאל'ה, קלטתם כמה ימי לימוד נשארו עד החופש? 😱🏃‍♂️ כנסו דחוף לראות את הספירה לאחור >> ${shareUrl}`;
    if (activeHolidayId && activeHolidayId.startsWith('custom_')) {
        const customName = activeEventsList.find(t => t.id === activeHolidayId)?.name || 'האירוע שלי';
        text = `פתחתי ספירה לאחור ל-${customName}! 🎉 כנסו לראות כמה זמן נשאר >> ${shareUrl}`;
    }
    
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
}


// --- מנגנון חלוניות משפטיות והצהרת נגישות תקנית ---
function openLegalModal(type) {
    const waModal = document.getElementById('whatsapp-modal');
    if (waModal && waModal.style.display !== 'none') {
        waModal.dataset.wasOpen = 'true';
        waModal.style.display = 'none';
    }

    const content = document.getElementById('legal-content');
    let html = '';

    if (type === 'terms') {
        html = `<h2 style="font-size: calc(20px * var(--text-scale, 1)); margin-bottom: 15px; color: #1e293b;">תקנון תנאי שימוש ומדיניות פרטיות</h2>
            <div style="font-size: calc(14px * var(--text-scale, 1)); color: #475569; line-height: 1.6;">
                <p>ברוכים הבאים לאתר "נטו חופש". השימוש באתר ובשירותים המוצעים בו, לרבות משחקים וטבלאות שיאים, כפוף לתנאים המפורטים להלן. בעצם ההרשמה או השימוש באתר, הנך מסכים לתנאים אלו.</p>
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">1. שימוש באתר וקטינים</h3>
                <p>השימוש באתר פתוח לכל גיל. עם זאת, אם הנך מתחת לגיל 18, בעצם שימושך באתר והרשמתך אליו, הנך מצהיר ומאשר כי קיבלת את הסכמת הוריך או האפוטרופוס החוקי שלך למסירת פרטיך לטובת יצירת החשבון והשימוש בו, לרבות שמירת נתונים וקבלת דיוור במקרה של אישור. <b>בנוסף, הצטרפות לקבוצות הוואטסאפ של האתר מותרת אך ורק באישור, פיקוח ושימוש במכשיר של הורה או אפוטרופוס חוקי.</b></p>
                
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">2. איסוף נתונים (מדיניות פרטיות)</h3>
                <p>בעת ההתחברות לאתר באמצעות חשבון Google, אנו מקבלים ושומרים את פרטיך הבסיסיים המאושרים על ידך (כגון שם, כתובת אימייל, ותמונת פרופיל). אנו עשויים לשמור את כינויך שבחרת עבור טבלת השיאים ואת ההעדפות שהזנת באתר.</p>
                <p>האתר לא יעביר את פרטיך האישיים לצדדים שלישיים ללא אישורך, למעט מקרים בהם הדבר נדרש על פי חוק.</p>
                
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">3. רשימת תפוצה ודיוור (חוק הספאם)</h3>
                <p>במידה וסימנת את התיבה המאשרת קבלת עדכונים במהלך ההרשמה, אנו נהיה רשאים לשלוח לכתובת המייל שלך עדכונים הקשורים לפעילות האתר ומידע על חופשים והפתעות. הנך רשאי בכל עת להסיר את עצמך מרשימת התפוצה.</p>

                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">4. טבלת השיאים ותוכן גולשים</h3>
                <p>הכינוי שתבחר בעת ההרשמה מוצג בטבלאות שיאים ציבוריות באתר. <strong>האחריות הבלעדית על תוכן הכינוי חלה על המשתמש שבחר בו.</strong> הנהלת האתר אינה נושאת באחריות לכינויים פוגעניים שהוזנו על ידי משתמשים, אך שומרת לעצמה את הזכות למחוק כל כינוי פוגעני ללא הודעה מוקדמת.</p>

                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">5. קניין רוחני והגבלת אחריות</h3>
                <p>כל זכויות היוצרים והקניין הרוחני באתר שייכים בלעדית ל"נטו חופש". האתר מוצע לשימוש כפי שהוא (As-Is). מפעיל האתר לא ישא באחריות לכל נזק שייגרם למשתמש עקב תקלות טכניות, איבוד נתונים או מחיקת שיאים. האתר מציג המלצות, קישורים ממומנים ותוכן צד ג' (כגון הרשמה לפאנל סקרים / מפרסמים). האתר אינו אחראי לתוכן זה.</p>
                
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">6. סמכות שיפוט</h3>
                <p>על תקנון זה ועל השימוש באתר יחולו דיני מדינת ישראל בלבד. סמכות השיפוט הבלעדית הנתונה לבתי המשפט המוסמכים במחוז תל אביב.</p>
            </div>`;
    } else if (type === 'privacy') {
        html = `<h2 style="font-size: calc(20px * var(--text-scale, 1)); margin-bottom: 15px; color: #1e293b;">מדיניות פרטיות</h2>
            <div style="font-size: calc(14px * var(--text-scale, 1)); color: #475569; line-height: 1.6;">
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">1. איסוף נתונים אנונימיים</h3>
                <p>האתר משתמש ב-Google Analytics וב-Firebase לשם איסוף נתונים סטטיסטיים אנונימיים (כגון סוג דפדפן, דפים נצפים). איננו אוספים מידע אישי מזהה ללא הסכמתך.</p>
                
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">2. התחברות לחשבון (Google Login)</h3>
                <p>בעת ההתחברות לאתר, אנו מקבלים ושומרים את פרטיך הבסיסיים המאושרים על ידך (כגון שם, כתובת אימייל, ותמונת פרופיל). הנתונים משמשים לשמירת ניקוד בטבלאות השיאים, התאמת החוויה למשתמש, והצגת תוכן המותאם לשכבת הגיל.</p>
                
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">3. שימוש ב'עוגיות' (Cookies) ושירותי צד שלישי</h3>
                <p>האתר עושה שימוש בקבצי 'עוגיות' (Cookies) ובכלים של צדדים שלישיים לצורך תפעולו השוטף, אימות פרטים, אבטחת מידע, ניתוח נתוני גלישה והתאמת פרסומות. שירותים אלו פועלים על פי מדיניות הפרטיות שלהם.</p>
                
                <h3 style="color: #1e40af; margin-top: 15px; margin-bottom: 5px; font-size: 1.1rem;">4. זכות עיון, תיקון ומחיקת מידע</h3>
                <p>בהתאם לחוק הגנת הפרטיות, התשמ"א-1981, כל משתמש זכאי לדרוש לעיין במידע שנאסף עליו, ולבקש לתקן אותו או למחוק אותו לחלוטין ממאגרי האתר. בקשות כאלו יש להפנות אלינו לכתובת levanov.yonatan@gmail.com.</p>
            </div>`;
    } else if (type === 'accessibility') {
        html = `<h2 style="font-size: calc(20px * var(--text-scale, 1)); margin-bottom: 15px; color: #1e293b;">הצהרת נגישות משפטית</h2>
            <div style="font-size: calc(14px * var(--text-scale, 1)); color: #475569; line-height: 1.6;">
                <p>מפעיל האתר רואה חשיבות עליונה בהנגשת האתר לאנשים עם מוגבלויות, בהתאם להוראות חוק שוויון זכויות לאנשים עם מוגבלות ותקן ישראלי 5568 (ברמת AA).</p>
                <p><b>התאמות שבוצעו באתר:</b><br>
                ✔ כפתור נגישות ייעודי להגדלת פונט, ניגודיות גבוהה והדגשת קישורים.<br>
                ✔ תמיכה מלאה בניווט מקלדת (מקש Tab ומקש Escape לסגירת חלונות).<br>
                ✔ התאמה לקוראי מסך (הסתרת אלמנטים גרפיים עם aria-hidden והוספת aria-labels).<br>
                ✔ עיצוב רספונסיבי המותאם לכל סוגי המסכים.</p>
                <p><b>הגבלת אחריות לתוכן צד שלישי:</b><br>
                יודגש כי האתר כולל הפניות, המלצות ופרסומות של צדדים שלישיים (כגון אתרי סקרים ומועדוני צרכנות). תכנים אלו מופעלים על ידי גורמים חיצוניים, <b>ונגישותם הינה באחריות המפרסמים בלבד</b>. מפעיל האתר אינו אחראי לנגישות של אתרים חיצוניים אלו.</p>
                <p><b>הסדרי נגישות פיזיים:</b><br>
                האתר משמש כפלטפורמה דיגיטלית בלבד ואין למפעיל האתר משרדים או סניפים המקבלים קהל פרונטלית. לפיכך, לא קיימים הסדרי נגישות פיזיים.</p>
                <p><b>דיווח על תקלות ופרטי רכז נגישות:</b><br>
                אנו ממשיכים במאמצים לשפר את נגישות האתר כחלק ממחויבותנו לאפשר שימוש בו עבור כלל האוכלוסייה, כולל אנשים עם מוגבלויות. אם נתקלתם בבעיית נגישות כלשהי באתר עצמו, נשמח אם תפנו אלינו כדי שנוכל לתקן זאת בהקדם. <br>
                <b>פרטי רכז הנגישות:</b> יונתן לבנוב | דוא"ל: <a href="mailto:levanov.yonatan@gmail.com" style="color:#0ea5e9;">levanov.yonatan@gmail.com</a>.</p>
                <p><small>תאריך עדכון הצהרת נגישות: אוגוסט 2026</small></p>
            </div>`;
    }

    content.innerHTML = html;
    document.getElementById('legal-modal').style.display = 'flex';
    document.getElementById('legal-modal').focus();
    trackEvent('view_legal_' + type);
}

function closeLegalModal() {
    document.getElementById('legal-modal').style.display = 'none';
    const waModal = document.getElementById('whatsapp-modal');
    if (waModal && waModal.dataset.wasOpen === 'true') {
        waModal.style.display = 'flex';
        waModal.dataset.wasOpen = 'false';
    }
}

// חסימת מקשים (למניעת העתקה)
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', function (e) {
    if (e.key === 'F12' || e.keyCode === 123) return e.preventDefault(), false;
    if (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j')) return e.preventDefault(), false;
    if (e.ctrlKey && (e.key === 'U' || e.key === 'u')) return e.preventDefault(), false;
    if (e.ctrlKey && (e.key === 'S' || e.key === 's')) return e.preventDefault(), false;
});

function initSplashScreen() {
    try {
        const splash = document.getElementById('neto-splash');
        if (!splash) return;

        // משאירים את מסך הפתיחה ל-1100ms כדי שייתן תחושה יפה ומעבר חלק ואלגנטי לממשק
        setTimeout(() => {
            splash.classList.add('splash-hiding');
            document.body.classList.remove('splash-active');
            setTimeout(() => {
                splash.style.display = 'none';
            }, 450);
        }, 1100);
    } catch (e) { }
}

// אתחול מראש של נגן ה-Vimeo לביצועים מהירים
document.addEventListener('DOMContentLoaded', () => {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const isDemoPremium = urlParams.get('demo_premium') === '1' || sessionStorage.getItem('demo_premium') === '1';
        
        // Immediately apply saved theme if present
        const savedTheme = localStorage.getItem('neto_premiumTheme');
        if (savedTheme || isDemoPremium) {
            document.body.classList.add('premium-active');
            if (savedTheme && savedTheme !== 'default') {
                document.body.classList.add('theme-' + savedTheme);
            }
        }
        
        if (isDemoPremium) {
            sessionStorage.setItem('demo_premium', '1');
        }

        try {
            document.querySelectorAll('a[href*="terms"], a[href*="privacy"], a[href*="about"], a[href*="contact"]').forEach(a => {
                a.setAttribute('data-google-vignette', 'false');
            });
        } catch (e) { }

        const stored = localStorage.getItem('neto_userConfig');
        if (stored) {
            const config = JSON.parse(stored);
            if (config.activeTargetId) {
                userConfig.activeTargetId = config.activeTargetId;
            }
            if (config.schoolType) {
                const radio = document.querySelector(`input[name="schoolType"][value="${config.schoolType}"]`);
                if (radio) {
                    radio.checked = true;
                    updateSchoolSelection(radio);
                }
                const fridayToggle = document.getElementById('friday-toggle');
                if (fridayToggle) {
                    fridayToggle.checked = !!config.studyFriday;
                    updateFridayToggle();
                }
            }
        }
        updateCountdownStartLinks();
    } catch (e) { }

    try {
        if (/Android/i.test(navigator.userAgent)) {
            document.body.classList.add('is-android');
        }
    } catch (e) { }
    importSharedCustomCountdownFromUrl();
    if (!isDedicatedCustomPage()) {
        applyHolidayLandingPageMode();
        if (!startCountdownFromUrl()) initSplashScreen();
    }
    try {
        if (shouldOpenInstallVideo) {
            openSafariInstallVideoModal();
        }
    } catch (e) { }

    const vidElement = document.getElementById('promo-video');
    if (vidElement && vidElement.tagName === 'IFRAME' && typeof Vimeo !== 'undefined' && !vimeoPlayerInstance) {
        vimeoPlayerInstance = new Vimeo.Player(vidElement);
        vimeoPlayerInstance.on('ended', () => { highlightCopyButton(); trackEvent('ended_promo_video_vimeo'); });
        vimeoPlayerInstance.on('play', () => {
            const hint = document.getElementById('video-click-hint');
            if (hint) hint.style.display = 'none';
            // Final attempt to ensure sound after play starts
            setTimeout(() => {
                if (vimeoPlayerInstance) {
                    vimeoPlayerInstance.setMuted(false).catch(() => { });
                    vimeoPlayerInstance.setVolume(1).catch(() => { });
                }
            }, 100);
        });
    }
});

// פונקציית אנימציית גולש עבור האתר הנסיוני בלבד
let surferClickCount = 0;
let surferClickTimer = null;

function triggerSurferAnimation() {
    surferClickCount++;
    clearTimeout(surferClickTimer);

    surferClickTimer = setTimeout(() => {
        if (surferClickCount === 1) {
            const timer = document.querySelector('.absolute-timer');
            if (timer && !timer.querySelector('.surfer-passenger')) {
                trackEvent('view_easter_egg_surfer');
                const surfer = document.createElement('div');
                surfer.className = 'surfer-passenger surf-right-to-left';
                surfer.innerHTML = '🏄‍♂️';
                timer.appendChild(surfer);

                surfer.addEventListener('animationend', () => {
                    surfer.remove();
                });
            }
        } else if (surferClickCount === 2) {
            // Airplane Easter Egg
            if (!document.querySelector('.airplane-container')) {
                trackEvent('view_easter_egg_airplane');
                const airplane = document.createElement('div');
                airplane.className = 'airplane-container';
                airplane.innerHTML = `
                    <div class="airplane-banner">עוד קצת וטסים לחופש! ☀️</div>
                    <div class="airplane-emoji">✈️</div>
                `;
                document.body.appendChild(airplane);

                airplane.addEventListener('animationend', () => {
                    airplane.remove();
                });
            }
        }
        surferClickCount = 0;
    }, 300);
}

// Demo Site specific logic removed as requested by user.

function updateSponsorTexts() {
    if (window.currentUserProfile && window.currentUserProfile.isPremium) {
        const t = document.getElementById('tip-sponsor-banner');
        if(t) t.style.display = 'none';
        const g = document.getElementById('game-sponsor-banner');
        if(g) g.style.display = 'none';
        return;
    }

    const sponsorOptions = [
        { text: "<b><span style=\"color: #166534;\">בוא לפרוץ את הגבולות שלך עם אימוני כוח מטורפים.</span></b>", emojis: "🏋️‍♂️ 💪" },
        { text: "<b><span style=\"color: #166534;\">בוא לרסק את השיעמום עם אימונים מטריפים, כוח וחברים חדשים</span></b>", emojis: "🏋️‍♂️" }
    ];

    let rotIdx = parseInt(localStorage.getItem('sponsorRotationIndex') || '0', 10);
    const chosen = sponsorOptions[rotIdx % sponsorOptions.length];

    localStorage.setItem('sponsorRotationIndex', (rotIdx + 1).toString());

    const htmlContent = `${chosen.text} <span aria-hidden="true">${chosen.emojis}</span>`;

    const tipTextElement = document.querySelector('#tip-sponsor-banner .sponsor-text');
    if (tipTextElement) {
        tipTextElement.style.display = 'block';
        tipTextElement.innerHTML = htmlContent;
    }

    const gameSponsorBanner = document.getElementById('game-sponsor-banner');
    if (gameSponsorBanner) {
        gameSponsorBanner.style.background = 'linear-gradient(135deg, #f0fdf4, #dcfce7)';
        gameSponsorBanner.style.borderColor = '#86efac';
        gameSponsorBanner.style.color = '#000000';
        const gameTextElement = gameSponsorBanner.querySelector('.sponsor-text');
        if (gameTextElement) {
            gameTextElement.style.display = 'block';
            gameTextElement.innerHTML = htmlContent;
        }
    }
}

let privateTimersInterval = null;

window.renderPrivateTimers = function() {
    const container = document.getElementById('private-timers-container');
    if (!container) return;
    
    if (!window.currentUserProfile || !window.currentUserProfile.isPremium || !window.currentUserProfile.privateTimers || window.currentUserProfile.privateTimers.length === 0) {
        container.style.display = 'none';
        if (privateTimersInterval) clearInterval(privateTimersInterval);
        return;
    }
    
    container.style.display = 'flex';
    
    function updateTimers() {
        let html = '<div style="font-size: 16px; font-weight: 800; color: #b45309; text-align: center; width: 100%;">הספירות האישיות שלך ⏱️</div>';
        
        window.currentUserProfile.privateTimers.forEach((timer, index) => {
            const targetDate = new Date(timer.date);
            const now = new Date();
            const diff = targetDate - now;
            
            let timeStr = "";
            if (diff <= 0) {
                timeStr = "הגיע הזמן!";
            } else {
                const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
                const mins = Math.floor((diff / 1000 / 60) % 60);
                const secs = Math.floor((diff / 1000) % 60);
                timeStr = `${days} ימים, ${hours} שעות, ${mins} דקות ו-${secs} שניות`;
            }
            
            html += `
                <div style="background: rgba(255, 255, 255, 0.7); backdrop-filter: blur(5px); border: 1px solid #facc15; padding: 10px; border-radius: 12px; width: 100%; max-width: 320px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); position: relative;">
                    <button onclick="window.deletePrivateTimer(${index})" style="position: absolute; left: 10px; top: 10px; background: none; border: none; color: #ef4444; font-size: 16px; cursor: pointer; padding: 0;">×</button>
                    <div style="font-weight: bold; color: #334155; font-size: 15px; margin-bottom: 5px; padding-right: 15px;">${timer.title}</div>
                    <div style="color: #ea580c; font-weight: 800; font-size: 16px; text-align: center; direction: rtl;">${timeStr}</div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }
    
    updateTimers();
    if (privateTimersInterval) clearInterval(privateTimersInterval);
    privateTimersInterval = setInterval(updateTimers, 1000);
};

window.deletePrivateTimer = async function(index) {
    if (confirm("בטוח שברצונך למחוק טיימר זה?")) {
        window.currentUserProfile.privateTimers.splice(index, 1);
        
        const localUid = localStorage.getItem('local_uid');
        const uidToUpdate = (window.firebaseAuth && window.firebaseAuth.currentUser) ? window.firebaseAuth.currentUser.uid : localUid;
        if (uidToUpdate) {
            try {
                const { doc, setDoc } = await import("https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js");
                const userDocRef = doc(window.firebaseDb, "users", uidToUpdate);
                await setDoc(userDocRef, { privateTimers: window.currentUserProfile.privateTimers }, { merge: true });
            } catch(e) {
                console.error("Failed to delete private timer", e);
            }
        }
        
        window.renderPrivateTimers();
    }
};

// Hook into existing app init to render timers if already loaded
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if (window.renderPrivateTimers) window.renderPrivateTimers();
    }, 2000);
});

// Add global haptic feedback (vibration) for interactive elements
document.addEventListener('click', function(e) {
    const isInteractive = e.target.closest('button, .btn, a, .holiday-card, .option-card, .setup-step, input[type="radio"], input[type="checkbox"], .premium-input');
    if (isInteractive && navigator.vibrate) {
        try {
            // Check if it's a VIP action (gold theme or vip-specific buttons)
            if (document.body.classList.contains('theme-gold') || isInteractive.closest('.vip-screen-box') || isInteractive.classList.contains('vip-save-btn')) {
                navigator.vibrate([15, 40, 15]); // Double tap for VIP feel
            } else {
                navigator.vibrate(10); // Subtle single tap for normal actions
            }
        } catch(err) {}
    }
});

// Interstitial Ad Trigger for Holidays
window.addEventListener('hashchange', function() {
    const hash = window.location.hash;
    if (hash && hash.startsWith('#go-')) {
        if (hash.includes('-dinorestart')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            if (typeof window.startDinoGame === 'function') {
                window.startDinoGame();
            }
            return;
        }

        const targetId = hash.substring(4);
        if (typeof selectTarget === 'function') {
            selectTarget(targetId, true);
        }
    }
});

// Open date and time picker natively on clicking anywhere inside personal countdown fields
function initCustomDateTimePickers() {
    ['custom-date', 'custom-time'].forEach(id => {
        const input = document.getElementById(id);
        if (!input || input._pickerBound) return;
        input._pickerBound = true;
        input.addEventListener('click', function() {
            if (typeof this.showPicker === 'function') {
                try { this.showPicker(); } catch (err) {}
            }
        });
        const wrapper = input.closest('.premium-input-wrapper');
        if (wrapper && !wrapper._pickerBound) {
            wrapper._pickerBound = true;
            wrapper.style.cursor = 'pointer';
            wrapper.addEventListener('click', function(e) {
                if (e.target !== input) {
                    if (typeof input.showPicker === 'function') {
                        try { input.showPicker(); } catch (err) { input.focus(); }
                    } else {
                        input.focus();
                    }
                }
            });
        }
    });

    const dateLabel = document.querySelector('label[for="custom-date"]');
    if (dateLabel && !dateLabel._pickerBound) {
        dateLabel._pickerBound = true;
        dateLabel.style.cursor = 'pointer';
        dateLabel.addEventListener('click', function() {
            const input = document.getElementById('custom-date');
            if (input && typeof input.showPicker === 'function') {
                try { input.showPicker(); } catch (err) {}
            }
        });
    }

    const timeLabel = document.querySelector('label[for="custom-time"]');
    if (timeLabel && !timeLabel._pickerBound) {
        timeLabel._pickerBound = true;
        timeLabel.style.cursor = 'pointer';
        timeLabel.addEventListener('click', function() {
            const input = document.getElementById('custom-time');
            if (input && typeof input.showPicker === 'function') {
                try { input.showPicker(); } catch (err) {}
            }
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCustomDateTimePickers);
} else {
    initCustomDateTimePickers();
}

window.addEventListener('pageshow', (event) => {
    customSaveInProgress = false;
    if (event.persisted && !isDedicatedCustomPage()) {
        const ms = document.getElementById('main-screen');
        if (ms && ms.style.display === 'flex') {
            showMainScreen({ preserveCurrentTarget: true });
        }
    }
});



