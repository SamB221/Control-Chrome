const labels = [
    ['Hide main feeds', 'Hide posts on Home, Popular, and All.'],
    ['Hide subreddit feeds', 'Hide community feeds and sidebar shortcuts. You can still open posts and comments.'],
    ['Hide left sidebar', 'Hide the left navigation panel, including communities and shortcuts.'],
    ['Hide notifications', 'Hide inbox and notification shortcuts. You’ll still receive notifications.'],
    ['Enable grayscale', 'Display Reddit in shades of gray.']
];

const editor = document.getElementById('allowlist');
const field = document.getElementById('communities');
const form = document.getElementById('toggles');
const inputs = labels.map(([text, description], index) => {
    const toggle = document.createElement('label');
    toggle.className = 'switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = String(index);
    const slider = document.createElement('span');
    slider.className = 'slider';
    toggle.append(input, slider);
    const label = document.createElement('label');
    label.className = 'slidertext';
    label.htmlFor = input.id;
    label.textContent = text;
    const row = document.createElement('div');
    row.className = 'setting';
    row.append(toggle, label);
    if (editor) {
        const hint = document.createElement('span');
        hint.id = 'hint-' + index;
        hint.textContent = description;
        input.setAttribute('aria-describedby', hint.id);
        row.append(hint);
    }
    form.append(row);
    return input;
});

function updateImage() {
    const active = inputs.some(input => input.checked);
    document.getElementById('c1').classList.toggle('active', active);
}

let editing = false;
watchPreferences(values => {
    if (editor && !editing) {
        field.value = (values.allowlist || []).map(name => 'r/' + name).join(', ');
    }
    for (const input of inputs) input.checked = Boolean(values[input.id]);
    updateImage();
});

form.addEventListener('change', event => {
    const { id, checked } = event.target;
    updateImage();
    chrome.storage.sync.set({ [id]: checked });
});

if (editor) {
    const status = editor.querySelector('[role="status"]');
    field.addEventListener('input', () => {
        editing = true;
        status.textContent = 'Unsaved changes';
    });
    editor.addEventListener('submit', async event => {
        event.preventDefault();
        const names = new Set();
        for (const item of field.value.split(/[,\n]/)) {
            const text = item.trim().toLowerCase();
            if (!text) continue;
            const match = /^(?:\/?r\/)?([a-z0-9_]+)\/?$/.exec(text);
            if (!match || ['all', 'popular'].includes(match[1])) {
                status.textContent = 'Check “' + text + '”. Use a community name like r/science.';
                field.focus();
                return;
            }
            names.add(match[1]);
        }
        const allowlist = [...names];
        const button = editor.querySelector('button');
        button.disabled = true;
        field.readOnly = true;
        try {
            await chrome.storage.sync.set({ allowlist });
            editing = false;
            field.value = allowlist.map(name => 'r/' + name).join(', ');
            status.textContent = names.size ? 'Allowlist saved' : 'Allowlist cleared';
        } catch {
            status.textContent = 'Could not save. Check Chrome sync or try a shorter list.';
        } finally {
            field.readOnly = false;
            button.disabled = false;
        }
    });
} else {
    document.getElementById('manage').addEventListener('click', () => chrome.runtime.openOptionsPage());
}
