// Enhanced Google Translate Widget

// Languages list with all languages supported by Google Translate
const languageList = [
    { code: 'af', name: 'Afrikaans' },
    { code: 'sq', name: 'Albanian' },
    { code: 'am', name: 'Amharic' },
    { code: 'ar', name: 'Arabic' },
    { code: 'hy', name: 'Armenian' },
    { code: 'as', name: 'Assamese' },
    { code: 'ay', name: 'Aymara' },
    { code: 'az', name: 'Azerbaijani' },
    { code: 'bm', name: 'Bambara' },
    { code: 'eu', name: 'Basque' },
    { code: 'be', name: 'Belarusian' },
    { code: 'bn', name: 'Bengali' },
    { code: 'bho', name: 'Bhojpuri' },
    { code: 'bs', name: 'Bosnian' },
    { code: 'bg', name: 'Bulgarian' },
    { code: 'ca', name: 'Catalan' },
    { code: 'ceb', name: 'Cebuano' },
    { code: 'ny', name: 'Chichewa' },
    { code: 'zh-CN', name: 'Chinese (Simplified)' },
    { code: 'zh-TW', name: 'Chinese (Traditional)' },
    { code: 'co', name: 'Corsican' },
    { code: 'hr', name: 'Croatian' },
    { code: 'cs', name: 'Czech' },
    { code: 'da', name: 'Danish' },
    { code: 'dv', name: 'Dhivehi' },
    { code: 'doi', name: 'Dogri' },
    { code: 'nl', name: 'Dutch' },
    { code: 'en', name: 'English' },
    { code: 'eo', name: 'Esperanto' },
    { code: 'et', name: 'Estonian' },
    { code: 'ee', name: 'Ewe' },
    { code: 'tl', name: 'Filipino' },
    { code: 'fi', name: 'Finnish' },
    { code: 'fr', name: 'French' },
    { code: 'fy', name: 'Frisian' },
    { code: 'gl', name: 'Galician' },
    { code: 'ka', name: 'Georgian' },
    { code: 'de', name: 'German' },
    { code: 'el', name: 'Greek' },
    { code: 'gn', name: 'Guarani' },
    { code: 'gu', name: 'Gujarati' },
    { code: 'ht', name: 'Haitian Creole' },
    { code: 'ha', name: 'Hausa' },
    { code: 'haw', name: 'Hawaiian' },
    { code: 'iw', name: 'Hebrew' },
    { code: 'he', name: 'Hebrew' },
    { code: 'hi', name: 'Hindi' },
    { code: 'hmn', name: 'Hmong' },
    { code: 'hu', name: 'Hungarian' },
    { code: 'is', name: 'Icelandic' },
    { code: 'ig', name: 'Igbo' },
    { code: 'ilo', name: 'Ilocano' },
    { code: 'id', name: 'Indonesian' },
    { code: 'ga', name: 'Irish' },
    { code: 'it', name: 'Italian' },
    { code: 'ja', name: 'Japanese' },
    { code: 'jw', name: 'Javanese' },
    { code: 'kn', name: 'Kannada' },
    { code: 'kk', name: 'Kazakh' },
    { code: 'km', name: 'Khmer' },
    { code: 'rw', name: 'Kinyarwanda' },
    { code: 'gom', name: 'Konkani' },
    { code: 'ko', name: 'Korean' },
    { code: 'kri', name: 'Krio' },
    { code: 'ku', name: 'Kurdish (Kurmanji)' },
    { code: 'ckb', name: 'Kurdish (Sorani)' },
    { code: 'ky', name: 'Kyrgyz' },
    { code: 'lo', name: 'Lao' },
    { code: 'la', name: 'Latin' },
    { code: 'lv', name: 'Latvian' },
    { code: 'ln', name: 'Lingala' },
    { code: 'lt', name: 'Lithuanian' },
    { code: 'lg', name: 'Luganda' },
    { code: 'lb', name: 'Luxembourgish' },
    { code: 'mk', name: 'Macedonian' },
    { code: 'mai', name: 'Maithili' },
    { code: 'mg', name: 'Malagasy' },
    { code: 'ms', name: 'Malay' },
    { code: 'ml', name: 'Malayalam' },
    { code: 'mt', name: 'Maltese' },
    { code: 'mi', name: 'Maori' },
    { code: 'mr', name: 'Marathi' },
    { code: 'mni-Mtei', name: 'Meiteilon (Manipuri)' },
    { code: 'lus', name: 'Mizo' },
    { code: 'mn', name: 'Mongolian' },
    { code: 'my', name: 'Myanmar (Burmese)' },
    { code: 'ne', name: 'Nepali' },
    { code: 'no', name: 'Norwegian' },
    { code: 'or', name: 'Odia (Oriya)' },
    { code: 'om', name: 'Oromo' },
    { code: 'ps', name: 'Pashto' },
    { code: 'fa', name: 'Persian' },
    { code: 'pl', name: 'Polish' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'pa', name: 'Punjabi' },
    { code: 'qu', name: 'Quechua' },
    { code: 'ro', name: 'Romanian' },
    { code: 'ru', name: 'Russian' },
    { code: 'sm', name: 'Samoan' },
    { code: 'sa', name: 'Sanskrit' },
    { code: 'gd', name: 'Scots Gaelic' },
    { code: 'nso', name: 'Sepedi' },
    { code: 'sr', name: 'Serbian' },
    { code: 'st', name: 'Sesotho' },
    { code: 'sn', name: 'Shona' },
    { code: 'sd', name: 'Sindhi' },
    { code: 'si', name: 'Sinhala' },
    { code: 'sk', name: 'Slovak' },
    { code: 'sl', name: 'Slovenian' },
    { code: 'so', name: 'Somali' },
    { code: 'es', name: 'Spanish' },
    { code: 'su', name: 'Sundanese' },
    { code: 'sw', name: 'Swahili' },
    { code: 'sv', name: 'Swedish' },
    { code: 'tg', name: 'Tajik' },
    { code: 'ta', name: 'Tamil' },
    { code: 'tt', name: 'Tatar' },
    { code: 'te', name: 'Telugu' },
    { code: 'th', name: 'Thai' },
    { code: 'ti', name: 'Tigrinya' },
    { code: 'ts', name: 'Tsonga' },
    { code: 'tr', name: 'Turkish' },
    { code: 'tk', name: 'Turkmen' },
    { code: 'ak', name: 'Twi' },
    { code: 'uk', name: 'Ukrainian' },
    { code: 'ur', name: 'Urdu' },
    { code: 'ug', name: 'Uyghur' },
    { code: 'uz', name: 'Uzbek' },
    { code: 'vi', name: 'Vietnamese' },
    { code: 'cy', name: 'Welsh' },
    { code: 'xh', name: 'Xhosa' },
    { code: 'yi', name: 'Yiddish' },
    { code: 'yo', name: 'Yoruba' },
    { code: 'zu', name: 'Zulu' }
];

// Helper function to create a cookie
function createCookie(name, value, days) {
    var expires = "";
    if (days) {
        var date = new Date();
        date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
        expires = "; expires=" + date.toUTCString();
    }
    document.cookie = name + "=" + value + expires + "; path=/; domain=" + document.domain;
}

// Function to initialize Google Translate
function googleTranslateElementInit() {
    new google.translate.TranslateElement({
        pageLanguage: 'en',
        includedLanguages: languageList.map(lang => lang.code).join(','),
        autoDisplay: false,
        layout: google.translate.TranslateElement.InlineLayout.SIMPLE
    }, 'google_translate_element');

    // Wait for Google Translate to be fully loaded
    setTimeout(createCustomLanguageSelector, 1000);
}

// Create custom language selector with a grid layout
function createCustomLanguageSelector() {
    const container = document.getElementById('customTranslateElement');
    if (!container) return;

    // Clear container first
    container.innerHTML = '';

    // Create languages grid container
    const langGrid = document.createElement('div');
    langGrid.className = 'language-grid';
    langGrid.style.maxHeight = '500px';
    langGrid.style.overflowY = 'auto';
    langGrid.style.display = 'grid';
    langGrid.style.gridTemplateColumns = 'repeat(8, 1fr)'; // Increased from 3 to 8 columns
    langGrid.style.gap = '8px';
    langGrid.style.padding = '10px';
    langGrid.style.width = '100%';

    // Add "Original Language" option at the top, spanning all columns
    const originalLang = document.createElement('button');
    originalLang.className = 'language-item btn text-light w-100 py-1';
    originalLang.style.gridColumn = '1 / span 8'; // Span all 8 columns
    originalLang.style.textAlign = 'center';
    originalLang.style.background = '#343a40';
    originalLang.style.border = '1px solid #495057';
    originalLang.style.borderRadius = '4px';
    originalLang.style.padding = '8px';
    originalLang.style.margin = '0 0 10px 0';
    originalLang.textContent = 'Original Language (English)';
    originalLang.addEventListener('click', function () {
        doGTranslate('en|en');
    });
    langGrid.appendChild(originalLang);

    // Populate languages in grid format
    populateLanguageGrid(langGrid);
    container.appendChild(langGrid);
}

// Populate language grid
function populateLanguageGrid(container) {
    languageList.forEach(lang => {
        // Skip English as it's already the "Original Language" option
        if (lang.code === 'en') return;

        const langBtn = document.createElement('button');
        langBtn.className = 'language-item';
        langBtn.style.background = '#343a40';
        langBtn.style.color = '#fff';
        langBtn.style.border = '1px solid #495057';
        langBtn.style.borderRadius = '4px';
        langBtn.style.padding = '8px';
        langBtn.style.cursor = 'pointer';
        langBtn.style.transition = 'background-color 0.2s ease';
        langBtn.style.textAlign = 'center';
        langBtn.style.fontSize = '0.9rem';
        langBtn.textContent = lang.name;
        langBtn.dataset.langCode = lang.code;

        langBtn.addEventListener('click', function () {
            doGTranslate('en|' + lang.code);

            // Close dropdown
            const dropdown = document.getElementById('languageDropdown');
            if (dropdown && typeof bootstrap !== 'undefined') {
                const bsDropdown = bootstrap.Dropdown.getInstance(dropdown);
                if (bsDropdown) bsDropdown.hide();
            }
        });

        container.appendChild(langBtn);
    });
}

// This is the function that will actually work with Google Translate
function doGTranslate(lang_pair) {
    if (lang_pair.value) lang_pair = lang_pair.value;

    var lang = lang_pair.split('|')[1];
    var sourceLang = lang_pair.split('|')[0];

    // If current language is the same as target language, no need to translate
    if (GTranslateGetCurrentLang() == lang) return;

    // Try to use the combo method first (most reliable)
    var teCombo = document.querySelector('.goog-te-combo');
    if (teCombo) {
        teCombo.value = lang;
        GTranslateFireEvent(teCombo, 'change');

        // Update cookies to ensure persistence
        createCookie('googtrans', '/' + sourceLang + '/' + lang, 365);
        createCookie('gt_auto_switch', '1', 365);

        // Update the dropdown text to show current language
        const langDropdown = document.getElementById('languageDropdown');
        if (langDropdown) {
            const langName = languageList.find(l => l.code === lang)?.name || 'Translate';
            langDropdown.innerHTML = `<i class="fas fa-globe me-1"></i> ${langName}`;
        }

        // Some browsers need a small delay before the change takes effect
        setTimeout(function () {
            // If no visible change, try again with a reload
            if (GTranslateGetCurrentLang() != lang) {
                location.reload();
            }
        }, 500);

        return;
    }

    // Fallback: set cookies directly and reload
    createCookie('googtrans', '/' + sourceLang + '/' + lang, 365);
    createCookie('gt_auto_switch', '1', 365);
    location.reload();
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function () {
    // Create a hidden Google Translate element if it doesn't exist
    if (!document.getElementById('google_translate_element')) {
        const hiddenGoogleTranslate = document.createElement('div');
        hiddenGoogleTranslate.id = 'google_translate_element';
        hiddenGoogleTranslate.style.display = 'none';
        document.body.appendChild(hiddenGoogleTranslate);
    }

    // Add styling for language buttons if not already present
    if (!document.getElementById('translate-custom-styles')) {
        const style = document.createElement('style');
        style.id = 'translate-custom-styles';
        style.textContent = `
            .language-item:hover {
                background-color: #495057 !important;
            }
            .language-grid::-webkit-scrollbar {
                width: 8px;
            }
            .language-grid::-webkit-scrollbar-track {
                background: #343a40;
            }
            .language-grid::-webkit-scrollbar-thumb {
                background-color: #6c757d;
                border-radius: 4px;
            }
            .skiptranslate {
                display: none !important;
            }
            body {
                top: 0 !important;
            }
            .goog-te-banner-frame {
                display: none !important;
            }
            /* Make dropdown fill width correctly while respecting screen edges */
            .dropdown-menu[aria-labelledby="languageDropdown"] {
                width: 100%;
                max-width: 100%;
                margin: 0;
                padding: 10px;
                left: 0 !important;
                right: 0 !important;
                transform: none !important;
                position: absolute;
                box-sizing: border-box;
            }
            /* Container for language dropdown to control width */
            .translate-dropdown-container {
                position: static !important;
            }
            /* Responsive grid adjustments */
            @media (max-width: 992px) {
                .language-grid {
                    grid-template-columns: repeat(4, 1fr) !important;
                }
                .language-item[style*="grid-column"] {
                    grid-column: 1 / span 4 !important;
                }
            }
            @media (max-width: 576px) {
                .language-grid {
                    grid-template-columns: repeat(2, 1fr) !important;
                }
                .language-item[style*="grid-column"] {
                    grid-column: 1 / span 2 !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // Load Google Translate script if not already loaded
    if (typeof google === 'undefined' || typeof google.translate === 'undefined') {
        loadGTranslateScript();
    } else {
        // If already loaded, initialize our custom UI
        googleTranslateElementInit();
    }

    // Check if translation was previously active and update dropdown text
    setTimeout(function () {
        const currentLang = GTranslateGetCurrentLang();
        if (currentLang && currentLang !== 'en') {
            const langDropdown = document.getElementById('languageDropdown');
            if (langDropdown) {
                const langName = languageList.find(l => l.code === currentLang)?.name || 'Translate';
                langDropdown.innerHTML = `<i class="fas fa-globe me-1"></i> ${langName}`;
            }
        }

        // Ensure dropdown containers have the proper class for positioning
        document.querySelectorAll('.dropdown').forEach(dropdown => {
            if (dropdown.querySelector('#languageDropdown')) {
                dropdown.classList.add('translate-dropdown-container');
            }
        });
    }, 1000);
});

// Load the Google Translate script
function loadGTranslateScript() {
    var script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = '//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.onerror = function () {
        console.error('Failed to load Google Translate script');
    };
    document.head.appendChild(script);
}