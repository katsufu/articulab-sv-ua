# ArticuLab — Rive ボーン＆State Machine 設計図（Blueprint）

本ドキュメントは、ArticuLab の 2D スプライン制約リグ（`src/engine/vocalTractRig.ts`）と同等の調音パラメータ（`ArticulatoryState`）で駆動できる **Rive（`.riv`）差し替え版リグ** の設計図です。

---

## 1. 実解剖 SVG＋スプライン制約リグ vs Rive の比較と判断基準

ステップ 1〜2 の実証を踏まえた、両方式の現実的なトレードオフは以下の通りです。

| 評価軸 | 現行方式（実解剖 SVG ＋ Catmull-Rom 制約リグ） | Rive 方式（ボーン＆メッシュ変形 ＋ State Machine） |
| :--- | :--- | :--- |
| **視覚的リッチさ・有機的質感** | 高い（医学図解風の明快さ・滑らかな曲線） | **最高**（メッシュ伸縮・肉厚グラデーション・手付け VFX が映える） |
| **口蓋非貫通の厳密性** | **数学的に 0.00px を完全保証**（壁面 $P(s)$ クランプ） | Blend State 合成時に微細な貫通が起きやすいため、**Rive 側の Constraint または JS 事前クランプ**が必須 |
| **任意 2 音素のゴースト重ね合わせ** | **極めて容易**（同一 SVG 内に破線パス 1 本重ねるだけ） | やや煩雑（2 つ目の半透明 Artboard インスタンスを同期描画する必要あり） |
| **音素データ拡張・Git 管理** | すべて TypeScript/JSON で差分管理・自動テスト可能 | `.riv` バイナリ資産となるため Rive エディタ上でのメンテが必要 |
| **静的配信（GitHub Pages）** | 追加ランタイム 0 KB | `@rive-app/react-canvas` + `.riv`（約 100〜300 KB、完全静的動作可） |

### 推奨の使い分け戦略
* **学習ツールとしての厳密さ・ゴースト比較・検証性を優先する場合**：現行の **SVG＋スプライン制約リグ** をそのまま本採用（既に `0.00px` 非貫通と WebMAUS 同期を実証済み）。
* **ポートフォリオの「目を引く映像美・筋肉の柔らかい質感」を極限まで高めたい場合**：フロントの `ArticulatoryState` および WebMAUS/SPARC 同期エンジンは**1行も変えず**、描画コンポーネント（`<VocalTractSVG />`）だけを本設計の `<RiveVocalTract />` に差し替える（またはトグルで切替可能にする）。

---

## 2. Artboard 構成とレイヤー階層（800 × 1000 座標互換）

現行の `Places_of_articulation.svg`（800 × 1000）を下絵として Rive エディタにインポートし、以下の 2 つの Artboard を作成します。

1. **Artboard `SagittalTract`（800 × 1000）**：メインの正中矢状断面
2. **Artboard `FrontalLips`（220 × 132）**：正面唇ビュー（外丸め `[yː]` vs 内丸め `[ʉː]` 同期用）

### `SagittalTract` レイヤー描画順（奥 → 手前）
1. `BG_Airspace`：腔内背景グラデーション
2. `Static_Skull_Pharynx`：頭蓋・鼻腔天井・咽頭後壁・食道後壁（不動）
3. `Rig_Jaw_LowerLip`：下顎・顎先・下唇メッシュ・下切歯
4. `Rig_Tongue_Muscle`：**舌メッシュ（36〜44頂点の三角形グリッド）**＋喉頭蓋・気管前面
5. `Rig_Palate_Velum_UpperLip`：固定硬口蓋 ＋ 可動軟口蓋メッシュ ＋ 可動上唇メッシュ
6. `Static_Upper_Teeth`：上切歯
7. `Rig_Glottis`：声帯（有声振動 / 無声開大 / 声門摩擦）
8. `VFX_Airflow`：口腔気流パス・鼻腔気流パス・呼気圧リング・摩擦乱流パーティクル

---

## 3. ボーン階層とウェイト設計（全 13 ボーン）

**重要原則（音声学的設計の肝）：**
舌を単一の直列ボーンチェーン（FK）で組むと、**ウクライナ語の口蓋化 `[tʲ]`（舌先＝歯、舌背＝硬口蓋）** のように「舌先と舌背を独立に持ち上げる動き」が破綻します。
そのため、**舌は「パラレル独立ターゲットボーン＋メッシュマルチウェイト」** でリギングします。

```mermaid
graph TD
    ROOT["Root (0, 0)"]
    ROOT --> JAW["bone_jaw (Pivot: 545, 495)"]
    ROOT --> ULIP["bone_upper_lip (115, 380)"]
    ROOT --> VEL1["bone_velum_root (Pivot: 542, 348)"]
    ROOT --> TBASE["tongue_rig_root (420, 680)"]
    ROOT --> GLOT["bone_glottis (696, 954)"]

    JAW --> LLIP["bone_lower_lip (95, 710)"]
    JAW --> LTEETH["bone_lower_teeth (138, 705)"]
    JAW --> TSUB["bone_tongue_sublingual (215, 676)"]

    VEL1 --> VEL2["bone_velum_mid (605, 425)"]
    VEL2 --> UVULA["bone_uvula (614, 535)"]

    TBASE --> TROOT["bone_tongue_root (539, 793) [固定アンカー]"]
    TBASE --> TDBACK["bone_dorsum_back (485, 590)"]
    TBASE --> TDFRONT["bone_dorsum_front (355, 560)"]
    TBASE --> TBLADE["bone_blade (230, 568)"]
    TBLADE --> TTIP["bone_tip (145, 600) [回転=そり舌]"]
```

### 各ボーンの役割・制約（Rive Constraints）

| ボーン名 | 親 | 主な役割 | ウェイト / Rive Constraint 設定 |
| :--- | :--- | :--- | :--- |
| `bone_jaw` | Root | 下顎の開閉回転（`+9.6°` 閉 〜 `-7°` 開） | 顎先・下顎輪郭 100%、首付け根 0%（滑らかに減衰） |
| `bone_lower_lip` | `bone_jaw` | 両唇閉鎖・唇歯接触・円唇突出 | 下唇メッシュにソフトウェイト。`lipClosure` で上唇へ移動 |
| `bone_lower_teeth` | `bone_jaw` | 下歯の追従 | Rigid bind 100%（変形なし） |
| `bone_upper_lip` | Root | 上唇の突出・閉鎖 | 上唇メッシュのみ。鼻柱付け根はウェイト 0% |
| `bone_velum_root` | Root | 軟口蓋の開閉ヒンジ（`-17.5°` 密閉 〜 `+11°` 開放） | 咽頭後壁位置（`x=665`）に **Translation Limit Constraint** を設定し貫通防止 |
| `bone_velum_mid` / `bone_uvula` | `bone_velum_root` | 軟口蓋の湾曲と口蓋垂の追従 | Follow-through 用のわずかな二次回転 |
| `bone_tongue_sublingual` | `bone_jaw` | 舌下付け根のアンカー | 下歯裏との接続頂点を 100% 固定（千切れ防止） |
| `bone_tongue_root` | `tongue_rig_root` | 喉頭蓋谷（`539.5, 793.4`）のアンカー | 喉頭蓋との接続頂点を 100% 固定（8の字ループ防止） |
| `bone_dorsum_back` | `tongue_rig_root` | 軟口蓋・口蓋垂方向の後舌背制御（`[ɧ, ɡ, x]`） | 舌背後半メッシュへガウス状ウェイト配分 |
| `bone_dorsum_front` | `tongue_rig_root` | 硬口蓋方向の前舌背制御（`[tʲ, nʲ, ɕ, yː, iː]`） | 舌背前半メッシュへガウス状ウェイト配分 |
| `bone_blade` | `tongue_rig_root` | 歯茎・後部歯茎の舌端制御 | `bone_dorsum_front` と `bone_tip` の間を滑らかに橋渡し |
| `bone_tip` | `bone_blade` | 歯・歯茎・そり舌尖端（`[t, n, ʂ, ʈ]`） | **Rotation でそり舌反り（`retroflexCurl`）を表現** |
| `bone_glottis` | Root | 声帯の開閉・周期振動 | スケール Y / 振動アニメ＋発光オーラ |

---

## 4. State Machine 設計（6 並列レイヤー × 全 14 Inputs）

ArticuLab の `ArticulatoryState` をそのまま流し込めるよう、State Machine `ArticuLab_SM` に **6 つの独立並列レイヤー** を作成します（各レイヤーは互いに干渉しない別ボーンを制御するため、**任意の組み合わせで破綻なく同時合成**されます）。

```mermaid
flowchart LR
    subgraph Inputs["State Machine Inputs (from JS / WebMAUS / SPARC)"]
        I1["jawOpen, lipClosure, lipLabiodental, lipRounding, lipProtrusion"]
        I2["tongueTipPlace, tongueTipConstriction, retroflexCurl"]
        I3["tongueDorsumPlace, tongueDorsumConstriction, tongueRootAdvance"]
        I4["velumOpen"]
        I5["glottalMode (0/1/2)"]
        I6["airflowMode (0..4)"]
    end

    I1 --> L1["Layer 1: Jaw & Lips<br/>(1D Blend + 2D Rounding×Protrusion)"]
    I2 --> L2["Layer 2: Tongue Tip & Retroflex<br/>(2D Blend TipPlace×TipConstr + 1D Curl)"]
    I3 --> L3["Layer 3: Tongue Dorsum & Root<br/>(2D Blend DorsumPlace×DorsumConstr)"]
    I4 --> L4["Layer 4: Velum Port<br/>(1D Blend 0=Sealed ↔ 100=Nasal)"]
    I5 --> L5["Layer 5: Glottis State<br/>(Voiceless / VoicedLoop / GlottalFricLoop)"]
    I6 --> L6["Layer 6: Airflow VFX<br/>(Oral / Nasal / Pressure / Turbulence)"]
```

### Input 一覧とレンジ（`ArticulatoryState` との 1:1 マッピング）

| Rive Input 名 | 型 | レンジ | 駆動するレイヤー / タイムライン |
| :--- | :--- | :--- | :--- |
| `jawOpen` | Number | `0` – `100` | Layer 1 (`Jaw_Closed` → `Jaw_WideOpen`) |
| `lipClosure` | Number | `0` – `100` | Layer 1 (`Lip_Relaxed` → `Lip_BilabialSeal`) |
| `lipLabiodental` | Number | `0` – `100` | Layer 1 (`Lip_Relaxed` → `Lip_UpperTeethContact`) |
| `lipRounding` | Number | `0` – `100` | Layer 1 & `FrontalLips` 2D Blend X 軸 |
| `lipProtrusion` | Number | `0` – `100` | Layer 1 & `FrontalLips` 2D Blend Y 軸（`[yː]` 外丸め vs `[ʉː]` 内丸め） |
| `tongueTipPlace` | Number | `0` – `100` | Layer 2 2D Blend X 軸（`0`=歯, `40`=歯茎, `100`=後部歯茎） |
| `tongueTipConstriction` | Number | `0` – `100` | Layer 2 2D Blend Y 軸（`0`=弛緩, `90`=摩擦隙間, `100`=完全接触） |
| `retroflexCurl` | Number | `0` – `100` | Layer 2 Additive 1D Blend（`bone_tip` 回転＋舌下窪み） |
| `tongueDorsumPlace` | Number | `0` – `100` | Layer 3 2D Blend X 軸（`0`=硬口蓋, `60`=軟口蓋, `100`=口蓋垂） |
| `tongueDorsumConstriction` | Number | `0` – `100` | Layer 3 2D Blend Y 軸（`0`=低母音, `87`=口蓋化, `100`=軟口蓋閉鎖） |
| `tongueRootAdvance` | Number | `-100` – `100` | Layer 3 1D Blend（咽頭腔の前後調整） |
| `velumOpen` | Number | `0` – `100` | Layer 4 1D Blend（`0`=口音密閉, `100`=鼻音開放） |
| `glottalMode` | Number | `0`, `1`, `2` | Layer 5（`0`=無声開大, `1`=有声振動, `2`=声門摩擦 `[ɦ]`） |
| `airflowMode` | Number | `0` – `4` | Layer 6（`0`=母音, `1`=破裂閉鎖圧, `2`=破裂開放, `3`=摩擦乱流, `4`=鼻音） |

### 2D Blend State の頂点タイムライン（最小制作セット）
Rive の **Additive / 2D Blend State** を使うことで、全音素ごとにアニメを作る必要はなく、以下の **極値ポーズ（計 12 本の 1 フレームタイムライン）** を作るだけでウクライナ語・スウェーデン語の全音素と中間補間が自動生成されます：
* **Tip 2D Blend（4 隅）**：`Tip_Dental_Low`, `Tip_Dental_Contact`, `Tip_PostAlv_Low`, `Tip_PostAlv_Contact` (+ `Tip_Retroflex_Curl`)
* **Dorsum 2D Blend（4 隅）**：`Dorsum_Palatal_Low`, `Dorsum_Palatal_Contact`, `Dorsum_Velar_Low`, `Dorsum_Velar_Contact`
* **Velum 1D Blend（2 端）**：`Velum_Sealed`, `Velum_NasalOpen`
* **Lips 2D Blend（4 隅）**：`Lip_Spread`, `Lip_InRounded` (`[ʉː]`), `Lip_OutRounded` (`[yː]`), `Lip_Closed` (`[p/m]`)

---

## 5. React（ArticuLab）への差し替え統合アダプター例

既存の `src/engine/alignmentSync.ts`（WebMAUS / SPARC タイムライン評価）と `ArticulatoryState` をそのまま受け取り、Rive の State Machine Input へ流し込むアダプターはわずか 35 行です。

```tsx
import { useEffect } from 'react';
import { useRive, useStateMachineInput } from '@rive-app/react-canvas';
import { ArticulatoryState } from '../engine/vocalTractRig';

const SM = 'ArticuLab_SM';

export function RiveVocalTract({ state }: { state: ArticulatoryState }) {
  const { rive, RiveComponent } = useRive({
    src: './rive/articulab_tract.riv',
    artboard: 'SagittalTract',
    stateMachines: SM,
    autoplay: true,
  });

  const jawOpen = useStateMachineInput(rive, SM, 'jawOpen');
  const velumOpen = useStateMachineInput(rive, SM, 'velumOpen');
  const tipPlace = useStateMachineInput(rive, SM, 'tongueTipPlace');
  const tipConstr = useStateMachineInput(rive, SM, 'tongueTipConstriction');
  const retroflex = useStateMachineInput(rive, SM, 'retroflexCurl');
  const dorsumPlace = useStateMachineInput(rive, SM, 'tongueDorsumPlace');
  const dorsumConstr = useStateMachineInput(rive, SM, 'tongueDorsumConstriction');
  const lipRound = useStateMachineInput(rive, SM, 'lipRounding');
  const lipProtrude = useStateMachineInput(rive, SM, 'lipProtrusion');
  const glottalMode = useStateMachineInput(rive, SM, 'glottalMode');

  useEffect(() => {
    if (!rive) return;
    if (jawOpen) jawOpen.value = state.jawOpen * 100;
    if (velumOpen) velumOpen.value = state.velumOpen * 100;
    if (tipPlace) tipPlace.value = ((state.tongueTipPlace - 0.05) / 0.16) * 100;
    if (tipConstr) tipConstr.value = state.tongueTipConstriction * 100;
    if (retroflex) retroflex.value = state.retroflexCurl * 100;
    if (dorsumPlace) dorsumPlace.value = ((state.tongueDorsumPlace - 0.26) / 0.32) * 100;
    if (dorsumConstr) dorsumConstr.value = state.tongueDorsumConstriction * 100;
    if (lipRound) lipRound.value = state.lipRounding * 100;
    if (lipProtrude) lipProtrude.value = state.lipProtrusion * 100;
    if (glottalMode) {
      glottalMode.value =
        state.glottalState === 'voiceless' ? 0 : state.glottalState === 'voiced' ? 1 : 2;
    }
  }, [rive, state]);

  return <RiveComponent style={{ width: '100%', aspectRatio: '4 / 5' }} />;
}
```

### 実装上の最重要ポイント（貫通防止）
Rive の 2D Blend State で `tongueTipConstriction = 100` と `tongueDorsumConstriction = 100` を同時に上げた際、中央の `bone_blade` が上顎へわずかに食い込む可能性があります。これを防ぐには：
1. Rive エディタ上で `Tip_Dental_Contact` / `Dorsum_Palatal_Contact` の極値ポーズを**実際の硬口蓋ラインから 2px 内側**で正確にキーフレームし、
2. 必要であれば現行の `solveVocalTract()` で検証済みのクランプ済みターゲット座標を JS 側で微調整してから Input に渡す構成にすると、**Rive の有機的ビジュアルと SVG 側の厳密な物理整合性を両立**できます。
