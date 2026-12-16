function isInt(n) { return Number.isInteger(n) && Number.isFinite(n); }

function validateBounds(b, size, label) {
  if (!b || !isInt(b.x) || !isInt(b.y) || !isInt(b.width) || !isInt(b.height)) return `${label} bounds must be integers`;
  if (b.x < 0 || b.y < 0 || b.width <= 0 || b.height <= 0) return `${label} bounds must be positive`;
  if (b.x + b.width > size.width || b.y + b.height > size.height) return `${label} out of canvas`;
  return null;
}

function validateConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return 'config must be an object';
  if (!cfg.size || !isInt(cfg.size.width) || !isInt(cfg.size.height)) return 'size.width/height must be integers';
  if (cfg.size.width < 800 || cfg.size.width > 2500) return 'size.width must be 800-2500';
  if (cfg.size.height < 250 || cfg.size.height > 1686) return 'size.height must be 250-1686';
  if (!Array.isArray(cfg.tabs) || cfg.tabs.length < 1 || cfg.tabs.length > 6) return 'tabs must be an array (1-6)';
  if (!Array.isArray(cfg.buttonLayout) || cfg.buttonLayout.length < 1 || cfg.buttonLayout.length > 20) return 'buttonLayout must have 1-20 items';
  if (!Array.isArray(cfg.tabLayout) || cfg.tabLayout.length !== cfg.tabs.length) return 'tabLayout length must match tabs length';
  const aliases = new Set();
  for (const t of cfg.tabs) {
    if (!t || typeof t.name !== 'string' || !t.name.trim()) return 'each tab needs a name';
    if (!t.alias || !/^[a-z0-9-]+$/.test(t.alias)) return `invalid alias: ${t.alias}`;
    if (aliases.has(t.alias)) return `duplicate alias: ${t.alias}`;
    aliases.add(t.alias);
    if (!t.image || typeof t.image !== 'string') return 'each tab needs an image';
    // deploy reads path.join(imageRoot, t.image): only plain filenames allowed
    if (/[\\/]/.test(t.image) || t.image === '.' || t.image === '..') return `invalid image filename: ${t.image}`;
    if (typeof t.chatBarText !== 'string' || !t.chatBarText.trim()) return 'each tab needs chatBarText';
  }
  if (cfg.tabs.filter((t) => t.isDefault).length !== 1) return 'exactly one tab must be isDefault';
  for (let i = 0; i < cfg.tabLayout.length; i++) {
    const slot = cfg.tabLayout[i];
    const err = validateBounds(slot, cfg.size, `tabLayout[${i}]`);
    if (err) return err;
    if (!isInt(slot.slot) || slot.slot < 0 || slot.slot >= cfg.tabs.length) return `tabLayout[${i}].slot invalid`;
  }
  for (let i = 0; i < cfg.buttonLayout.length; i++) {
    const err = validateBounds(cfg.buttonLayout[i], cfg.size, `buttonLayout[${i}]`);
    if (err) return err;
  }
  if (!cfg.messages || typeof cfg.messages !== 'object') return 'messages is required';
  for (const t of cfg.tabs) {
    const msgs = cfg.messages[t.alias];
    if (!Array.isArray(msgs) || msgs.length !== cfg.buttonLayout.length) return `messages for ${t.alias} must have ${cfg.buttonLayout.length} items`;
    for (const m of msgs) {
      if (typeof m !== 'string' || !m.trim()) return `empty message in ${t.alias}`;
      if (m.length > 300) return `message too long in ${t.alias} (max 300)`;
    }
  }
  return null;
}

module.exports = { validateConfig };
