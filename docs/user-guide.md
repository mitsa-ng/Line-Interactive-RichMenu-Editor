# 使用者設定教學

這份教學帶你從零開始：下載工具、取得 LINE 密鑰、編輯選單、設計圖片，最後部署到你的 LINE 官方帳號。不需要寫程式。

目錄：

1. [下載與啟動](#下載與啟動)
2. [取得 LINE 密鑰](#取得-line-密鑰)
3. [在齒輪設定中填入密鑰](#在齒輪設定中填入密鑰)
4. [編輯分頁與按鈕](#編輯分頁與按鈕)
5. [設計圖片](#設計圖片)
6. [儲存與部署](#儲存與部署)
7. [在手機上確認](#在手機上確認)
8. [常見問題](#常見問題)

---

## 下載與啟動

到 [GitHub Releases](https://github.com/mitsa-ng/Line-Interactive-RichMenu-Editor/releases) 下載最新版本：

- **macOS**：下載 `.dmg`（或 `.app`）。打開 `.dmg` 後把 App 拖到「應用程式」資料夾。
- **Windows**：下載 `.exe`，放在一個你找得到的資料夾（例如「文件」底下新建一個資料夾）。

> 工具會把設定（`richmenu.config.json`）、上傳的圖片和密鑰（`local.settings.json`）存在 App 旁邊的資料夾，建議給它一個專用資料夾，不要直接放在「下載」裡。

### macOS：出現「無法打開，因為它來自未識別的開發者」

這是 macOS 的 Gatekeeper 保護，App 沒有付費簽章時就會出現。

1. 在 Finder 中對 App **按右鍵（或 Control + 點按）→「打開」**。
2. 跳出的視窗再按一次「打開」。
3. 之後就能直接雙擊開啟。

如果右鍵也沒有「打開」按鈕：到「系統設定 → 隱私權與安全性」，往下捲動找到被擋下的 App，按「強制打開」（或「仍要打開」）。

### Windows：出現「Windows 已保護您的電腦」

這是 SmartScreen 對沒有簽章程式的提醒。

1. 在藍色視窗中按 **「其他資訊」**。
2. 按 **「仍要執行」**。

### 進階：從原始碼執行

有安裝 Node.js 的話，也可以下載原始碼後執行：

```bash
npm install
npm run gui
```

再用瀏覽器打開 <http://localhost:3100>。

工具只在本機（`127.0.0.1`）監聽，同一個網路裡的其他電腦連不到，密鑰不會外流到區網。

---

## 取得 LINE 密鑰

工具需要兩組密鑰才能替你的官方帳號部署選單：

| 名稱 | 用途 | 位置 |
| --- | --- | --- |
| Channel access token（長期） | 部署選單時用來呼叫 LINE API，**必填** | LINE Developers Console →「Messaging API」分頁 |
| Channel secret | 頻道密鑰，建議一併填入保存 | LINE Developers Console →「Basic settings」分頁 |

> 自 2024 年 9 月起，**無法再直接從 LINE Developers Console 建立 Messaging API channel**。現在的流程是：先建立 LINE 官方帳號，再到 LINE Official Account Manager 啟用 Messaging API，系統會自動建立 channel。
> 官方說明（英文）：<https://developers.line.biz/en/docs/messaging-api/getting-started/>

### 步驟 1：建立 LINE 官方帳號（已經有官方帳號可跳過）

1. 到 [LINE Business ID 註冊頁](https://account.line.biz/signup?redirectUri=https://entry.line.biz/form/entry/unverified)，用 LINE 帳號或電子郵件註冊。
2. 註冊完成後會出現官方帳號的申請表單，填完必填欄位送出，官方帳號就建立了。
3. 到 [LINE Official Account Manager](https://manager.line.biz/) 確認看得到剛建立的帳號。

### 步驟 2：啟用 Messaging API（同時建立 Provider 與 channel）

1. 在 [LINE Official Account Manager](https://manager.line.biz/) 選擇你的官方帳號。
2. 點右上角 **「設定」**，左側選單選 **「Messaging API」**，按 **「啟用 Messaging API」**。
3. 如果這個 LINE 帳號從沒用過 LINE Developers Console，會先要你填姓名和電子郵件，建立開發者帳號。
4. 接著選擇 **Provider（服務提供者）**：
   - 第一次使用就選「建立新的 Provider」，名稱填公司或品牌名稱即可。
   - **Provider 選定之後無法更改或解除**，請確認再按下一步。
   - 要選既有的 Provider，你的帳號必須是該 Provider 的 Admin。
5. 完成後，Messaging API channel 就建立好了。

### 步驟 3：到 LINE Developers Console 取得密鑰

1. 用**同一個帳號**登入 [LINE Developers Console](https://developers.line.biz/console/)。
2. 點進剛才選的 Provider，再點進和官方帳號同名的 channel。
3. **Channel secret**：在 **「Basic settings」** 分頁往下找「Channel secret」，複製那串值。
4. **Channel access token**：切到 **「Messaging API」** 分頁，捲到最下方「Channel access token (long-lived)」，按 **「Issue」** 發行，然後複製。
   - 長期 token 沒有到期日。重新發行（Reissue）會讓舊的 token 失效，之後要記得回到工具更新。

> 這兩組值等同官方帳號的鑰匙，**不要貼到聊天群組、Email 或截圖分享**。如果懷疑外流，到 Console 重新發行即可讓舊值失效。
> 參考：<https://developers.line.biz/en/docs/basics/channel-access-token/>

---

## 在齒輪設定中填入密鑰

![齒輪設定對話框](assets/guide-gear.png)

1. 打開工具，點右上角的 **齒輪圖示（⚙）**。
   - 齒輪上有一個**小圓點**，代表還沒設定 Channel access token。
2. 在對話框貼上 **Channel access token** 和 **Channel secret**。
3. 按儲存。小圓點消失就代表 token 已設定。

密鑰會存在 App 旁邊的 `local.settings.json`，只留在你的電腦上。這個檔案已被 git 忽略，不會被提交到版本庫。換電腦時要重新填一次。

---

## 編輯分頁與按鈕

![主編輯畫面](assets/guide-editor.png)

### 預設選單長什麼樣

第一次打開時，工具已經準備好一個範例選單：

- 畫布 **1200 × 810**。
- 最上方是分頁列，有 3 個分頁：**最新消息 / 服務項目 / 聯絡我們**，點分頁會切換到該分頁的選單。
- 每個分頁下方有 **6 個按鈕**，使用者點按鈕時，會以使用者的名義送出一段文字訊息到聊天室（你可以搭配官方帳號的自動回應，針對這段文字回覆內容）。

### 分頁設定

在左側選一個分頁後，可以修改：

| 欄位 | 說明 |
| --- | --- |
| 分頁名稱 | 顯示在編輯器和模板上的名稱。 |
| Alias | 分頁的代號，切換分頁時用。只能用**小寫英文、數字、連字號（-）**，每個分頁不可重複，長度 32 字以內。例：`news`、`service`、`contact`。 |
| 聊天室選單文字 | 聊天室底部選單列顯示的文字（LINE 限制 14 字以內）。 |
| 設為預設分頁 | 使用者第一次看到的分頁。**必須剛好一個分頁**勾選。 |
| 圖片 | 這個分頁的選單圖片，見下一節。 |

用「新增分頁 / 刪除分頁」調整分頁數量（1～6 個）。

### 按鈕訊息

在中間的預覽點一個按鈕（或在右側清單選），輸入該按鈕要送出的文字（不可空白，300 字以內）。每個分頁的按鈕各自有自己的訊息。

### 版面配置

| 設定 | 說明 |
| --- | --- |
| 畫布尺寸 | 可選 1200 × 810（全尺寸）、1200 × 405（半尺寸）、2500 × 1686（大型）或自訂。寬 800～2500、高 250～1686，且寬 ÷ 高需 ≥ 1.45（LINE 規定）。 |
| 上方分頁列高度 | 分頁列佔用的高度。 |
| 內容欄數 / 列數 | 按鈕排成幾欄幾列，最多 20 個按鈕。 |
| 套用格線 | 依上面的數值重新平均切分分頁列和按鈕區。**改了尺寸、欄列數或分頁數之後要按一次。** |
| 按鈕位置 | 選一個按鈕後，可個別調整 X、Y、寬、高（整數像素），按「套用按鈕位置」。 |

> 改了版面之後，記得重新下載模板、重做圖片，否則圖片上的按鈕位置會和實際可點區域對不上。

---

## 設計圖片

每個分頁都需要一張圖片，圖片上畫出分頁列和按鈕的樣子；使用者看到的就是這張圖，點的位置則依版面配置決定。

### 1. 下載模板

1. 先在左側選好分頁。
2. 按 **「下載設計模板（目前分頁）」**，會下載一張和畫布同尺寸的 PNG（例如 `richmenu-template-news-1200x810.png`）。
3. 模板上有：
   - 上方分頁列，**目前分頁會以深色標示**；
   - 每個按鈕的區域與編號（按鈕 1、按鈕 2…）、目前的訊息文字和尺寸。

每個分頁都要各下載一次，因為各分頁圖片的「目前分頁」標示不同。

### 2. 設計

用 Canva、Photoshop、Figma 等工具開啟模板當底圖，照著區域放上文字、圖示，然後輸出：

| 限制 | 要求 |
| --- | --- |
| 格式 | **PNG 或 JPEG** |
| 檔案大小 | **1 MB 以內** |
| 尺寸 | **和畫布完全相同**（預設 1200 × 810 像素） |

小技巧：

- Canva 自訂尺寸請直接輸入像素寬高，不要用公分。
- 檔案超過 1 MB 時，改輸出 JPEG 或用壓縮工具（例如 TinyPNG）壓縮。
- 分頁列的文字和位置要和模板一致，否則使用者點到的分頁會和看到的不同。

### 3. 上傳

1. 選好分頁，按 **「選擇圖片…」**，選剛做好的檔案。
2. 圖片會複製到工具資料夾，預覽會更新。
3. 如果尺寸和畫布不符，會跳出提示；這時可以先換圖，否則部署時會被拒絕。

---

## 儲存與部署

1. 按 **「儲存設定」**。如果有欄位錯誤（例如 Alias 格式不對、訊息空白），會在欄位旁顯示，修正後再存。
2. 按 **「部署到 LINE」**。
   - **有未儲存的變更時無法部署**，請先儲存。
   - 會跳出確認視窗，按確認後開始部署。
3. 部署流程：
   1. 先檢查每個分頁的圖片（格式、大小、尺寸）。
   2. **先建立新的選單**、上傳圖片、設定 Alias 和預設分頁。中途失敗會刪掉這次新建的選單，原本的選單保留不動。
   3. 新選單都上線後，**才刪除這個頻道上原有的所有圖文選單與 Alias**——包含不是用本工具建立的（例如別的工程師用 API 建的）。
4. 下方記錄區會顯示每一步的結果，看到「部署完成」就成功了。

> 注意：在 LINE Official Account Manager 後台「圖文選單」做的選單，和用 API 部署的選單分開管理，本工具不會刪除後台做的選單。但 API 設定的預設選單**顯示優先順序較高**，部署後使用者會看到本工具的選單。如果之後想改回用後台的選單，需要先把 API 部署的選單移除。

---

## 在手機上確認

1. **加好友**：在 LINE Developers Console 的「Messaging API」分頁有官方帳號的 QR code，用手機 LINE 掃描加入好友（已是好友可跳過）。
2. **打開聊天室**：進入和官方帳號的聊天室，下方應該會出現圖文選單，選單列文字就是你設定的「聊天室選單文字」。
   - 預設選單的變更要**重新進入聊天室**才會生效，最多可能要等 1 分鐘。仍沒更新的話，把 LINE 完全關閉後重開。
3. **切換分頁**：點上方分頁列，確認會切換到對應分頁的圖片。
4. **點按鈕**：點每個按鈕，確認聊天室送出了正確的文字。

---

## 常見問題

### 錯誤訊息對照

| 看到的訊息 | 原因 | 解法 |
| --- | --- | --- |
| `Missing CHANNEL_ACCESS_TOKEN` | 還沒設定 Channel access token。 | 點右上角齒輪（⚙）填入 token 並儲存，見[在齒輪設定中填入密鑰](#在齒輪設定中填入密鑰)。 |
| `圖片尺寸不符: xxx.png 為 W×H，設定要求 1200x810` | 圖片尺寸和畫布不同。 | 用模板重新輸出正確尺寸，或調整畫布尺寸後按「套用格線」再重做圖片。 |
| `圖片檔案過大` / `圖片超過 1 MB（LINE 上限）` | 檔案超過 1 MB。 | 改存 JPEG 或壓縮後重新上傳。 |
| `圖片格式不支援` / `只接受 PNG 或 JPEG 圖片` | 選了 WebP、GIF、HEIC 等格式。 | 轉成 PNG 或 JPEG。 |
| `找不到圖片: xxx.png` | 設定指向的圖片檔不在工具資料夾。 | 用「選擇圖片…」重新上傳。 |
| `Alias 只能使用小寫英文、數字與連字號（-）` / `invalid alias` | Alias 有大寫、中文、空白或底線等字元。 | 改成例如 `news`、`contact-us`。 |
| `Alias「xxx」與其他分頁重複` / `duplicate alias` | 兩個分頁用了同一個 Alias。 | 每個分頁取不同的 Alias。 |
| `exactly one tab must be isDefault` | 沒有或有多個分頁勾選「設為預設分頁」。 | 只勾選一個。 |
| 部署失敗，訊息含 `401` | Token 錯誤、已被重新發行或已撤銷。 | 到 LINE Developers Console「Messaging API」分頁重新發行長期 token，貼回齒輪設定。注意複製時不要多帶空白或少複製字元。 |
| 部署失敗，記錄顯示建立 Rich Menu 時出錯，且頻道已有很多選單 | 一個官方帳號最多只能用 API 建立 **1000 個**圖文選單，已達上限。 | 通常只發生在其他程式大量建立選單的頻道。需先用 API 刪除部分選單（本工具部署成功後會清掉舊選單，但建立新選單時已達上限就無法開始）。 |
| `有未儲存的變更，請先儲存設定再部署` | 修改後還沒儲存。 | 先按「儲存設定」。 |
| `無法連線到本機伺服器` | 工具的本機伺服器已關閉。 | 重新開啟 App（或重新執行 `npm run gui`）。 |

### 部署後手機上看不到選單？

- 確認記錄區最後有「部署完成」。
- 確認你已加官方帳號好友，並重新進入聊天室（最多等 1 分鐘）。
- 個別使用者如果被其他程式綁定了專屬選單（per-user rich menu），會優先顯示那個選單。

### 部署會影響別人做的選單嗎？

會。部署成功後，這個頻道上**所有**用 API 建立的圖文選單和 Alias 都會被刪除，只留下這次部署的（在 LINE Official Account Manager 後台做的選單不受影響）。如果同一個官方帳號還有其他系統在管理選單，請先和對方確認。

### 換電腦要怎麼搬？

把 App 旁邊的 `richmenu.config.json` 和圖片檔一起複製過去。`local.settings.json`（密鑰）可以不搬，到新電腦再用齒輪設定填一次比較安全。

---

參考的官方文件：

- Messaging API 入門（建立官方帳號、啟用 Messaging API）：<https://developers.line.biz/en/docs/messaging-api/getting-started/>
- Channel access token：<https://developers.line.biz/en/docs/basics/channel-access-token/>
- 建立機器人（加好友 QR code 位置）：<https://developers.line.biz/en/docs/messaging-api/building-bot/>
- 圖文選單概觀（顯示優先順序、生效時間）：<https://developers.line.biz/en/docs/messaging-api/rich-menus-overview/>
- Messaging API reference（圖片規格、1000 個選單上限、Alias 規則）：<https://developers.line.biz/en/reference/messaging-api/>
