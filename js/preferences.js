// Numeric keys preserve settings saved by earlier versions.
function watchPreferences(render) {
    const preferences = Object.create(null);
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync') return;
        for (const [key, change] of Object.entries(changes)) {
            preferences[key] = change.newValue;
        }
        render(preferences);
    });
    chrome.storage.sync.get(null, data => {
        // A change may have arrived while the initial read was pending.
        for (const [key, value] of Object.entries(data)) {
            if (!(key in preferences)) preferences[key] = value;
        }
        render(preferences);
    });
}
