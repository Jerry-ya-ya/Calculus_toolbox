---
name: calculus-cytoscape-nodes
description: 在 Calculus Toolbox 專案新增或修改 Cytoscape 數學知識節點與關係時使用；限定需求範圍、核對數學邏輯，並允許節點沒有連線。
---

# Calculus Toolbox 節點製作

適用於本專案 `public/data/knowledge.json` 的知識節點與連線。先閱讀 `src/app/math-knowledge.models.ts`、`scripts/validate-subject.mjs` 和相關現有資料，依目前 schema 編輯。Cytoscape 的畫面元素由 JSON 產生。

## 範圍與邏輯

- 只新增或修改使用者要求的節點。不要自行補建前置概念、延伸概念、分類節點或其他輔助節點。發現確實需要額外節點時，先說明理由並取得使用者確認。
- 檢查定義、公式、符號說明和白話解釋是否一致。若需求本身有明確的邏輯矛盾或數學錯誤，指出具體問題與可行修法，先確認再寫入受影響內容。
- 不強迫節點連線。只有來源、目標、方向和關係都能由需求或可靠的數學定義清楚支持時，才新增連線。若不確定是否需要連線，或兩節點的關係、方向、`kind` 不夠明確，就不新增該連線；不為了圖的完整、對稱或版面而補線。單獨存在的節點是可接受的結果。
- 若使用者明確要求某條連線，但其邏輯有矛盾或端點不明，先確認該連線，不要猜測或改接別的節點。其他不受影響、已明確授權的節點工作可繼續。
- 不更動需求無關的既有節點、連線、渲染或版面邏輯。既有資料若有疑點，回報具體位置；不要藉本次新增節點順手重構。

## 資料與驗證

- 節點遵循 `MathKnowledgeNode`：唯一 `id`、`title`、`category`、`definition`、`latex`、`simpleExplanation`、`symbolDefinitions`；`visualization` 僅在已支援且符合需求時使用。
- 連線遵循 `MathKnowledgeEdge`：唯一 `id`、已存在的 `source` 和 `target`、能準確描述關係的 `relation`，以及符合語意的 `kind`（`expansion` 或 `prerequisite`）。方向以 `source` → `target` 表示；參照現有同類關係，但不要照抄其連線數量。
- 編輯後執行 `node scripts/validate-subject.mjs`。檢查新增節點數、ID、必要欄位、數學內容及每一條新增連線；驗證腳本通過不代表數學關係必然正確。
- 回報新增或修改的節點、實際新增的連線，以及因關係不明而保留未連線的節點。若有待確認的邏輯疑點，清楚列出並停止相應部分。
