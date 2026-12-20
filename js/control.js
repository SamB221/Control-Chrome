// Only target feed routes. A subreddit can also contain wikis, posts and forms.
function feedType(path, allowlist) {
    if (path === '/' || /^\/(hot|new|rising|controversial|top|best)\/?$/i.test(path)) return 'main';
    const match = /^\/r\/([a-z0-9_+]+)(?:\/(?:hot|new|rising|controversial|top|best))?\/?$/i.exec(path);
    if (!match) return null;
    const names = match[1].toLowerCase().split('+');
    if (names.length === 1 && ['all', 'popular'].includes(names[0])) return 'main';
    // Mixed feeds are exempt only if every community is allowed.
    if (Array.isArray(allowlist) && names.every(name => allowlist.includes(name))) return null;
    return 'subreddit';
}

const style = document.createElement('style');
let preferences = {};
let lastUrl;

function applyPreferences() {
    if (!document.documentElement) return;
    lastUrl = location.href;
    const feed = feedType(location.pathname, preferences.allowlist);
    const hidden = [];
    const invisible = [];
    if ((preferences[0] && feed === 'main') || (preferences[1] && feed === 'subreddit')) {
        hidden.push(location.hostname === 'old.reddit.com' ? '[role="main"]' : 'main[class]');
    }
    if (preferences[0]) {
        hidden.push('left-nav-top-section', 'a[href="/?feed=home"]');
        invisible.push('[data-part="/?feed=home"]');
    }
    if (preferences[1]) {
        hidden.push('reddit-recent-pages', '[name^="LeftNavCommunitiesSection"]',
            '[href="recent_menu"]', '[href="communities_menu"]');
        invisible.push('[data-part="recent_menu"]', '[data-part="communities_menu"]');
    }
    if (preferences[2]) {
        hidden.push('#left-sidebar', '#left-sidebar-container');
    }
    if (preferences[3]) {
        // Match Reddit destinations exactly, including query strings and fragments.
        for (const path of ['/message/inbox', '/notifications']) {
            for (const prefix of new Set(['', location.origin, 'https://www.reddit.com', 'https://old.reddit.com'])) {
                const url = prefix + path;
                hidden.push(`a[href="${url}"]`, `a[href^="${url}/"]`,
                    `a[href^="${url}?"]`, `a[href^="${url}#"]`);
            }
        }
        invisible.push('[data-part="inbox"]');
    }

    const rules = [];
    if (hidden.length) rules.push(`${hidden.join(', ')} { display: none !important; }`);
    if (invisible.length) rules.push(`${invisible.join(', ')} { visibility: hidden !important; pointer-events: none !important; }`);
    if (preferences[4]) rules.push('html { filter: grayscale(100%) !important; }');

    const css = rules.join('\n');
    if (style.textContent !== css) style.textContent = css;
    if (!style.isConnected) (document.head || document.documentElement).append(style);
}

function checkNavigation() {
    if (location.href !== lastUrl || !style.isConnected) applyPreferences();
}

if (window.navigation) {
    window.navigation.addEventListener('currententrychange', checkNavigation);
} else {
    // Older browsers have no event for pushState. Only compare URLs there.
    new MutationObserver(checkNavigation).observe(document, { subtree: true, childList: true });
}
window.addEventListener('pageshow', checkNavigation);
document.addEventListener('DOMContentLoaded', checkNavigation);
watchPreferences(values => {
    preferences = values;
    applyPreferences();
});
