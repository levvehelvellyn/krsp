/* Keep the Russian source text and switch the whole interface without reloading. */
(() => {
    const dictionary = window.SITE_TRANSLATIONS;
    let language = 'ru';
    const textBindings = [];
    const attributeBindings = [];

    function translate(source) {
        if (language === 'ru' || !source) return source;
        const value = source.trim();
        if (dictionary[value]) return dictionary[value];
        const photo = value.match(/^(.*?)( · \d{2})? — фото (\d+)$/);
        if (photo) return `${translate(photo[1])}${photo[2] || ''} — photo ${photo[3]}`;
        const work = value.match(/^Работа (\d+)$/);
        if (work) return `Work ${work[1]}`;
        return source;
    }

    function t(source, values = {}) {
        return translate(source).replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
    }

    function setLanguage(next, remember = true) {
        if (!['ru', 'en'].includes(next)) return;
        language = next;
        document.documentElement.lang = language;
        textBindings.forEach(({ node, ru }) => {
            if (!node.isConnected) return;
            node.data = language === 'ru' ? ru : ru.replace(/\S[\s\S]*\S|\S/, translate(ru.trim()));
        });
        attributeBindings.forEach(({ element, name, ru }) => element.setAttribute(name, translate(ru)));
        document.querySelectorAll('[data-language]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.language === language));
        });
        if (remember) {
            try { localStorage.setItem('krivtsova-language', language); } catch { /* Storage may be disabled. */ }
        }
        window.dispatchEvent(new CustomEvent('languagechange', { detail: { language } }));
    }

    window.I18n = { t, translate, setLanguage, getLanguage: () => language };

    function savedLanguage() {
        try { return localStorage.getItem('krivtsova-language') === 'en' ? 'en' : 'ru'; }
        catch { return language; }
    }

    // Back/Forward may restore a cached page without running DOMContentLoaded again.
    window.addEventListener('pageshow', event => {
        if (event.persisted && savedLanguage() !== language) setLanguage(savedLanguage(), false);
    });

    document.addEventListener('DOMContentLoaded', () => {
        const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.parentElement.closest('script, style') || !node.data.trim()) continue;
            textBindings.push({ node, ru: node.data });
        }
        document.querySelectorAll('[alt], [aria-label], meta[name="description"]').forEach(element => {
            ['alt', 'aria-label', 'content'].forEach(name => {
                if (element.hasAttribute(name)) attributeBindings.push({ element, name, ru: element.getAttribute(name) });
            });
        });
        document.querySelectorAll('[data-language]').forEach(button => {
            button.addEventListener('click', () => setLanguage(button.dataset.language));
        });
        setLanguage(savedLanguage(), false);
    });
})();
