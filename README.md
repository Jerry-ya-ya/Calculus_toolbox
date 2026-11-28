# 高等微積分工具箱

本專案是一個科目、一個 repository 的範例。可將整個 `calculus-toolbox`
資料夾移到新 repo 的根目錄，獨立開發及發布。它包含知識圖、節點說明、
KaTeX 公式、符號解說與導數切線互動工具。

嵌入的單位是整張工具卡片，包含完整知識圖與下方說明。
點選節點會將其置中，放大到約可看見前後各一層，並更新說明；
再次點選同一節點會回到聚焦前的縮放倍率與位置。
其他節點仍保留在圖上，可拖曳或縮放瀏覽。節點說明預設展開定義、公式與互動工具，也可手動收合。
科目的維護者負責內容、程式與發布，Eden 負責科目入口與嵌入網址。

## 本機開發與發布

需要 Node.js 24 與 npm。在搬走後的新 repo 根目錄執行。

```sh
npm ci
npm start
```

開啟 `http://127.0.0.1:4301/`。一般模式顯示科目標題，
`http://127.0.0.1:4301/?embed=1` 只顯示工具卡片。

```sh
npm run build -- --base-href /your-repository/
npm test
```

發布 `dist/calculus-toolbox/browser`。若以自訂網域根目錄提供網站，
使用 `--base-href /`。內部資料、翻譯與程式資源都使用相對路徑。

GitHub Pages 的 Settings → Pages 請選 **GitHub Actions**，
再手動執行 **Publish subject toolbox**。此資料夾內的
`.github/workflows/pages.yml` 可在搬到新 repo 後直接使用，
會依 Pages 提供的子路徑建置。公開 repo 可以使用免費的 Pages。

## 每個科目的目錄約定

其他科目可以複製這份專案作為起點，各自維護自己的 repo。

```text
.
├── README.md
├── package.json
├── package-lock.json
├── angular.json
├── tsconfig*.json
├── .github/workflows/pages.yml
├── public/
│   ├── subject.json
│   ├── data/knowledge.json
│   └── i18n/{zh-TW,en,ja,ko}.json
├── scripts/
│   └── validate-subject.mjs
└── src/
    ├── index.html
    ├── main.ts
    ├── embed.ts
    ├── styles.css
    └── app/
        ├── math-knowledge.component.{ts,html,css}
        ├── math-knowledge.models.ts
        ├── math-graph-data.service.ts
        ├── math-graph-traversal.service.ts
        ├── math-graph-renderer.service.ts
        ├── math-graph-layout.ts
        └── visualizations/
            └── derivative-visualizer.component.{ts,html,css}
```

- `public/subject.json` 記錄科目身分、說明、語言與嵌入協定版本。
- `public/data/knowledge.json` 是本科目的知識節點與關係資料。
- `public/i18n/` 放介面翻譯，現有內容保留 `mathKnowledge` key。
  節點教材目前直接使用資料檔中的語言。
- `src/app/visualizations/` 放本科目的互動工具與必要樣式。
- 圖形遍歷、版面排列、節點渲染與教材內容分別維護。
  新科目可沿用這些程式，再調整自己的工具。
- `src/embed.ts` 維護嵌入協定。不同科目請保持版本 1 的參數與訊息相容。

複製成線性代數等新科目時，修改 package 名稱、`subject.json`、
`src/index.html` 的標題、各語言的標題、教材 JSON 與互動工具。
Angular 專案名稱與輸出目錄若一併更名，請同步更新發布 workflow。

## 科目資料格式

`subject.json` 的 `schemaVersion` 為 1，`id` 使用穩定的英文小寫與連字號，
例如 `calculus`、`linear-algebra` 或 `probability`。
目前資料入口固定為 `data/knowledge.json`。
`languages` 應對應實際提供的翻譯檔，`defaultLanguage` 必須包含在其中。
若調整支援語言，請同步修改 `src/main.ts` 的語言設定。

`knowledge.json` 使用以下結構。

```json
{
  "version": 1,
  "defaultCenter": "vector",
  "nodes": [
    {
      "id": "vector",
      "title": "向量",
      "category": "definition",
      "definition": "向量空間中的元素。",
      "latex": "v \\in V",
      "simpleExplanation": "用一個節點介紹一個概念。",
      "symbolDefinitions": [
        { "symbol": "V", "latex": "V", "description": "向量空間。" }
      ]
    }
  ],
  "edges": []
}
```

- `version` 是正整數。教材有結構性更新時遞增。
- `defaultCenter` 必須是既有節點的 ID。ID 發布後盡量保持穩定，
  以維持外部節點連結。
- `nodes[].id` 必須唯一。每個節點提供標題、分類、完整定義、
  LaTeX、簡易說明與 `symbolDefinitions`，沒有符號時使用空陣列。
- `category` 現有分類包含 `axiom`、`property`、`definition`、
  `theorem` 等字串。若新增分類，可在 renderer 中補上樣式。
- `edges[]` 每筆包含唯一的 `id`、`source`、`target`、`relation` 與 `kind`。
  `kind: "expansion"` 表示主題展開或概念間的組成關係，畫成無箭頭連線；
  `kind: "prerequisite"` 表示前提概念指向後續概念，畫成箭頭連線。
  端點必須存在，不使用自我連線。
- 教材文字以純文字呈現。公式由 KaTeX 以 `trust: false` 渲染。

`npm run build` 會先執行資料驗證。Eden 暫時打包本科目時，
也會執行同一份驗證。

## 新增互動工具

1. 在 `src/app/visualizations/` 新增 Angular standalone component，
   讓節點切換或元件銷毀時能清除動畫、事件監聽及 observer。
2. 在 `math-knowledge.models.ts` 擴充 `MathVisualizationDefinition` 的
   `type`，並在 `math-knowledge.component.ts` 的 `toggleDetails()`
   加入對應的動態 import 與參數設定。
3. 在 `scripts/validate-subject.mjs` 登記允許的 type 與必要參數。
4. 在教材節點加入 `visualization`，例如現有的
   `{ "type": "derivative-tangent", "caption": "導數與切線" }`。

目前只載入 `derivative-tangent` 元件。增加 type 時需完成上述接線。

## 嵌入協定 v1

入口為網站根頁面，查詢參數如下。

| 參數 | 用途 |
| --- | --- |
| `embed=1` | 隱藏科目大標題，只顯示圖表與說明卡片 |
| `lang=zh-TW` | 介面語言，支援 zh-TW、en、ja、ko |
| `theme=dark` | dark 或 light，預設 dark |
| `node=gradient` | 初始節點 ID，不存在時回到 defaultCenter |
| `parentOrigin=https://example.com` | 接收高度通知的父頁 origin，含協定及必要的 port |

Eden 可以這樣嵌入已發布的科目。請把網址換成實際科目與 Eden 的網址。

```html
<iframe
  src="https://teacher.github.io/calculus/?embed=1&amp;lang=zh-TW&amp;theme=dark&amp;parentOrigin=https%3A%2F%2Feden.example"
  title="高等微積分工具箱"
  sandbox="allow-scripts allow-same-origin"
  style="width:100%;height:900px;border:0"
></iframe>
```

卡片高度改變時，工具透過 `postMessage` 發送以下訊息，
接收目標嚴格指定為 `parentOrigin`。父頁需驗證
`event.source === iframe.contentWindow`、科目網址的 `event.origin`、
訊息 type、版本與合理的有限高度，再更新 iframe 高度。

```json
{ "type": "eden:subject:resize", "version": 1, "height": 1120 }
```

協定只傳遞卡片高度。互動狀態與教材由科目頁面管理。
獨立開啟時可省略 `embed` 與 `parentOrigin`。

若 Eden 使用 CSP，請在 Eden 的 `frame-src` 加入該科目的實際 origin。
GitHub Pages 專案若有相同的 owner，會共用 `owner.github.io` origin。
請只嵌入信任的科目網站。

## 在目前 Eden repo 中的過渡使用

搬走前，先在本資料夾執行 `npm ci`，再於 `Frontend` 執行
`npm start` 或 `npm run build:pages`。Eden 的準備腳本會驗證、
建置並把本科目的產物複製到被 Git 忽略的
`Frontend/public/subjects/calculus/`，用同源 iframe 提供完整功能。

一般 Eden 建置可先執行 `npm run prepare:subject` 再 `npm run build`。
Docker 建置前也需先準備此靜態產物，或改用已發布的科目網址。

搬走並發布新 repo 後，把 Eden 的
`Frontend/src/assets/data/subject-toolbox.json` 的 `url` 改成
`https://管理者.github.io/科目repo/`，保留尾端斜線，再發布 Eden。
此時 Eden 直接使用外部網址，建置流程可移除本科目的安裝步驟，
也能刪除本資料夾與本機產物。
