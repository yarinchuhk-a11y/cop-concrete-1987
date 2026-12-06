# 專案交接說明 / Project Handoff Guide

本文件協助團隊同事喺任何電腦（公司 Windows / Mac）快速上手、使用同繼續開發 **CoP Concrete 1987（SLS 容許應力／荷載係數法）香港鋼筋混凝土結構設計系統**。

---

## 1. 重要連結 / Key Links

| 項目 | 網址 |
| :--- | :--- |
| **線上網頁 App（CoP Concrete 1987 — SLS）** | https://yarinchuhk-a11y.github.io/cop-concrete-1987/ |
| **GitHub 程式碼庫 (Repository)** | https://github.com/yarinchuhk-a11y/cop-concrete-1987 |
| **姊妹系統（CoP Concrete 2013 — ULS）** | https://yarinchuhk-a11y.github.io/cop-concrete-2013/ |
| **姊妹系統（CoP Steel 2011 鋼結構）** | https://yarinchuhk-a11y.github.io/cop-steel-2011/ |

---

## 2. 喺公司電腦用 Antigravity 繼續開發 / Local Setup & Workflow

1. **Clone 專案落公司電腦**：
   ```bash
   git clone https://github.com/yarinchuhk-a11y/cop-concrete-1987.git
   cd cop-concrete-1987
   ```
2. **喺 Antigravity 打開 `cop-concrete-1987` 做 Active Project**  
   Antigravity 會自動讀取根目錄嘅 **`AGENTS.md`**，即時掌握香港屋宇署 1987 年《混凝土結構作業守則》**SLS 工作荷載容許應力／荷載係數法**（表 3.1、3.2、3.3、3.9、Cl. 3.1.6、Cl. 3.28、Cl. 3.7.6）及 7 大模組檔案結構。
3. **本機預覽（零編譯、免安裝 Node）**：
   ```bash
   python3 -m http.server 8767
   ```
   瀏覽器打開 `http://127.0.0.1:8767/`。
4. **修改後執行自動化驗算測試（macOS）**：
   ```bash
   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_concrete_1987.mjs
   ```
   確保全部 **215 項測試**（規範表值、7 大引擎、SVG 無 `NaN` 檢核、i18n 雙語一致性、Excel `.xlsx` 匯出）100% 通過。
5. **推上 GitHub（自動更新線上 GitHub Pages）**：
   ```bash
   git pull origin main
   git add -A
   git commit -m "Update: 描述修改內容"
   git push origin main
   ```

---

## 3. 現有 7 大設計模組（HKBD CoP Concrete 1987 — 100% SLS Working Loads）

全系統採用 **未乘分項係數嘅工作荷載（SLS: $1.0 G_k + 1.0 Q_k$）**、**表 3.1 混凝土容許應力（C20–C45）**、**表 3.2 鋼筋容許應力（T460 / R250）** 及 **Cl. 3.1.6 風荷載 +25% 容許應力加成（鋼筋受拉上限 250 MPa）**：

1. **梁 (RC Beam — `Cl. 3.1.3`, `Cl. 3.2.4`, `Cl. 3.28`)**：矩形梁／T 形翼緣梁、荷載係數法單雙筋自動判別（$M_{r,c} = 0.25\,p_{cb}\,b\,d^2$，並附彈性模量比 $m=15$ 參考值）、全剪力抗剪箍筋規則（$v > p_v$ 時箍筋承擔 100% 工作剪力，上限 $4 p_v$）、**Cl. 3.28 抗扭及剪扭複合驗算**（$v + v_t \le 3.5 p_v$）、表 3.3 跨高比 $L/h$（20/25/10）及表 3.1 黏結錨固（變形高強筋 +40%）。
2. **樓板 (RC Slab — `Tables 3.1–3.3`, `Table 3.15`)**：未乘係數均佈荷載 $w = 1.0 G_k + 1.0 Q_k$、雙向約束板表 3.15 全 9 種邊界工況及單向簡支／連續／懸臂板、荷載係數法抗彎、無箍筋工作剪力 $v \le p_v$ 及表 3.3 跨高比 $l_x/h$（35/40、30/35/12）。
3. **柱 (RC Column — `Cl. 3.3`, `Table 3.9`)**：短柱軸壓容許承載力 $P_0 = p_{cc}(A_c - A_{sc}) + p_{sc}A_{sc}$、**表 3.9 長柱折減係數 $C_r$**（$\lambda = 15 \to 1.00$ 至 $\lambda = 57 \to 0.00$）、雙軸 25 點工作荷載 $N\text{–}M$ 相關曲線（含互動式 SVG 圖表，圖上點採用雙向等效彎矩 $M_{eq}$）、工作抗剪（$v \le p_v / 4 p_v$）及 0.8%–6.0% 配筋構造。
4. **剪力牆／承重牆 (RC Wall — `Cl. 3.4`, `Table 3.9`)**：表 3.9 長牆折減係數 $C_r$、平面內及平面外工作荷載 $N\text{–}M$ 曲線、平面內水平工作抗剪（$v \le p_v / 4 p_v$）及豎向（0.40%–4.00%）／水平（T460 0.25% 或 R250 0.30%）構造驗算。
5. **沖切剪力 (Punching Shear — `Cl. 3.7.6`)**：無梁樓板中柱／邊柱／角柱（矩形及圓柱）、**$h/2$ 臨界周界 $u_1$**、柱面剪應力 $v_0 \le 4 p_v$、臨界周界 $v_1 \le p_v$（配置全剪力抗沖切箍筋時可達 $2 p_v$）及 $0.5h$ 外圈檢核。
6. **獨立基礎 (Pad Footing — 100% SLS)**：支援同心與偏心柱位（$\gamma_c = 24.0\,\text{kN/m}^3$、$\gamma_s = 19.0\,\text{kN/m}^3$）、純工作荷載四角地基承載力與零拉力驗算、四邊柱面荷載係數法抗彎、$1.0d$ 單向抗剪、邊界截斷 $h/2$ 沖切及表 3.1 錨固檢核。
7. **樓梯設計 (RC Staircase — 100% SLS)**：斜板等效水平恒載與活載（$1.0 G_k + 1.0 Q_k$，$\gamma_c = 24.0\,\text{kN/m}^3$）、三段式靜力平衡分析、腰板抗彎與抗剪、表 3.3 跨高比 $L_{\text{eff}}/h_w$（30/35，梯段佔跨度 $\ge 60\%$ 享 **+15%** 加成）。

---

## 4. 匯出 Excel (.xlsx) 與報審列印功能 / Excel Export & Reporting

- **一鍵匯出原生 `.xlsx` 計算書**（[exportExcel.js](js/exportExcel.js)，零外部套件依賴）：
  - **100% 實時 Excel 公式**：只有藍色底色嘅「輸入格」為常數，所有中間計算步、表 3.1/3.2/3.9 查表公式、應力比 (UR) 及 `PASS/FAIL` 狀態全部採用實時 Excel 公式。
  - **柱及剪力牆自動附雙工作表**：Sheet 1 為詳細逐步計算書，Sheet 2 為 **雙 25 點實時工作荷載 $N\text{–}M$ 相關曲線工作表**（修改輸入即可自動重算整條曲線與 UR）。
- **HKBD 報審級 A4 列印 / PDF** + **中英文雙語即時切換（EN / 繁體中文）** + **23 組香港常見結構預設工況**。

---

## 5. 檔案結構與核心規範鐵律 / File Map & Invariants

| 檔案 | 用途 |
| :--- | :--- |
| `index.html`, `styles.css` | 頂部導覽、暖古銅主題 UI、A4 列印樣式 |
| `js/rebar.js` | 表 3.1（C20–C45）、表 3.2（T460/R250）、表 3.3、表 3.9 $C_r$、Cl. 3.1.6 風載 +25%、荷載係數法抗彎核心 |
| `js/*Engine.js` (7 份) | 7 大結構模組 SLS 計算引擎與逐步公式計算書 |
| `js/rcSvg.js` | 參數化 CAD 截面圖、$h/2$ 沖切平面圖與工作荷載 $N\text{–}M$ 曲線圖 |
| `js/exportExcel.js` | 原生 OOXML `.xlsx` 全公式計算書產生器（覆蓋全 7 模組） |
| `js/app.js`, `js/i18n.js` | 互動控制器、23 組預設工況與 EN/繁中字典 |
| `verify_concrete_1987.mjs` | 215 項自動化回歸驗算腳本（規範數值、引擎、SVG 無 `NaN`、Excel 結構） |

> **切勿回歸（Do Not Regress）**：CoP Concrete 1987 為 **SLS 容許應力／荷載係數法**，切勿混入 BS 8110 / CoP 2013 的 ULS 係數（`1.4Gk + 1.6Qk`、`0.87fy`、`K'=0.156` 或 `1.5d` 沖切周界）。
