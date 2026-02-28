// GTranslate Helper Functions

/**
 * Get the current language from Google Translate cookie
 * @returns {string|null} The current language code or null if not set
 */
function GTranslateGetCurrentLang() {
    var keyValue = document.cookie.match('(^|;) ?googtrans=([^;]*)(;|$)');
    return keyValue ? keyValue[2].split('/')[2] : null;
}

/**
 * Fire an event on a given element
 * @param {HTMLElement} element - The element to dispatch the event on
 * @param {string} event - The name of the event to fire
 */
function GTranslateFireEvent(element, event) {
    try {
        if (document.createEventObject) {
            var evt = document.createEventObject();
            element.fireEvent('on' + event, evt);
        } else {
            var evt = document.createEvent('HTMLEvents');
            evt.initEvent(event, true, true);
            element.dispatchEvent(evt);
        }
    } catch (e) {
        console.error('Error firing event:', e);
    }
}

/**
 * Check if translation is currently active
 * @returns {boolean} True if translation is active
 */
function isTranslationActive() {
    return GTranslateGetCurrentLang() !== null && GTranslateGetCurrentLang() !== 'en';
}

/**
 * Reset translation to original language
 */
function resetTranslation() {
    doGTranslate('en|en');
}

/**
 * Get the full name of the current language
 * @returns {string} The full name of the language or "English" if not translated
 */
function getCurrentLanguageName() {
    const currentLang = GTranslateGetCurrentLang();
    if (!currentLang || currentLang === 'en') return 'English';

    // This requires languageList to be defined in the page or another script
    if (typeof languageList !== 'undefined') {
        const langObj = languageList.find(l => l.code === currentLang);
        return langObj ? langObj.name : currentLang;
    }

    return currentLang;
}