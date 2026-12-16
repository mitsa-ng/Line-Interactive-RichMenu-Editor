const line = require('@line/bot-sdk');
const fs = require('fs');
const path = require('path');
const { imageInfo } = require('./image-info');
// never in packaged builds: pkg would bundle the developer's .env into the binary
if (!process.pkg) require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const ROOT = path.join(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'richmenu.config.json');
const SETTINGS_PATH = path.join(ROOT, 'local.settings.json');

function loadLocalSettings() {
  try {
    if (!fs.existsSync(SETTINGS_PATH)) return {};
    const data = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'));
    const out = {};
    for (const k of ['CHANNEL_ACCESS_TOKEN', 'CHANNEL_SECRET']) {
      if (typeof data[k] === 'string' && data[k].trim()) out[k] = data[k].trim();
    }
    return out;
  } catch {
    return {};
  }
}

function applyLocalSettings() {
  const local = loadLocalSettings();
  for (const [k, v] of Object.entries(local)) {
    if (!process.env[k]) process.env[k] = v;
  }
}

if (!process.pkg) applyLocalSettings(); // packaged: gui-server reads settings from the runtime folder

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

function getClients() {
  const config = {
    channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
  };
  return {
    client: new line.messagingApi.MessagingApiClient(config),
    blobClient: new line.messagingApi.MessagingApiBlobClient(config),
  };
}

function buildRichMenuObject(tabAlias, cfg) {
  const conf = cfg || loadConfig();
  const tab = conf.tabs.find((t) => t.alias === tabAlias);
  if (!tab) throw new Error(`Unknown tab alias: ${tabAlias}`);
  const messages = conf.messages[tabAlias];
  if (!messages || messages.length !== conf.buttonLayout.length) {
    throw new Error(`Messages for ${tabAlias} must have ${conf.buttonLayout.length} items`);
  }

  const areas = [];

  for (let i = 0; i < conf.tabLayout.length; i++) {
    const slot = conf.tabLayout[i];
    const target = conf.tabs[slot.slot];
    if (!target) continue;
    areas.push({
      bounds: { x: slot.x, y: slot.y, width: slot.width, height: slot.height },
      action: {
        type: 'richmenuswitch',
        richMenuAliasId: target.alias,
        data: `action=switch-to-${target.alias}`,
      },
    });
  }

  for (let i = 0; i < conf.buttonLayout.length; i++) {
    const btn = conf.buttonLayout[i];
    areas.push({
      bounds: { x: btn.x, y: btn.y, width: btn.width, height: btn.height },
      action: {
        type: 'message',
        text: messages[i],
      },
    });
  }

  return {
    size: conf.size,
    selected: true,
    name: tab.name,
    chatBarText: tab.chatBarText || tab.name,
    areas,
  };
}

async function deleteExistingRichMenus(clients, logger = console) {
  const { client } = clients || getClients();
  const aliasList = await client.getRichMenuAliasList();
  const aliases = aliasList.aliases || [];
  for (const a of aliases) {
    logger.log(`🗑️  刪除 Alias: ${a.richMenuAliasId}`);
    try {
      await client.deleteRichMenuAlias(a.richMenuAliasId);
      logger.log(`   ✅ 已刪除`);
    } catch (e) {
      logger.log(`   ⚠️  刪除失敗: ${e.message}`);
    }
  }

  const list = await client.getRichMenuList();
  const menus = list.richmenus || [];
  for (const rm of menus) {
    logger.log(`🗑️  刪除 Rich Menu: ${rm.richMenuId}`);
    try {
      await client.deleteRichMenu(rm.richMenuId);
      logger.log(`   ✅ 已刪除`);
    } catch (e) {
      logger.log(`   ⚠️  刪除失敗: ${e.message}`);
    }
  }
}

const IMAGE_MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const MAX_IMAGE_BYTES = 1024 * 1024;

// Check every tab's image and body before touching the channel.
async function prepareTabs(cfg, imageRoot) {
  const prepared = [];
  for (const menu of cfg.tabs) {
    const candidates = [path.join(imageRoot, menu.image), path.join(ROOT, menu.image)];
    const imagePath = candidates.find((p) => fs.existsSync(p));
    if (!imagePath) throw new Error(`找不到圖片: ${menu.image}`);

    const type = IMAGE_MIME[path.extname(imagePath).toLowerCase()];
    if (!type) throw new Error(`圖片格式不支援: ${menu.image}（LINE 只接受 PNG 或 JPEG）`);

    const bytes = fs.statSync(imagePath).size;
    if (bytes > MAX_IMAGE_BYTES) {
      throw new Error(`圖片檔案過大: ${menu.image} 為 ${(bytes / 1024 / 1024).toFixed(2)} MB，LINE 上限為 1 MB`);
    }

    const info = imageInfo(fs.readFileSync(imagePath));
    if (!info) throw new Error(`無法讀取圖片內容: ${menu.image}（需為 PNG 或 JPEG）`);
    const { width, height } = info;
    if (width !== cfg.size.width || height !== cfg.size.height) {
      throw new Error(`圖片尺寸不符: ${menu.image} 為 ${width}x${height}，設定要求 ${cfg.size.width}x${cfg.size.height}`);
    }

    prepared.push({ menu, imagePath, type, body: buildRichMenuObject(menu.alias, cfg) });
  }
  return prepared;
}

async function createRichMenus(options = {}) {
  const cfg = options.config || loadConfig();
  const clients = options.clients || getClients();
  const { client, blobClient } = clients;
  const logger = options.logger || console;
  const imageRoot = options.imageRoot || ROOT;

  const prepared = await prepareTabs(cfg, imageRoot);
  const oldAliases = (await client.getRichMenuAliasList()).aliases || [];

  const createdMenus = [];
  try {
    for (const { menu, imagePath, type, body } of prepared) {
      logger.log(`📦 建立 Rich Menu: ${menu.name}...`);
      const res = await client.createRichMenu(body);
      const richMenuId = res.richMenuId;
      createdMenus.push({ ...menu, id: richMenuId });
      logger.log(`   ✅ ID: ${richMenuId}`);

      logger.log(`🖼️  上傳圖片: ${menu.image}...`);
      const blob = new Blob([fs.readFileSync(imagePath)], { type });
      await blobClient.setRichMenuImage(richMenuId, blob);
      logger.log(`   ✅ 圖片上傳完成`);
    }
  } catch (err) {
    logger.log(`❌ 建立失敗，回復：刪除本次新建的 Rich Menu，原有選單保留`);
    for (const menu of createdMenus) {
      try {
        await client.deleteRichMenu(menu.id);
        logger.log(`   🗑️  已刪除 ${menu.id}`);
      } catch (e) {
        logger.log(`   ⚠️  刪除 ${menu.id} 失敗: ${e.message}`);
      }
    }
    throw err;
  }

  const existingAliasIds = new Set(oldAliases.map((a) => a.richMenuAliasId));
  for (const menu of createdMenus) {
    logger.log(`🔗 設定 Alias: ${menu.alias} → ${menu.id}`);
    if (existingAliasIds.has(menu.alias)) {
      await client.updateRichMenuAlias(menu.alias, { richMenuId: menu.id });
    } else {
      await client.createRichMenuAlias({ richMenuAliasId: menu.alias, richMenuId: menu.id });
    }
    logger.log(`   ✅ Alias 設定完成`);
  }

  for (const menu of createdMenus) {
    if (menu.isDefault) {
      logger.log(`⭐ 設為預設: ${menu.name} (${menu.id})`);
      await client.setDefaultRichMenu(menu.id);
      logger.log(`   ✅ 已設為預設選單`);
    }
  }

  // New menus are live; now it is safe to clean up the old ones.
  const newAliasIds = new Set(createdMenus.map((m) => m.alias));
  for (const a of oldAliases) {
    if (newAliasIds.has(a.richMenuAliasId)) continue;
    logger.log(`🗑️  刪除舊 Alias: ${a.richMenuAliasId}`);
    try {
      await client.deleteRichMenuAlias(a.richMenuAliasId);
    } catch (e) {
      logger.log(`   ⚠️  刪除失敗: ${e.message}`);
    }
  }
  const newIds = new Set(createdMenus.map((m) => m.id));
  const currentMenus = (await client.getRichMenuList()).richmenus || [];
  for (const rm of currentMenus) {
    if (newIds.has(rm.richMenuId)) continue;
    logger.log(`🗑️  刪除舊 Rich Menu: ${rm.richMenuId}`);
    try {
      await client.deleteRichMenu(rm.richMenuId);
    } catch (e) {
      logger.log(`   ⚠️  刪除失敗: ${e.message}`);
    }
  }

  logger.log('\n🎉 所有 Rich Menu 建立完成！');
  return createdMenus;
}

module.exports = { loadConfig, buildRichMenuObject, createRichMenus, deleteExistingRichMenus, CONFIG_PATH, ROOT };

if (require.main === module) {
  createRichMenus().catch((err) => {
    console.error('❌ 錯誤:', err);
    process.exit(1);
  });
}
