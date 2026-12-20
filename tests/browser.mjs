// Local fixtures for browser.sh. Only serve the listed test assets.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const mock = `<script>
const listeners = [];
const values = {};
window.storageMock = {
    onChanged: { addListener(fn) { listeners.push(fn); } },
    sync: {
        get(_, fn) { queueMicrotask(() => fn({...values})); },
        set(data) {
            Object.assign(values, data);
            const changes = {};
            for (const key in data) changes[key] = {newValue: data[key]};
            queueMicrotask(() => listeners.forEach(fn => fn(changes, 'sync')));
        }
    }
};
chrome.storage = storageMock;
</script>`;

async function check() {
    const popup = frames[0].document;
    const options = frames[1].document;
    const input = (doc, i) => doc.getElementById(i);
    function expect(ok, name) {
        if (!ok) throw new Error(name);
    }
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    if (location.search === '?dark') expect(dark, 'dark mode requested');
    for (const doc of [popup, options]) {
        const coffee = doc.querySelector('footer a.coffee');
        expect(coffee.href === 'https://buymeacoffee.com/sambardsley', 'coffee destination');
        expect(coffee.target === '_blank' && coffee.relList.contains('noreferrer'), 'private new tab');
        expect(coffee.getBoundingClientRect().width > 0, 'visible coffee link');
        const panel = doc.defaultView.getComputedStyle(doc.querySelector('.container'));
        expect(panel.backgroundColor === (dark ? 'rgb(31, 34, 40)' : 'rgb(255, 255, 255)'), 'panel theme');
    }
    const hidden = element => getComputedStyle(element).display === 'none';
    const main = () => document.querySelector('main');
    expect(popup.querySelectorAll('input').length === 5, 'five controls');
    expect(!hidden(main()), 'initial subreddit');
    document.body.insertAdjacentHTML('beforeend', `
        <header class="masthead">Subreddit banner</header>
        <div id="left-sidebar-container"><nav id="left-sidebar"></nav></div>`);
    const banner = document.querySelector('.masthead');
    const sidebar = document.querySelector('#left-sidebar-container');
    const nav = document.querySelector('#left-sidebar');
    input(popup, 2).click();
    await Promise.resolve();
    for (const doc of [popup, options]) {
        const heading = doc.defaultView.getComputedStyle(doc.querySelector('h1'));
        expect(heading.color === (dark ? 'rgb(255, 150, 102)' : 'rgb(179, 60, 0)'), 'active theme');
    }
    expect(hidden(sidebar) && hidden(nav), 'hide left navigation');
    expect(!hidden(banner) && !hidden(main()), 'preserve subreddit banner and content');
    input(options, 2).click();
    await Promise.resolve();
    expect(!hidden(sidebar) && !hidden(nav) && !hidden(banner), 'restore left navigation');
    sidebar.remove();
    popup.querySelector('label[for="0"]').click();
    await Promise.resolve();
    expect(input(options, 0).checked && !hidden(main()), 'popup to options');
    history.pushState({}, '', '/?feed=home');
    main().remove();
    await Promise.resolve();
    document.body.insertAdjacentHTML('beforeend', '<main role="main" class="late"></main>');
    expect(hidden(main()), 'delayed homepage');
    history.replaceState({}, '', '/r/test/');
    expect(!hidden(main()), 'return to subreddit');
    for (let i = 1; i < 5; i++) {
        input(options, i).click();
        await Promise.resolve();
        expect(input(popup, i).checked, 'options to popup ' + i);
    }
    expect(hidden(main()), 'subreddit blocking');
    expect(!hidden(banner), 'preserve banner with all preferences enabled');
    const field = options.querySelector('#communities');
    const save = async text => {
        field.value = text;
        field.dispatchEvent(new Event('input'));
        options.querySelector('#allowlist').requestSubmit();
        await Promise.resolve();
    };
    await save('r/science, r/bellingham');
    for (const path of ['/r/science/', '/r/bellingham/', '/r/Science/new/']) {
        history.pushState({}, '', path);
        expect(!hidden(main()), 'saved exception ' + path);
    }
    history.pushState({}, '', '/r/test/');
    expect(hidden(main()), 'other feeds stay hidden');
    await save('r/Test, TEST, /r/Books/');
    expect(field.value === 'r/test, r/books' && !hidden(main()), 'normalize and unblock');
    await save('bad name');
    expect(!hidden(main()) && options.querySelector('[role=status]').textContent.includes('Check'), 'reject invalid input');
    await save('');
    expect(hidden(main()), 'clear allowlist');
    for (const path of ['/r/test/wiki/', '/r/test/comments/id/', '/search/', '/user/test/']) {
        history.pushState({}, '', path);
        expect(!hidden(main()), path);
    }
    document.body.insertAdjacentHTML('beforeend', `
        <div id="left-sidebar"></div><div name="LeftNavCommunitiesSection_changed"></div>
        <a href="/message/inbox/"></a><a href="https://www.reddit.com/notifications?x"></a>
        <a href="https://example.org/message/inbox"></a><a href="/r/inbox/"></a>
        <a href="/message/inbox-other"></a><span data-part="inbox"></span>`);
    const links = [...document.links];
    expect(hidden(links[0]) && hidden(links[1]), 'notification links');
    expect(links.slice(2).every(a => !hidden(a)), 'unrelated links');
    expect([...document.querySelectorAll('div')].every(hidden), 'sidebar and communities');
    expect(getComputedStyle(document.querySelector('span')).visibility === 'hidden', 'inbox');
    expect(getComputedStyle(document.documentElement).filter.includes('grayscale'), 'grayscale');
    for (let i = 0; i < 5; i++) {
        input(popup, i).click();
        await Promise.resolve();
        expect(!input(options, i).checked, 'clear ' + i);
    }
    expect([...document.querySelectorAll('div,a,main')].every(el => !hidden(el)), 'restore');
    expect(getComputedStyle(document.documentElement).filter === 'none', 'restore colors');
    expect(getComputedStyle(document.querySelector('span')).visibility === 'visible', 'restore inbox');
    document.title = 'PASS';
}

const assets = new Map();
assets.set('/css/theme.css', ['text/css', read('css/theme.css')]);
for (const page of ['popup', 'options']) {
    assets.set('/' + page + '.html', ['text/html', read(page + '.html').replace('<head>',
        '<head><script>chrome.storage = parent.storageMock;</script>')]);
    assets.set('/css/' + page + '.css', ['text/css', read('css/' + page + '.css')]);
}
for (const file of ['js/options.js', 'js/preferences.js', 'icons/control_grey.svg', 'icons/control_orange.svg']) {
    assets.set('/' + file, [file.endsWith('.js') ? 'text/javascript' : 'image/svg+xml', read(file)]);
}
for (const host of ['www.reddit.com', 'old.reddit.com']) {
    const control = read('js/control.js').replace('location.hostname', JSON.stringify(host));
    assets.set('/r/' + host.split('.')[0], ['text/html', `<!doctype html><title>pending</title>
        ${mock}<script src="/js/preferences.js"></script><script>${control}</script>
        <main ${host.startsWith('old') ? 'role="main"' : 'class="feed"'}></main>
        <iframe src="/popup.html"></iframe><iframe src="/options.html"></iframe>
        <script>onload = () => (${check})().catch(e => document.title = 'FAIL ' + e);</script>`]);
}
const server = createServer((req, res) => {
    const asset = assets.get(req.url.split('?')[0]);
    if (!asset) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type': asset[0]}).end(asset[1]);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
writeFileSync(process.argv[2], 'http://127.0.0.1:' + server.address().port);
