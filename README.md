![Line 互動式選單編輯器](docs/assets/banner.png)

# Line 互動式選單編輯器

視覺化編輯 LINE 圖文選單（Rich Menu）的桌面工具：可設定分頁、按鈕訊息、版面配置與密鑰，並一鍵部署到 LINE。

## 使用者設定教學

第一次使用請看 [使用者設定教學](docs/user-guide.md)：從下載、[取得 LINE 密鑰](docs/user-guide.md#取得-line-密鑰)、設計圖片到部署與手機確認，一步步說明。

## 介面預覽

![使用者介面截圖](docs/assets/ui-screenshot.png)

## 功能

- 圖形化編輯 Rich Menu：分頁、按鈕文字、圖片、預設分頁
- 自訂版面配置：畫布尺寸、欄列數、按鈕座標/尺寸
- 密鑰設定：在 GUI 輸入 `CHANNEL_ACCESS_TOKEN` / `CHANNEL_SECRET`（儲存於本機 `local.settings.json`，不寫入 `.env`）
- 一鍵部署：建立/上傳 Rich Menu 到 LINE
- 打包版本：macOS `.app`（內建視窗）/ Windows `.exe`

## 下載

可到 [Releases](https://github.com/mitsa-ng/Line-Interactive-RichMenu-Editor/releases) 下載打包檔。

## 本機開發執行

```bash
npm install
npm run gui
# http://localhost:3100
```

## 打包

```bash
npm run build:standalone
```

## 專案檔案

- `richmenu.config.json`：選單設定
- `local.settings.json`：本機密鑰（已 gitignore，不提交）
- `.env`：可選本機環境變數（已 gitignore，不提交）
- `public/index.html`：GUI 介面
- `src/gui-server.js`：GUI 本機伺服器/API
- `src/richmenu.js`：LINE Rich Menu 部署腳本
