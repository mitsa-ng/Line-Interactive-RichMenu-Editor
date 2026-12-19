(function () {
  'use strict';

  var RICHMENU_CONFIG = {
    size: { width: 1200, height: 810 },
    tabs: [
      {
        name: '最新消息',
        alias: 'tab-news',
        image: 'assets/default-news.png',
        chatBarText: '最新消息',
        alt: 'LINE 圖文選單預覽：最新消息分頁，含本月優惠、新品上市、活動資訊、會員專屬、常見問題、最新公告六個按鈕'
      },
      {
        name: '服務項目',
        alias: 'tab-services',
        image: 'assets/default-services.png',
        chatBarText: '服務項目',
        alt: 'LINE 圖文選單預覽：服務項目分頁，含服務一覽、預約服務、價目表、售後服務、線上客服、使用教學六個按鈕'
      },
      {
        name: '聯絡我們',
        alias: 'tab-contact',
        image: 'assets/default-contact.png',
        chatBarText: '聯絡我們',
        alt: 'LINE 圖文選單預覽：聯絡我們分頁，含營業時間、門市地址、聯絡電話、官方網站、意見回饋、加入會員六個按鈕'
      }
    ],
    buttonLayout: [
      { x: 0, y: 120, width: 400, height: 345 },
      { x: 400, y: 120, width: 400, height: 345 },
      { x: 800, y: 120, width: 400, height: 345 },
      { x: 0, y: 465, width: 400, height: 345 },
      { x: 400, y: 465, width: 400, height: 345 },
      { x: 800, y: 465, width: 400, height: 345 }
    ],
    messages: {
      'tab-news': ['本月優惠', '新品上市', '活動資訊', '會員專屬', '常見問題', '最新公告'],
      'tab-services': ['服務一覽', '預約服務', '價目表', '售後服務', '線上客服', '使用教學'],
      'tab-contact': ['營業時間', '門市地址', '聯絡電話', '官方網站', '意見回饋', '加入會員']
    }
  };

  var state = {
    activeTab: 'tab-news',
    selectedButtonIndex: 0,
    overlayVisible: true,
    messages: [
      {
        role: 'system',
        text: '已載入預設分頁 tab-news（1200×810）'
      },
      {
        role: 'bot',
        text: '點下方六個選單區塊可直接模擬送出訊息，或點上方三欄切換分頁。'
      }
    ]
  };

  // Theme toggle
  var themeToggle = document.getElementById('theme-toggle');
  var themeLabel = document.getElementById('theme-label');

  function syncThemeUI() {
    var current = document.documentElement.getAttribute('data-theme') || 'light';
    var isDark = current === 'dark';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeLabel.textContent = isDark ? '淺色模式' : '深色模式';
  }

  themeToggle.addEventListener('click', function () {
    var current = document.documentElement.getAttribute('data-theme') || 'light';
    var next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('richmenu-docs-theme', next);
    } catch (e) {}
    syncThemeUI();
  });
  syncThemeUI();

  // Mobile navigation
  var menuToggle = document.getElementById('menu-toggle');
  var mobileNav = document.getElementById('mobile-nav');

  function closeMobileNav() {
    mobileNav.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.textContent = '選單';
  }

  menuToggle.addEventListener('click', function () {
    var open = mobileNav.hidden;
    mobileNav.hidden = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.textContent = open ? '關閉' : '選單';
  });

  mobileNav.addEventListener('click', function (ev) {
    if (ev.target.tagName === 'A') {
      closeMobileNav();
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !mobileNav.hidden) {
      closeMobileNav();
      menuToggle.focus();
    }
  });

  // Live LINE Rich Menu Simulator
  var chatLogEl = document.getElementById('chat-log');
  var aliasMetaEl = document.getElementById('active-alias-meta');
  var inspectorCodeEl = document.getElementById('inspector-code');
  var richmenuStageEl = document.getElementById('richmenu-stage');
  var richmenuImgEl = document.getElementById('richmenu-img');
  var btnHotspotsEl = document.getElementById('btn-hotspots');
  var chatbarValueEl = document.getElementById('chatbar-value');
  var toggleOverlayBtn = document.getElementById('toggle-overlay');
  var clearChatBtn = document.getElementById('clear-chat');
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('.hotspot-tab'));

  function getTabObject(alias) {
    for (var i = 0; i < RICHMENU_CONFIG.tabs.length; i++) {
      if (RICHMENU_CONFIG.tabs[i].alias === alias) {
        return RICHMENU_CONFIG.tabs[i];
      }
    }
    return RICHMENU_CONFIG.tabs[0];
  }

  function renderChatLog() {
    chatLogEl.innerHTML = '';
    if (state.messages.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.textContent = '尚未送出訊息。點擊下方任一圖文選單按鈕，即可在此查看送出的文字與對應座標。';
      chatLogEl.appendChild(empty);
      return;
    }

    state.messages.forEach(function (entry) {
      var row = document.createElement('div');
      row.className = 'msg-row is-' + entry.role;

      if (entry.role === 'system') {
        var chip = document.createElement('span');
        chip.className = 'msg-system-chip';
        chip.textContent = entry.text;
        row.appendChild(chip);
      } else {
        var bubble = document.createElement('div');
        bubble.className = 'msg-bubble';
        bubble.textContent = entry.text;
        row.appendChild(bubble);

        if (entry.meta) {
          var meta = document.createElement('span');
          meta.className = 'msg-meta';
          meta.textContent = entry.meta;
          row.appendChild(meta);
        }
      }
      chatLogEl.appendChild(row);
    });

    chatLogEl.scrollTop = chatLogEl.scrollHeight;
  }

  function updateInspector(alias, index) {
    var labels = RICHMENU_CONFIG.messages[alias] || [];
    var text = labels[index] || '';
    var box = RICHMENU_CONFIG.buttonLayout[index];
    inspectorCodeEl.textContent =
      alias + ' · B' + (index + 1) + '「' + text + '」· x:' + box.x + ' y:' + box.y + ' · ' + box.width + '×' + box.height + ' px';
  }

  function renderButtonsForTab(alias) {
    btnHotspotsEl.innerHTML = '';
    var labels = RICHMENU_CONFIG.messages[alias] || [];

    labels.forEach(function (label, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot hotspot-btn' + (idx === state.selectedButtonIndex ? ' is-selected' : '');
      btn.setAttribute('aria-label', '按鈕 B' + (idx + 1) + '：送出「' + label + '」');

      var tag = document.createElement('span');
      tag.className = 'hotspot-tag';
      tag.textContent = 'B' + (idx + 1) + ' ' + label;
      btn.appendChild(tag);

      btn.addEventListener('click', function () {
        state.selectedButtonIndex = idx;
        var box = RICHMENU_CONFIG.buttonLayout[idx];
        state.messages.push({
          role: 'user',
          text: label,
          meta: 'action: message · B' + (idx + 1) + ' (' + box.x + ',' + box.y + ' ' + box.width + '×' + box.height + ')'
        });
        state.messages.push({
          role: 'bot',
          text: '你說了: ' + label,
          meta: 'src/index.js 範例 Webhook 回覆'
        });
        if (state.messages.length > 14) {
          state.messages = state.messages.slice(-14);
        }
        Array.prototype.slice.call(btnHotspotsEl.querySelectorAll('.hotspot-btn')).forEach(function (el, i) {
          el.classList.toggle('is-selected', i === idx);
        });
        updateInspector(alias, idx);
        renderChatLog();
      });

      btnHotspotsEl.appendChild(btn);
    });
  }

  function switchTab(alias, logSwitch) {
    var tab = getTabObject(alias);
    state.activeTab = tab.alias;
    state.selectedButtonIndex = 0;

    richmenuImgEl.src = tab.image;
    richmenuImgEl.alt = tab.alt;
    aliasMetaEl.textContent = 'alias: ' + tab.alias;
    chatbarValueEl.textContent = tab.chatBarText;

    tabButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === tab.alias;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (logSwitch) {
      state.messages.push({
        role: 'system',
        text: 'richmenuswitch → ' + tab.alias + '（' + tab.name + '）'
      });
      if (state.messages.length > 14) {
        state.messages = state.messages.slice(-14);
      }
      renderChatLog();
    }

    renderButtonsForTab(tab.alias);
    updateInspector(tab.alias, 0);
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-tab');
      if (target !== state.activeTab) {
        switchTab(target, true);
      }
    });
  });

  toggleOverlayBtn.addEventListener('click', function () {
    state.overlayVisible = !state.overlayVisible;
    richmenuStageEl.classList.toggle('show-overlay', state.overlayVisible);
    toggleOverlayBtn.setAttribute('aria-pressed', String(state.overlayVisible));
    toggleOverlayBtn.textContent = state.overlayVisible ? '座標切格：開' : '座標切格：關';
  });

  clearChatBtn.addEventListener('click', function () {
    state.messages = [];
    renderChatLog();
  });

  switchTab('tab-news', false);
  renderChatLog();

  // Workbench Screenshot Tabs
  var viewTabs = [
    { btn: document.getElementById('tab-view-editor'), panel: document.getElementById('panel-editor') },
    { btn: document.getElementById('tab-view-gear'), panel: document.getElementById('panel-gear') }
  ];

  viewTabs.forEach(function (pair) {
    pair.btn.addEventListener('click', function () {
      viewTabs.forEach(function (item) {
        var active = item === pair;
        item.btn.classList.toggle('is-active', active);
        item.btn.setAttribute('aria-selected', String(active));
        item.panel.hidden = !active;
      });
    });
  });

  // Lightbox dialog for real screenshots
  var shotDialog = document.getElementById('shot-dialog');
  var shotDialogImg = document.getElementById('shot-dialog-img');
  var shotDialogTitle = document.getElementById('shot-dialog-title');
  var shotDialogClose = document.getElementById('shot-dialog-close');
  var lastZoomTrigger = null;

  Array.prototype.slice.call(document.querySelectorAll('.shot-zoom-btn')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      lastZoomTrigger = btn;
      shotDialogImg.src = btn.getAttribute('data-zoom-src');
      shotDialogImg.alt = btn.getAttribute('data-zoom-alt');
      shotDialogTitle.textContent = btn.getAttribute('data-zoom-src').indexOf('gear') !== -1
        ? '密鑰設定視窗原圖'
        : '主編輯畫面原圖';
      if (typeof shotDialog.showModal === 'function') {
        shotDialog.showModal();
      }
    });
  });

  function closeShotDialog() {
    if (shotDialog.open) {
      shotDialog.close();
    }
    if (lastZoomTrigger) {
      lastZoomTrigger.focus();
    }
  }

  shotDialogClose.addEventListener('click', closeShotDialog);
  shotDialog.addEventListener('click', function (ev) {
    if (ev.target === shotDialog) {
      closeShotDialog();
    }
  });

  // Copy CLI snippet
  var copyBtn = document.getElementById('copy-cmd-btn');
  var cliSnippet = document.getElementById('cli-snippet');
  var copyFeedback = document.getElementById('copy-feedback');

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  copyBtn.addEventListener('click', function () {
    var text = cliSnippet.textContent.trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        copyFeedback.textContent = '已複製四行啟動指令到剪貼簿。';
      }).catch(function () {
        if (fallbackCopy(text)) {
          copyFeedback.textContent = '已複製四行啟動指令到剪貼簿。';
        } else {
          copyFeedback.textContent = '無法存取剪貼簿，請直接手動選取上方指令複製。';
        }
      });
    } else if (fallbackCopy(text)) {
      copyFeedback.textContent = '已複製四行啟動指令到剪貼簿。';
    } else {
      copyFeedback.textContent = '此瀏覽器不支援自動複製，請直接手動選取上方指令。';
    }
  });

  // Live GitHub Release Checker (explicit loading / success / error states)
  var checkReleaseBtn = document.getElementById('check-release-btn');
  var releaseStatusEl = document.getElementById('release-status');

  checkReleaseBtn.addEventListener('click', function () {
    checkReleaseBtn.disabled = true;
    releaseStatusEl.classList.remove('is-error');
    releaseStatusEl.textContent = '正在向 GitHub API 查詢最新 Release…';

    fetch('https://api.github.com/repos/mitsa-ng/Line-Interactive-RichMenu-Editor/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        var tag = data.tag_name || 'v0.2.1';
        var date = data.published_at ? data.published_at.slice(0, 10) : '';
        var count = Array.isArray(data.assets) ? data.assets.length : 0;
        releaseStatusEl.textContent =
          'GitHub 目前最新版本：' + tag + (date ? '（發布於 ' + date + '，共 ' + count + ' 個下載檔）。' : '。');
      })
      .catch(function (err) {
        releaseStatusEl.classList.add('is-error');
        releaseStatusEl.textContent =
          '無法連線至 GitHub API（' + err.message + '）。目前頁面顯示的是已驗證的 v0.2.1 連結，也可直接前往 GitHub Releases 確認。';
      })
      .finally(function () {
        checkReleaseBtn.disabled = false;
      });
  });
})();
