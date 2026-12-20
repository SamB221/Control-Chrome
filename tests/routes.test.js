const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const manifest = require('../manifest.json');
const script = manifest.content_scripts[0];

function load(host, modern = true) {
    const style = {};
    const events = {};
    const location = new URL('https://' + host + '/');
    const context = vm.createContext({
        location,
        document: {
            createElement: () => style,
            documentElement: { append() { style.isConnected = true; } },
            addEventListener(name, fn) { events[name] = fn; }
        },
        window: {
            navigation: modern && { addEventListener(name, fn) { events[name] = fn; } },
            addEventListener(name, fn) { events[name] = fn; }
        },
        MutationObserver: class {
            constructor(fn) { events.mutation = fn; }
            observe() {}
        },
        chrome: { storage: {
            sync: { get(_, fn) { events.initial = fn; } },
            onChanged: { addListener(fn) { events.change = fn; } }
        } }
    });
    for (const file of script.js) vm.runInContext(fs.readFileSync(file, 'utf8'), context);
    return { events, location, style };
}

test('manifest and assets', () => {
    for (const file of [manifest.action.default_popup, manifest.options_ui.page, ...Object.values(manifest.icons)]) {
        fs.accessSync(file);
    }
    assert.ok(script.matches.includes('*://old.reddit.com/*'));
    assert.ok(script.matches.includes('*://www.reddit.com/*'));
    assert.ok(script.matches.every(pattern => /^\*:\/\/(?:(?:www|old|new|sh|np)\.)?reddit\.com\/\*$/.test(pattern)));
});

const routes = [
    [1, ['/', '/?feed=home', '/hot', '/best/', '/new/', '/top?t=day', '/rising/', '/controversial',
        '/r/all/', '/r/ALL/new/', '/r/popular', '/r/popular/hot']],
    [2, ['/r/test', '/r/popularscience/', '/r/AllThings', '/r/foo+bar/', '/r/a_b/top/', '/r/test/new?x=1']],
    [0, ['/search/', '/user/me/', '/u/me', '/message/inbox/', '/comments/id/', '/notifications',
        '/r/test/comments/id/title/', '/r/test/wiki/index', '/r/test/submit', '/r/test/search',
        '/r/test/about/', '/r/all/comments/id', '/settings/', '/prefs', '/subreddits/', '/wiki/',
        '/media', '/submit', '/r/test/new/other', '/r/', '/login', '/chat/']]
];
for (const pattern of script.matches) {
    const host = pattern.split('/')[2];
    test(host + ' all 32 preference combinations on 40 routes', () => {
        const { events, location, style } = load(host);
        assert.equal(events.mutation, undefined);
        events.initial({});
        for (let mask = 0; mask < 32; mask++) {
            events.change(Array.from({length: 5}, (_, i) => ({newValue: Boolean(mask & (1 << i))})), 'sync');
            for (const [bit, paths] of routes) for (const path of paths) {
                location.href = new URL(path, location.origin);
                events.currententrychange();
                const css = style.textContent;
                const selector = host === 'old.reddit.com' ? '[role="main"]' : 'main[class]';
                assert.equal(css.includes(selector), Boolean(mask & bit), mask + ' ' + path);
                assert.equal(css.includes('#left-sidebar'), Boolean(mask & 4));
                assert.equal(css.includes('data-part="inbox"'), Boolean(mask & 8));
                assert.equal(css.includes('grayscale'), Boolean(mask & 16));
            }
        }
    });
}

test('late reads, sync deletion, unrelated storage, fallback navigation and page restore', () => {
    const { events, location, style } = load('www.reddit.com', false);
    events.change({0: {newValue: true}}, 'sync');
    events.initial({0: false, 4: true});
    assert.match(style.textContent, /main\[class\]/);
    events.change({4: {}}, 'local');
    assert.match(style.textContent, /grayscale/);
    events.change({4: {}}, 'sync');
    assert.doesNotMatch(style.textContent, /grayscale/);
    location.pathname = '/r/test/';
    events.mutation();
    assert.doesNotMatch(style.textContent, /main\[class\]/);
    location.pathname = '/';
    events.pageshow();
    assert.match(style.textContent, /main\[class\]/);
});

test('allowlist exempts exact feeds, keeps other controls active and responds to sync changes', () => {
    for (const host of ['www.reddit.com', 'old.reddit.com']) {
        const { events, location, style } = load(host);
        events.initial({0: true, 1: true, 2: true, allowlist: ['science', 'books']});
        function check(path, blocked) {
            location.href = new URL(path, location.origin);
            events.currententrychange();
            assert.equal(style.textContent.includes(host === 'old.reddit.com' ? '[role="main"]' : 'main[class]'), blocked, path);
            assert.match(style.textContent, /#left-sidebar/);
        }
        for (const path of ['/r/Science/', '/r/BOOKS/top?t=week', '/r/science+books/new', '/r/other/comments/id/']) check(path, false);
        for (const path of ['/', '/r/all', '/r/popular/', '/r/sciences', '/r/science+other']) check(path, true);
        events.change({allowlist: {newValue: ['other', 'science']}}, 'sync');
        check('/r/science+other', false);
        events.change({allowlist: {}}, 'sync');
        check('/r/science+other', true);
        events.change({1: {newValue: false}}, 'sync');
        check('/r/other', false);
    }
});

test('fresh page load with science and bellingham already saved', () => {
    for (const host of ['www.reddit.com', 'old.reddit.com']) {
        for (const name of ['science', 'Bellingham']) {
            for (let mask = 0; mask < 32; mask++) {
                const {events, location, style} = load(host);
                location.pathname = '/r/' + name + '/';
                events.initial({ ...Array.from({length: 5}, (_, i) => Boolean(mask & (1 << i))),
                    allowlist: ['science', 'bellingham'] });
                assert.doesNotMatch(style.textContent, /main\[class\]|role="main"/);
            }
        }
    }
});
