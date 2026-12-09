// app.js — bloxd.io HyperRank / Block Pass ジェネレーター (本家DOMベース)
/* global BloxdCharPreview */
(function () {
  'use strict';

  // ============================= 定数 =============================
  const NAME_COLOUR_HEX = { default: '#dff8ff', yellow: '#ffff66', lime: '#b3ff66', green: '#66ff66', aqua: '#66ffb3', cyan: '#66ffff', blue: '#66bcff', purple: '#cc66ff', pink: '#ff80bb', red: '#ff6666', orange: '#ffaa66' };
  const RAINBOW = ['#ff66ff', '#66ff66', '#66ffb3', '#66bcff', '#cc66ff', '#ff6666'];

  // ---- 上部メニュータブのタイトル (編集可能) ----
  // key = index.html の data-rg-tab 値。ラベルは空文字だと TAB_LABELS の既定値に戻る。
  const TAB_LABELS = { settings: 'Settings', player: 'Player', social: 'Social', blockpass: 'Block Pass', achievements: 'Achievements', store: 'Store' };
  const TAB_KEYS = ['settings', 'player', 'social', 'blockpass', 'achievements', 'store'];
  const BP_EMOJI_PRESETS = ['', '🎅', '🎁', '⭐', '❄️', '⛄', '🎃', '👻', '💛', '🚀', '🏆', '🎮'];

  // 本家 nameColour パレット (rnibpp.main から抽出) — applySkin 用
  // (上と同一)

  let ICONS = {};

  let state = null;
  let preview = null;
  let COSMETICS = null, ATLAS_MAP = null, PET_DEFS = null, BP_DEFAULT = null;
  let STORE_HOME_HTML = null;   // assets/store_home_static.html (fetchキャッシュ)
  let snapshotData = null;      // 3Dプレビューのスナップショット (dataURL)
  let snapshotTimer = null;
  let bpEditTier = 0;           // BlockPassエディタで編集中のティア (0始まり)

  // 保存用ショットモード (?rgShot=1): 保存時にこのページ自体をキャプチャ用 iframe で
  // 開き直す。エディタUI (パネル/ドック/ホット領域) を作らず、ゲーム画面だけ等倍で描く。
  const SHOT_MODE = /[?&]rgShot(?:=|&|$)/.test(location.search);

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ============================= i18n (日本語 / English) =============================
  // キー = 日本語文字列。t(key) は LANG が 'en' で対応する英語を返す (無ければそのまま)。
  let LANG = 'ja';
  const I18N = {
    // ---- ヘッダー / 共通 ----
    'BLOXD.IO (非公式)': { ja: 'BLOXD.IO (非公式)', en: 'BLOXD.IO (unofficial)' },
    '自動保存 ON': { ja: '自動保存 ON', en: 'Autosave ON' },
    '保存済み': { ja: '保存済み', en: 'Saved' },
    '編集': { ja: '編集', en: 'Edit' },
    '編集できる場所をホバーでハイライト': { ja: '編集できる場所をホバーでハイライト', en: 'Hover to highlight editable areas' },
    'ドラッグで並べ替え': { ja: 'ドラッグで並べ替え', en: 'Drag to reorder' },
    'スライダーを開閉': { ja: 'スライダーを開閉', en: 'Toggle sliders' },
    'カスタム': { ja: 'カスタム', en: 'Custom' },
    '複製': { ja: '複製', en: 'Duplicate' },
    'この行': { ja: 'この行', en: 'this row' },
    'ネームタグのランク': { ja: 'ネームタグのランク', en: 'nametag rank' },
    'GitHub リポジトリ': { ja: 'GitHub リポジトリ', en: 'GitHub repository' },
    'ドラッグで幅を変更': { ja: 'ドラッグで幅を変更', en: 'Drag to resize' },
    'ダブルクリックで初期幅に戻す': { ja: 'ダブルクリックで初期幅に戻す', en: 'Double-click to reset width' },
    '初期幅に戻しました': { ja: '初期幅に戻しました', en: 'Panel width reset' },
    'エディタを開く': { ja: 'エディタを開く', en: 'Open editor' },
    'エディタを閉じる': { ja: 'エディタを閉じる', en: 'Close editor' },
    // ---- 詳細ページの細かい部品 (特典タイル / ゲーム特典) ----
    'タイルのアイコン': { ja: 'タイルのアイコン', en: 'Tile icon' },
    'タイルのテキスト': { ja: 'タイルのテキスト', en: 'Tile text' },
    '特典行のアイコン': { ja: '特典行のアイコン', en: 'Perk icon' },
    '特典行のテキスト': { ja: '特典行のテキスト', en: 'Perk text' },
    '特典行のFree値': { ja: '特典行のFree値', en: 'Perk Free value' },
    '特典行のランク値': { ja: '特典行のランク値', en: 'Perk rank value' },
    '特典行': { ja: '特典行', en: 'Perk row' },
    'グループ見出し': { ja: 'グループ見出し', en: 'Group heading' },
    '特典グループ': { ja: '特典グループ', en: 'Perk group' },
    'ゲーム特権リスト': { ja: 'ゲーム特権リスト', en: 'Game perk limits' },
    '削除': { ja: '削除', en: 'Delete' },
    '保存': { ja: '保存', en: 'Save' },
    'ランダム': { ja: 'ランダム', en: 'Random' },
    'リセット': { ja: 'リセット', en: 'Reset' },
    'キャンセル': { ja: 'キャンセル', en: 'Cancel' },
    '確認': { ja: '確認', en: 'Confirm' },
    // ---- タブ ----
    '基本': { ja: '基本', en: 'Basic' },
    'ランク': { ja: 'ランク', en: 'Ranks' },
    'ネームタグ': { ja: 'ネームタグ', en: 'Nametag' },
    '配色': { ja: '配色', en: 'Colors' },
    'スキン': { ja: 'スキン', en: 'Skin' },
    '特典': { ja: '特典', en: 'Perks' },
    'タイル': { ja: 'タイル', en: 'Tiles' },
    'タイル特典': { ja: 'タイル特典', en: 'Tile perks' },
    'BP紹介': { ja: 'BP紹介', en: 'Block Pass' },
    '進捗': { ja: '進捗', en: 'Progress' },
    '報酬': { ja: '報酬', en: 'Rewards' },
    'チケット': { ja: 'チケット', en: 'Tickets' },
    'プロモ': { ja: 'プロモ', en: 'Promo' },
    'Store': { ja: 'Store', en: 'Store' },
    'BlockPass': { ja: 'BlockPass', en: 'Block Pass' },
    // ---- 基本 ----
    'ランク表示 (詳細ページ)': { ja: 'ランク表示 (詳細ページ)', en: 'Rank display (detail page)' },
    'ランク名': { ja: 'ランク名', en: 'Rank name' },
    'ランク名のアイコン': { ja: 'ランク名のアイコン', en: 'Rank name icon' },
    'ランク名のアイコン色': { ja: 'ランク名のアイコン色', en: 'Rank name icon colour' },
    '既定に戻す': { ja: '既定に戻す', en: 'Reset to default' },
    'アイコン色は未設定です (既定の見た目)。色を選ぶと詳細ページとストアトップのタイル両方に反映されます。': { ja: 'アイコン色は未設定です (既定の見た目)。色を選ぶと詳細ページとストアトップのタイル両方に反映されます。', en: 'Icon colour is not set (default look). Picking a colour applies it on both the detail page and the store-home tile.' },
    '既定ロゴ': { ja: '既定ロゴ', en: 'Default logo' },
    'サブスク文言': { ja: 'サブスク文言', en: 'Subscription label' },
    '割引バッジ': { ja: '割引バッジ', en: 'Discount badge' },
    '購入ボタン文言': { ja: '購入ボタン文言', en: 'Buy button label' },
    '価格 (ジェム)': { ja: '価格 (ジェム)', en: 'Price (gems)' },
    'ウォレット / タブ': { ja: 'ウォレット / タブ', en: 'Wallet / tabs' },
    'ウォレット残高': { ja: 'ウォレット残高', en: 'Wallet balance' },
    'PLUS表示': { ja: 'PLUS表示', en: 'Show PLUS' },
    '表示': { ja: '表示', en: 'Show' },
    'Storeタブに「NEW」バッジを表示': { ja: 'Storeタブに「NEW」バッジを表示', en: 'Show "NEW" badge on Store tab' },
    'ランク一覧 — ストアトップに並びます': { ja: 'ランク一覧 — ストアトップに並びます', en: 'Ranks — listed on the store home' },
    '+ ランクを追加': { ja: '+ ランクを追加', en: '+ Add rank' },
    '選択中のランクが「基本 / ランク / 特典 / タイル」タブの編集対象です。ストアトップのランクタイルをクリックすると詳細ページが開きます (戻るボタンでトップへ)。': { ja: '選択中のランクが「基本 / ランク / 特典 / タイル」タブの編集対象です。ストアトップのランクタイルをクリックすると詳細ページが開きます (戻るボタンでトップへ)。', en: 'The Basic / Ranks / Perks / Tiles tabs edit the selected rank. Click a rank tile on the store home to open its detail page (back button returns home).' },
    // ---- ネームタグ ----
    'ランク — ネームタグの左に並びます': { ja: 'ランク — ネームタグの左に並びます', en: 'Ranks — shown left of the nametag' },
    'ランクを追加': { ja: 'ランクを追加', en: 'Add rank' },
    '選択中のランクの色': { ja: '選択中のランクの色', en: 'Colour of the selected rank' },
    'グラデ上': { ja: 'グラデ上', en: 'Gradient top' },
    'グラデ下': { ja: 'グラデ下', en: 'Gradient bottom' },
    'ボックス色': { ja: 'ボックス色', en: 'Box colour' },
    'アイコン影色': { ja: 'アイコン影色', en: 'Icon shadow' },
    'Hyper バッジの色': { ja: 'Hyper バッジの色', en: 'Hyper badge colour' },
    '本家と同じランクを付けられます。Hyper は何個でも重ねて付けられ、左からの並び順がそのまま表示されます。行をクリックすると色を編集できます。': { ja: '本家と同じランクを付けられます。Hyper は何個でも重ねて付けられ、左からの並び順がそのまま表示されます。行をクリックすると色を編集できます。', en: 'Use the same ranks as the real game. Hyper can be stacked any number of times; the row order matches the display order. Click a row to edit its colours.' },
    '名前 (3D頭上)': { ja: '名前 (3D頭上)', en: 'Name (above the 3D head)' },
    '名前': { ja: '名前', en: 'Name' },
    '名前の色 (本家パレット)': { ja: '名前の色 (本家パレット)', en: 'Name colour (official palette)' },
    '名前の色 (カスタム)': { ja: '名前の色 (カスタム)', en: 'Name colour (custom)' },
    'ネームタグ背景': { ja: 'ネームタグ背景', en: 'Nametag background' },
    '背景色': { ja: '背景色', en: 'Background colour' },
    'ランクがありません。下のボタンから追加できます。': { ja: 'ランクがありません。下のボタンから追加できます。', en: 'No ranks yet. Add one with the buttons below.' },
    'クリックで色を編集': { ja: 'クリックで色を編集', en: 'Click to edit colours' },
    '左へ': { ja: '左へ', en: 'Move left' },
    '右へ': { ja: '右へ', en: 'Move right' },
    'なし': { ja: 'なし', en: 'None' },
    // ---- 上部メニュータブのタイトル ----
    'タブ名': { ja: 'タブ名', en: 'Tab names' },
    '上部メニュータブの名前': { ja: '上部メニュータブの名前', en: 'Top menu tab names' },
    '設定タブ (O)': { ja: '設定タブ (O)', en: 'Settings tab (O)' },
    'プレイヤータブ (N)': { ja: 'プレイヤータブ (N)', en: 'Player tab (N)' },
    'ソーシャルタブ': { ja: 'ソーシャルタブ', en: 'Social tab' },
    '実績タブ': { ja: '実績タブ', en: 'Achievements tab' },
    'ストアタブ': { ja: 'ストアタブ', en: 'Store tab' },
    'Block Passタブ': { ja: 'Block Passタブ', en: 'Block Pass tab' },
    '空欄で初期値に戻ります。ラベルには絵文字も使えます。': { ja: '空欄で初期値に戻ります。ラベルには絵文字も使えます。', en: 'Leave empty to reset to the default label. Emojis can be used too.' },
    'タブ名を初期値に戻す': { ja: 'タブ名を初期値に戻す', en: 'Reset tab names' },
    'Block Pass タブの絵文字': { ja: 'Block Pass タブの絵文字', en: 'Block Pass tab emoji' },
    '絵文字 (自由入力)': { ja: '絵文字 (自由入力)', en: 'Emoji (free input)' },
    '本家ではシーズンでタブの絵文字が変わります。「なし」で消せます。': { ja: '本家ではシーズンでタブの絵文字が変わります。「なし」で消せます。', en: 'In the real game this emoji changes with the season. Pick "None" to remove it.' },
    'その他…': { ja: 'その他…', en: 'Other…' },
    'タブ名を初期値に戻しました': { ja: 'タブ名を初期値に戻しました', en: 'Tab names reset' },
    // ---- 色 (配色タブは廃止 — 各機能タブに直接配置) ----
    '選択中のランクのグラデ / タイル枠': { ja: '選択中のランクのグラデ / タイル枠', en: 'Gradient / tile border of the selected rank' },
    'グラデ左下': { ja: 'グラデ左下', en: 'Gradient bottom-left' },
    'グラデ中間': { ja: 'グラデ中間', en: 'Gradient middle' },
    '右上グラデ': { ja: '右上グラデ', en: 'Gradient top-right' },
    'グラデ右下': { ja: 'グラデ右下', en: 'Gradient bottom-right' },
    '特典数値色': { ja: '特典数値色', en: 'Perk value colour' },
    '無料枠の色': { ja: '無料枠の色', en: 'Free-tier colour' },
    'アイコン色': { ja: 'アイコン色', en: 'Icon colour' },
    'タイル背景色': { ja: 'タイル背景色', en: 'Tile background' },
    'タイルの枠線の色': { ja: 'タイルの枠線の色', en: 'Tile border' },
    '比較リストの色': { ja: '比較リストの色', en: 'Comparison list colours' },
    'タイル / アイコンの色': { ja: 'タイル / アイコンの色', en: 'Tile & icon colours' },
    'ランク名の文字色': { ja: 'ランク名の文字色', en: 'Rank name text' },
    '特典ラベルの文字色': { ja: '特典ラベルの文字色', en: 'Perk label text' },
    'サブテキストの文字色': { ja: 'サブテキストの文字色', en: 'Sub-text' },
    '比較グループ見出しの色': { ja: '比較グループ見出しの色', en: 'Benefit group heading' },
    'アイコン枠の色': { ja: 'アイコン枠の色', en: 'Icon frame' },
    'SAVE バッジ (背景)': { ja: 'SAVE バッジ (背景)', en: 'SAVE badge (bg)' },
    'SAVE バッジ (文字)': { ja: 'SAVE バッジ (文字)', en: 'SAVE badge (text)' },
    '購読ボタンの色': { ja: '購読ボタンの色', en: 'Subscribe button' },
    '購入ボタンの色': { ja: '購入ボタンの色', en: 'Buy button' },
    'ゴールド部分の色': { ja: 'ゴールド部分の色', en: 'Gold accents' },
    'おまけバッジの色': { ja: 'おまけバッジの色', en: 'Bonus badge' },
    'セール帯の色': { ja: 'セール帯の色', en: 'Sale banner' },
    '閉じるボタンの色': { ja: '閉じるボタンの色', en: 'Close button' },
    'BP ヘッダーの背景色': { ja: 'BP ヘッダーの背景色', en: 'BP header background' },
    '上部メニューバーの色': { ja: '上部メニューバーの色', en: 'Top menu bar' },
    'これらの色はストアトップのランクタイルにも使われます。': { ja: 'これらの色はストアトップのランクタイルにも使われます。', en: 'These colours also apply to the rank tiles on the store home.' },
    'グラデは詳細ページの背景とストアトップのランクタイルの両方に使われます。プリセットはグラデ・枠線に加えてランク名や特典数値の色も一緒に変えます。': { ja: 'グラデは詳細ページの背景とストアトップのランクタイルの両方に使われます。プリセットはグラデ・枠線に加えてランク名や特典数値の色も一緒に変えます。', en: 'The gradient is used for both the detail-page background and the rank tile on the store home. Presets also change the rank name and perk value colours together.' },
    '特典数値の色は、BP 紹介タイルの報酬枠やスーパーランクのタイトルにも使われます。': { ja: '特典数値の色は、BP 紹介タイルの報酬枠やスーパーランクのタイトルにも使われます。', en: 'The perk value colour is also used for the reward frames in the Block Pass teaser and the super-rank title.' },
    'ストアトップのタイル内リスト (タイル特典タブ) の文字色・アイコン枠にも同じ色が使われます。': { ja: 'ストアトップのタイル内リスト (タイル特典タブ) の文字色・アイコン枠にも同じ色が使われます。', en: 'These colours are also used by the perk list inside rank tiles on the store home (Tile perks tab).' },
    '文字色・アイコン枠の色は「タイル」タブで編集します。': { ja: '文字色・アイコン枠の色は「タイル」タブで編集します。', en: 'Edit the text and icon-frame colours in the Tiles tab.' },
    '紹介タイルの背景グラデは「ランク」タブ、報酬タイルの枠の色は「特典」タブの設定を使います。': { ja: '紹介タイルの背景グラデは「ランク」タブ、報酬タイルの枠の色は「特典」タブの設定を使います。', en: 'The teaser tile gradient comes from the Ranks tab; reward frame colours come from the Perks tab.' },
    '本家(青)': { ja: '本家(青)', en: 'Default (blue)' },
    '紫': { ja: '紫', en: 'Purple' },
    '赤': { ja: '赤', en: 'Red' },
    '緑': { ja: '緑', en: 'Green' },
    '金': { ja: '金', en: 'Gold' },
    'ピンク': { ja: 'ピンク', en: 'Pink' },
    // ---- スキン ----
    'コスメ / ペット': { ja: 'コスメ / ペット', en: 'Cosmetics / pet' },
    'スキン': { ja: 'スキン', en: 'Skin' },
    'ヘア': { ja: 'ヘア', en: 'Hair' },
    'まゆげ': { ja: 'まゆげ', en: 'Brows' },
    '目': { ja: '目', en: 'Eyes' },
    '帽子': { ja: '帽子', en: 'Hat' },
    '背中': { ja: '背中', en: 'Back' },
    'トップス': { ja: 'トップス', en: 'Top' },
    '手': { ja: '手', en: 'Hands' },
    'ボトムス': { ja: 'ボトムス', en: 'Bottoms' },
    '靴': { ja: '靴', en: 'Shoes' },
    'ケープ': { ja: 'ケープ', en: 'Cape' },
    'ペット': { ja: 'ペット', en: 'Pet' },
    'オーラ': { ja: 'オーラ', en: 'Aura' },
    'キャラ': { ja: 'キャラ', en: 'Character' },
    'キャラクターセット (まとめて着替え)': { ja: 'キャラクターセット (まとめて着替え)', en: 'Character sets (change all at once)' },
    // ---- ゲーム特典 / タイル ----
    'ゲーム特典': { ja: 'ゲーム特典', en: 'Game perks' },
    '詳細ページ下部の Free / ランク値 比較リスト': { ja: '詳細ページ下部の Free / ランク値 比較リスト', en: 'Free / rank value comparison list at the bottom of the detail page' },
    '+ グループを追加': { ja: '+ グループを追加', en: '+ Add group' },
    '特典タイル': { ja: '特典タイル', en: 'Perk tiles' },
    '詳細ページ中央の特典タイル': { ja: '詳細ページ中央の特典タイル', en: 'Perk tiles in the middle of the detail page' },
    '+ タイルを追加': { ja: '+ タイルを追加', en: '+ Add tile' },
    'ランクタイルの特典リスト': { ja: 'ランクタイルの特典リスト', en: 'Rank tile perk list' },
    'ストアトップのタイル内リスト': { ja: 'ストアトップのタイル内リスト', en: 'The list inside rank tiles on the store home' },
    '+ 項目を追加': { ja: '+ 項目を追加', en: '+ Add item' },
    'Block Pass 紹介': { ja: 'Block Pass 紹介', en: 'Block Pass teaser' },
    '詳細ページの Block Pass タイル': { ja: '詳細ページの Block Pass タイル', en: 'The Block Pass tile on the detail page' },
    'タイトル': { ja: 'タイトル', en: 'Title' },
    '期間': { ja: '期間', en: 'Period' },
    '+ 注記を追加': { ja: '+ 注記を追加', en: '+ Add note' },
    '+ 報酬を追加': { ja: '+ 報酬を追加', en: '+ Add reward' },
    '+N 表示': { ja: '+N 表示', en: '"+N" label' },
    'グループ名': { ja: 'グループ名', en: 'Group name' },
    '補足': { ja: '補足', en: 'Note' },
    '横幅': { ja: '横幅', en: 'Wide' },
    'グループを削除': { ja: 'グループを削除', en: 'Delete group' },
    '項目名': { ja: '項目名', en: 'Label' },
    '補足 (空欄可)': { ja: '補足 (空欄可)', en: 'Note (optional)' },
    'Free': { ja: 'Free', en: 'Free' },
    'ランク値': { ja: 'ランク値', en: 'Rank value' },
    '+ 項目': { ja: '+ 項目', en: '+ Item' },
    '虹色': { ja: '虹色', en: 'Rainbow' },
    '報酬名': { ja: '報酬名', en: 'Reward name' },
    '画像': { ja: '画像', en: 'Image' },
    '(画像なし)': { ja: '(画像なし)', en: '(no image)' },
    '(なし)': { ja: '(なし)', en: '(none)' },
    'オーロラ': { ja: 'オーロラ', en: 'Aurora' },
    'Hyper枠': { ja: 'Hyper枠', en: 'Hyper rail' },
    '注記テキスト': { ja: '注記テキスト', en: 'Note text' },
    '特典の文言': { ja: '特典の文言', en: 'Perk text' },
    // ---- Block Pass ----
    'ヘッダー / XP進捗': { ja: 'ヘッダー / XP進捗', en: 'Header / XP progress' },
    'ティア': { ja: 'ティア', en: 'Tier' },
    'XP (ティア内)': { ja: 'XP (ティア内)', en: 'XP (in tier)' },
    '総XP': { ja: '総XP', en: 'Total XP' },
    '現在ティア': { ja: '現在ティア', en: 'Current tier' },
    '1ティアのXP': { ja: '1ティアのXP', en: 'XP per tier' },
    'XP表示 (「123 / 1400 XP」形式で連動)': { ja: 'XP表示 (「123 / 1400 XP」形式で連動)', en: 'XP text (syncs as "123 / 1400 XP")' },
    // ---- 細かい編集領域 / 背景色 ----
    '上部タブの名前': { ja: '上部タブの名前', en: 'Top menu tab name' },
    'BPタブの絵文字': { ja: 'BPタブの絵文字', en: 'BP tab emoji' },
    'ティア報酬 (1個)': { ja: 'ティア報酬 (1個)', en: 'Tier reward (single)' },
    'ティア番号': { ja: 'ティア番号', en: 'Tier number' },
    'XP表示': { ja: 'XP表示', en: 'XP text' },
    '次のティア': { ja: '次のティア', en: 'Next tier' },
    'ゲスト注記': { ja: 'ゲスト注記', en: 'Guest note' },
    'Get HyperRank ボタン': { ja: 'Get HyperRank ボタン', en: 'Get HyperRank button' },
    'ランク名 (タイル)': { ja: 'ランク名 (タイル)', en: 'Rank name (tile)' },
    '割引バッジ (タイル)': { ja: '割引バッジ (タイル)', en: 'Discount badge (tile)' },
    'サブスク (タイル)': { ja: 'サブスク (タイル)', en: 'Subscribe (tile)' },
    '購入ボタン (タイル)': { ja: '購入ボタン (タイル)', en: 'Buy button (tile)' },
    'スキン / コスメ (タイル)': { ja: 'スキン / コスメ (タイル)', en: 'Skin / cosmetics (tile)' },
    '画面': { ja: '画面', en: 'Screen' },
    '画面背景 (上)': { ja: '画面背景 (上)', en: 'Screen background (top)' },
    '画面背景 (下)': { ja: '画面背景 (下)', en: 'Screen background (bottom)' },
    '画面の背景 / メニューバー': { ja: '画面の背景 / メニューバー', en: 'Screen background / menu bar' },
    'ストアの装飾 (全画面共通)': { ja: 'ストアの装飾 (全画面共通)', en: 'Store decorations (all screens)' },
    '背景と装飾を初期値に戻す': { ja: '背景と装飾を初期値に戻す', en: 'Reset background & decorations' },
    '背景と装飾を初期値に戻しました': { ja: '背景と装飾を初期値に戻しました', en: 'Background & decorations reset' },
    'Block Pass のテーマ色': { ja: 'Block Pass のテーマ色', en: 'Block Pass theme colours' },
    'Block Pass 画面のヘッダー・進捗バー・ティアノード・道の色です。': { ja: 'Block Pass 画面のヘッダー・進捗バー・ティアノード・道の色です。', en: 'Colours of the Block Pass header, progress bar, tier nodes and road.' },
    'テーマ色を初期値に戻す': { ja: 'テーマ色を初期値に戻す', en: 'Reset theme colours' },
    'テーマ色を初期値に戻しました': { ja: 'テーマ色を初期値に戻しました', en: 'Theme colours reset' },
    '画面背景を好きな色に変えられます (上下でグラデも可)。Store / Block Pass どちらの画面にも適用されます。': { ja: '画面背景を好きな色に変えられます (上下でグラデも可)。Store / Block Pass どちらの画面にも適用されます。', en: 'Customise the screen background (top/bottom gradient supported). Applies to both the Store and Block Pass screens.' },
    'ゴールド部分は値引きタグ・購入ボタン・南京錠・リボンなど、画面共通の金装飾です。': { ja: 'ゴールド部分は値引きタグ・購入ボタン・南京錠・リボンなど、画面共通の金装飾です。', en: 'Gold accents cover deal tags, buy buttons, padlocks, ribbons and other golden parts shared across screens.' },
    'BP ゴールド (進捗)': { ja: 'BP ゴールド (進捗)', en: 'BP gold (progress)' },
    'BP ティアノード': { ja: 'BP ティアノード', en: 'BP tier node' },
    'BP 道 (未進捗)': { ja: 'BP 道 (未進捗)', en: 'BP road (unreached)' },
    'XP・進捗バー・ティアは双方向で連動します。XPが満タンになると次のティアへ進み、道のノードと報酬が解放されます。総XPで一気に指定もできます。': { ja: 'XP・進捗バー・ティアは双方向で連動します。XPが満タンになると次のティアへ進み、道のノードと報酬が解放されます。総XPで一気に指定もできます。', en: 'XP, the progress bar and tiers stay in sync. Full XP rolls over to the next tier, unlocking the road node and rewards. You can also jump with total XP.' },
    '残り時間 / 注記': { ja: '残り時間 / 注記', en: 'Time left / notes' },
    '残り時間': { ja: '残り時間', en: 'Time left' },
    'ヒント': { ja: 'ヒント', en: 'Hint' },
    'ゲスト注記 (空で非表示)': { ja: 'ゲスト注記 (空で非表示)', en: 'Guest note (hidden when empty)' },
    '報酬トラック': { ja: '報酬トラック', en: 'Reward track' },
    '編集するティア': { ja: '編集するティア', en: 'Tier to edit' },
    'Block Pass 画面の列 (ティア) をクリックしても選択できます。': { ja: 'Block Pass 画面の列 (ティア) をクリックしても選択できます。', en: 'You can also pick a tier by clicking a column on the Block Pass screen.' },
    'Free枠': { ja: 'Free枠', en: 'Free rail' },
    '種類': { ja: '種類', en: 'Type' },
    '+ ティアを追加': { ja: '+ ティアを追加', en: '+ Add tier' },
    '－ 最後のティアを削除': { ja: '－ 最後のティアを削除', en: '－ Delete last tier' },
    'チケット / 解放状態': { ja: 'チケット / 解放状態', en: 'Tickets / unlock state' },
    'Hyperチケット名': { ja: 'Hyperチケット名', en: 'Hyper ticket name' },
    'Freeチケット名': { ja: 'Freeチケット名', en: 'Free ticket name' },
    'HyperRank所持 (Hyper枠を解放)': { ja: 'HyperRank所持 (Hyper枠を解放)', en: 'Owns HyperRank (unlocks the Hyper rail)' },
    'クレーム済みティア (まで)': { ja: 'クレーム済みティア (まで)', en: 'Claimed tiers (up to)' },
    'クレーム済みティア': { ja: 'クレーム済みティア', en: 'Claimed tiers' },
    'まとめて解放 価格': { ja: 'まとめて解放 価格', en: 'Unlock-all price' },
    '「Unlock all」ボタンを表示': { ja: '「Unlock all」ボタンを表示', en: 'Show "Unlock all" button' },
    '「Get HyperRank」ボタンを表示 (未所持時)': { ja: '「Get HyperRank」ボタンを表示 (未所持時)', en: 'Show "Get HyperRank" button (when not owned)' },
    'プロモバナー (下部)': { ja: 'プロモバナー (下部)', en: 'Promo banner (bottom)' },
    'バナーを表示': { ja: 'バナーを表示', en: 'Show banner' },
    'バナーの種類': { ja: 'バナーの種類', en: 'Banner type' },
    'コスメパック広告': { ja: 'コスメパック広告', en: 'Cosmetic pack ad' },
    'HyperRank広告': { ja: 'HyperRank広告', en: 'HyperRank ad' },
    'パック名': { ja: 'パック名', en: 'Pack name' },
    'アイテム数': { ja: 'アイテム数', en: 'Item count' },
    'CTA文言': { ja: 'CTA文言', en: 'CTA label' },
    'サブタイトル': { ja: 'サブタイトル', en: 'Subtitle' },
    'ボタン文言': { ja: 'ボタン文言', en: 'Button label' },
    '特典行 (テーブル内の文言)': { ja: '特典行 (テーブル内の文言)', en: 'Perk rows (table text)' },
    'キャラ': { ja: 'キャラ', en: 'Char ' },
    'スタイル': { ja: 'スタイル', en: 'Style' },
    '青 (Hyper)': { ja: '青 (Hyper)', en: 'Blue (Hyper)' },
    '金 (Super)': { ja: '金 (Super)', en: 'Gold (Super)' },
    '青': { ja: '青', en: 'Blue' },
    '金': { ja: '金', en: 'Gold' },
    // BP 報酬エディタ
    'コスメ画像': { ja: 'コスメ画像', en: 'Cosmetic image' },
    'キャラ重ね (セット+パーツ)': { ja: 'キャラ重ね (セット+パーツ)', en: 'Character stack (set + parts)' },
    'エフェクト背景': { ja: 'エフェクト背景', en: 'Effect background' },
    'XPブースト': { ja: 'XPブースト', en: 'XP boost' },
    'ゲーム通貨': { ja: 'ゲーム通貨', en: 'Game currency' },
    'SuperGemsボーナス': { ja: 'SuperGemsボーナス', en: 'SuperGems bonus' },
    'キャラセット (パーツは同じセット内だけ選べます)': { ja: 'キャラセット (パーツは同じセット内だけ選べます)', en: 'Character set (parts only combine within the same set)' },
    'エフェクト': { ja: 'エフェクト', en: 'Effect' },
    '倍率': { ja: '倍率', en: 'Multiplier' },
    '顔': { ja: '顔', en: 'Face' },
    '体': { ja: '体', en: 'Body' },
    '帽子': { ja: '帽子', en: 'Hat' },
    'ズボン': { ja: 'ズボン', en: 'Trousers' },
    '靴': { ja: '靴', en: 'Shoes' },
    // ---- 領域ラベル (ゲーム画面ホバー) ----
    '購入ボタン': { ja: '購入ボタン', en: 'Buy button' },
    'ウォレット': { ja: 'ウォレット', en: 'Wallet' },
    'タイル特典リスト': { ja: 'タイル特典リスト', en: 'Tile perk list' },
    'ランクタイル': { ja: 'ランクタイル', en: 'Rank tile' },
    'ネームタグ / ランク': { ja: 'ネームタグ / ランク', en: 'Nametag / rank' },
    'スキン / コスメ': { ja: 'スキン / コスメ', en: 'Skin / cosmetics' },
    'Block Pass 紹介タイル': { ja: 'Block Pass 紹介タイル', en: 'Block Pass tile' },
    'Block Pass 紹介報酬': { ja: 'Block Pass 紹介報酬', en: 'Block Pass rewards' },
    'Block Pass 紹介タイトル': { ja: 'Block Pass 紹介タイトル', en: 'Block Pass teaser title' },
    'Block Pass 紹介期間': { ja: 'Block Pass 紹介期間', en: 'Block Pass teaser period' },
    '注記': { ja: '注記', en: 'Note' },
    'プロモバナー': { ja: 'プロモバナー', en: 'Promo banner' },
    'Block Pass タイトル': { ja: 'Block Pass タイトル', en: 'Block Pass title' },
    'XP / 進捗バー': { ja: 'XP / 進捗バー', en: 'XP / progress bar' },
    'ヒント / 注記': { ja: 'ヒント / 注記', en: 'Hints / notes' },
    'Hyper チケット': { ja: 'Hyper チケット', en: 'Hyper ticket' },
    'Free チケット': { ja: 'Free チケット', en: 'Free ticket' },
    'ティア報酬': { ja: 'ティア報酬', en: 'Tier rewards' },
    'まとめて解放': { ja: 'まとめて解放', en: 'Unlock all' },
    '背景グラデ (ランク)': { ja: '背景グラデ (ランク)', en: 'Background gradient (Ranks)' },
    // ---- トースト / ダイアログ / ドック ----
    '画像を保存': { ja: '画像を保存', en: 'Save image' },
    '画像をコピー': { ja: '画像をコピー', en: 'Copy image' },
    'モバイル': { ja: 'モバイル', en: 'Mobile' },
    'ランダム生成': { ja: 'ランダム生成', en: 'Randomize' },
    '全体': { ja: '全体', en: 'Everything' },
    'をランダムにしました': { ja: 'をランダムにしました', en: 'randomized' },
    'PNG を保存しました': { ja: 'PNG を保存しました', en: 'PNG saved' },
    '画像をクリップボードにコピーしました': { ja: '画像をクリップボードにコピーしました', en: 'Image copied to clipboard' },
    'このブラウザはクリップボード画像コピーに未対応です': { ja: 'このブラウザはクリップボード画像コピーに未対応です', en: 'This browser does not support copying images to the clipboard' },
    'コピーに失敗しました': { ja: 'コピーに失敗しました', en: 'Copy failed' },
    '生成中...': { ja: '生成中...', en: 'Generating...' },
    '初期値に戻しました': { ja: '初期値に戻しました', en: 'Reset to defaults' },
    '保存に失敗しました': { ja: '保存に失敗しました', en: 'Save failed' },
    '最後のランクは削除できません': { ja: '最後のランクは削除できません', en: 'You cannot delete the last rank' },
    '最後のティアは削除できません': { ja: '最後のティアは削除できません', en: 'You cannot delete the last tier' },
    'リセットする': { ja: 'リセットする', en: 'Reset' },
    '編集内容をすべて初期値に戻します。<br>自動保存された内容も消去されます。': { ja: '編集内容をすべて初期値に戻します。<br>自動保存された内容も消去されます。', en: 'This resets all edits to their defaults.<br>Saved data will also be cleared.' },
    'を複製しました': { ja: 'を複製しました', en: 'duplicated' },
    '3Dプレビューを初期化できませんでした': { ja: '3Dプレビューを初期化できませんでした', en: 'Failed to initialize the 3D preview' },
    '保存用ページの起動がタイムアウトしました': { ja: '保存用ページの起動がタイムアウトしました', en: 'Timed out loading the export page' }
  };
  function t(key) {
    const e = I18N[key];
    if (!e) return key;
    return (LANG === 'en' ? (e.en || e.ja) : e.ja) || key;
  }
  function detectLang() {
    try {
      const m = /(?:^|;\s*)rgLang=(ja|en)/.exec(document.cookie || '');
      if (m) return m[1];
    } catch (e) { /* ignore */ }
    try {
      const v = localStorage.getItem('rgLang');
      if (v === 'ja' || v === 'en') return v;
    } catch (e) { /* ignore */ }
    return 'ja';
  }
  LANG = detectLang();
  // 「X を編集 / Edit X」形式 — 言語ごとの語順に合わせる
  function fmtEdit(label) { return LANG === 'en' ? 'Edit ' + label : label + 'を編集'; }
  function fmtDup(label) { return LANG === 'en' ? 'Duplicate ' + label : label + 'を複製'; }
  function fmtRand(label) { return LANG === 'en' ? 'Randomize ' + label : label + 'をランダム'; }
  function setLang(lang) {
    if (lang !== 'ja' && lang !== 'en') return;
    if (lang === LANG) return;
    LANG = lang;
    try { document.cookie = 'rgLang=' + lang + ';path=/;max-age=31536000'; } catch (e) { /* ignore */ }
    try { localStorage.setItem('rgLang', lang); } catch (e) { /* ignore */ }
    applyLang();
  }
  // 言語切替: パネルと保存ドックを現在のタブを保ったまま再構築
  function applyLang() {
    document.documentElement.setAttribute('lang', LANG === 'en' ? 'en' : 'ja');
    const panel = $('#rankgenPanel');
    if (panel) {
      const top = panel._curTop || 'store';
      const sub = panel._curSub || 'basic';
      panel.innerHTML = panelHtml();
      bindPanel();
      buildSkinPicker();
      updatePanelInputs();
      syncPanelTop(top);
      openPanelTab(top, sub);
      ensurePanelGrip();   // パネル再構築で消えた境界を復元
    }
    const dock = document.getElementById('rgSaveDock');
    if (dock) { dock.remove(); buildSaveDock(); }
    const menu = document.getElementById('rgRSMenu');
    if (menu) menu.remove();
  }

  // ============================= デフォルトState =============================
  function defaultRank() {
    return {
      kind: 'hyper',   // 'hyper' | 'super' (詳細ページ/タイルのスタイル)
      title: 'HyperRank',
      titleIcon: '',   // '' = 既定ロゴ (稲妻) / それ以外は ICONS のキー
      titleIconColor: '',   // '' = 既定の見た目 / '#rrggbb' = ランク名横アイコンの色
      subscribe: 'Subscribe · $11.99/month',
      saveBadge: 'Save 32%',
      buyLabel: 'Buy 30 days',
      buyPrice: '1,600',
      colors: {
        grad0: '#1a1f2e', grad1: '#222a9f', grad2: '#2e80ee', grad3: '#2671d7',
        hyper: '#3fd2f2', tile: '#3c4b68', icon: '#85baff', free: '#cfcfcf', border: '#4f94f1',
        // テキスト / パーツ (既定値 = 本家の固定色 — 変えない限り見た目は変わらない)
        title: '#ffffff', perkText: '#ffffff', subText: '#cfcfcf', groupTitle: '#cfcfcf',
        iconRing: '#2671d7', saveBg: '#1dd06d', saveText: '#1a1f2e',
        // 購読 (HyperButton) / 購入 (DarkBlueButton) の既定値 = 本家 CSS 変数の素色
        subBtn: '#2e80ee', buyBtn: '#3c4b68'
      },
      // ストアトップのランクタイルに並ぶ特典リスト (本家ストアDOMと同一)
      tilePerks: [
        { icon: 'house', label: 'More homes & protectors', rainbow: false },
        { icon: 'crown', label: 'Block Pass Hyper track', rainbow: false },
        { icon: 'palette', label: 'Colourful names', rainbow: true },
        { icon: 'shirt', label: 'Unlock capes', rainbow: false },
        { icon: 'user', label: 'HyperRank nametag', rainbow: false },
        { icon: 'plus', label: 'No adverts & 6 more', rainbow: false }
      ],
      groups: [
        { title: 'Survival & Classic', sub: '', wide: false, items: [
          { icon: 'house', label: 'Homes', sub: '', free: '3', hyper: '7' },
          { icon: 'shield-halved', label: 'Protectors', sub: '', free: '8', hyper: '16' },
          { icon: 'moon', label: 'Protector time', sub: 'Days while offline', free: '30', hyper: '90' }
        ] },
        { title: 'SMP', sub: 'also Skyblock & Worlds', wide: false, items: [
          { icon: 'hand-holding-box', label: 'Market listings', sub: '', free: '50', hyper: '120' },
          { icon: 'cart-shopping', label: 'Buy orders', sub: '', free: '30', hyper: '70' }
        ] },
        { title: '', sub: '', wide: true, items: [
          { icon: 'flag', label: 'Map vote power', sub: 'Session-based games, e.g.\u00a0Bedwars', free: '×1', hyper: '×2' },
          { icon: 'grid-2', label: 'Plots', sub: '', free: '5', hyper: '12' },
          { icon: 'user-group', label: 'Friends', sub: '', free: '100', hyper: '200' }
        ] }
      ],
      tiles: [
        { icon: 'palette', title: 'Colourful names', sub: "Pick your name's colour", rainbow: true },
        { icon: 'shirt', title: 'Unlock capes', sub: 'Wear any cape' },
        { icon: 'user', title: 'HyperRank nametag', sub: 'The logo by your name' },
        { icon: 'eye-slash', title: 'No adverts', sub: 'Play without breaks' }
      ],
      // 詳細ページ内の Block Pass 紹介タイル
      bp: {
        title: 'Block Pass · Christmas: Hyper track',
        sub: '20 tiers · ends January 1',
        rewards: [
          { name: 'Reindeer Pet', img: 'pet_brown_reindeer_preview', aurora: false, hyper: true },
          { name: 'Aurora Borealis Profile Effect', img: '', aurora: true, hyper: true },
          { name: 'Skis', img: 'shoes_21_preview', aurora: false, hyper: true },
          { name: 'Chill Bill 4/4: Snow', img: 'character_snowman_preview', aurora: false, hyper: true }
        ],
        more: '+2',
        facts: [
          { icon: 'angles-up', text: '4× XP boosts, not 2×' },
          { icon: 'lock-open', text: "Hyper rewards from tiers you've already reached unlock at once" }
        ]
      }
    };
  }

  // SuperRank 既定値 — 本家バンドルCSS (rnibpp.98 .StoreSuperRankTile / .StoreSuperRankTitle) 準拠の金色
  function defaultSuperRank() {
    const r = defaultRank();
    r.kind = 'super';
    r.title = 'SuperRank';
    r.subscribe = 'Subscribe · $4.99/month';
    r.saveBadge = 'Save 17%';
    r.buyPrice = '800';
    r.colors = {
      grad0: '#3d2a00', grad1: '#6e4800', grad2: '#e6b84d', grad3: '#745309',
      hyper: '#fcd373', tile: '#3c4b68', icon: '#ffd666', free: '#cfcfcf', border: '#b6830e',
      title: '#fcd373', perkText: '#ffffff', subText: '#cfcfcf', groupTitle: '#cfcfcf',
      iconRing: '#2671d7', saveBg: '#1dd06d', saveText: '#1a1f2e',
      subBtn: '#2e80ee', buyBtn: '#3c4b68'
    };
    r.tilePerks = [
      { icon: 'house', label: 'More homes & protectors', rainbow: false },
      { icon: 'bolt', label: 'Block Pass extra rewards', rainbow: false },
      { icon: 'palette', label: 'Colourful names', rainbow: true },
      { icon: 'shirt', label: 'Unlock capes', rainbow: false },
      { icon: 'user', label: 'SuperRank nametag', rainbow: false },
      { icon: 'plus', label: 'No adverts & 6 more', rainbow: false }
    ];
    r.tiles = [
      { icon: 'palette', title: 'Colourful names', sub: "Pick your name's colour", rainbow: true },
      { icon: 'shirt', title: 'Unlock capes', sub: 'Wear any cape' },
      { icon: 'user', title: 'SuperRank nametag', sub: 'The logo by your name' },
      { icon: 'eye-slash', title: 'No adverts', sub: 'Play without breaks' }
    ];
    r.bp.title = 'Block Pass · Christmas: extra rewards';
    r.bp.rewards = [
      { name: 'Gold Gem Bonus', img: '', aurora: false, hyper: true },
      { name: '2× XP boosts', img: '', aurora: false, hyper: true },
      { name: 'Super cape', img: 'cape_super_preview', aurora: false, hyper: true }
    ];
    r.bp.facts = [
      { icon: 'angles-up', text: '2× XP boosts' },
      { icon: 'lock-open', text: "Extra rewards from tiers you've already reached unlock at once" }
    ];
    return r;
  }

  function defaultState() {
    return {
      wallet: '1,600',
      plus: true,
      storeNew: false,
      nametag: 'UnrulyPenguin77',
      nameColour: 'default',           // パレットキー または #rrggbb
      // ネームタグのランクリスト (本家: ranks 配列 — hyper は重複して複数付け可能)
      ntRanks: [{ id: 'hyper' }],
      ntSel: 0,                         // 編集中のランク行
      nametagOpts: { bg: '#22283b' },   // ネームタグ背景色
      // 画面全体の背景 (上下でグラデにもできる)
      bg: { top: '#22283b', bottom: '#22283b' },
      // Block Pass 画面のテーマ色 (ゴールド進捗 / ティアノード / 道)
      bpColors: { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e' },
      // 上部メニュータブのタイトル (空文字 = 既定ラベル / bpEmoji 空文字 = 絵文字なし)
      tabTitles: { settings: '', player: '', social: '', blockpass: '', achievements: '', store: '', bpEmoji: '🎅' },
      screen: 'store',        // 'store' | 'blockpass'
      storeView: 'detail',    // 'home' | 'detail'
      activeRank: 0,
      ranks: [defaultRank(), defaultSuperRank()],
      skin: {
        // 本家ストア表示中のキャラ (seasonPass1 Snowman セット) と同一
        skin: 'skin_7', head: 'head_22', eyebrows: 'eyebrows_0', eyes: 'eyes_11',
        hat: 'hat_37', back: 'back_none', body: 'body_48', legs: 'legs_32', shoes: 'shoes_21',
        hands: 'hands_0', cape: 'cape_none', pet: 'pet_brown_reindeer', aura: 'aura_none', walk: 'walk_none'
      },
      bp: null   // boot() で assets/bp_default.json から読み込み
    };
  }

  // ---- localStorage (編集内容の自動保存) ----
  const LS_KEY = 'rankgenState_v1';
  let saveTimer = null;

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1 || !Array.isArray(d.ranks) || !d.ranks.length || !d.bp) return null;
      return d;
    } catch (e) { return null; }
  }

  // ---- 保存データのサニタイズ (旧バグで '#'-無しHEXが保存されている場合の修復) ----
  function normHex(v, fallback) {
    if (typeof v !== 'string') return fallback;
    const s = v.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(s)) return '#' + s.toLowerCase();
    if (/^[0-9a-fA-F]{3}$/.test(s)) return '#' + s.replace(/./g, c => c + c).toLowerCase();
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : fallback;
  }

  function sanitizeState() {
    if (!state) return;
    // エディタ幅 (右端の境界ドラッグ)
    if (state.panelW != null) {
      const w = Math.round(+state.panelW);
      if (isFinite(w) && w >= 250 && w <= 640) state.panelW = w;
      else delete state.panelW;
    }
    // 上部メニュータブのタイトル (旧データには無い)
    if (!state.tabTitles || typeof state.tabTitles !== 'object') state.tabTitles = {};
    // 歩き方 (walk) は後から追加されたスロット。旧保存データには無いので既定値を補う
    if (!state.skin || typeof state.skin !== 'object') state.skin = defaultState().skin;
    if (typeof state.skin.walk !== 'string') state.skin.walk = 'walk_none';
    for (const k of TAB_KEYS) {
      if (typeof state.tabTitles[k] !== 'string') state.tabTitles[k] = '';
      state.tabTitles[k] = state.tabTitles[k].slice(0, 40);
    }
    if (typeof state.tabTitles.bpEmoji !== 'string') state.tabTitles.bpEmoji = '🎅';
    state.tabTitles.bpEmoji = Array.from(state.tabTitles.bpEmoji.trim()).slice(0, 8).join('');
    // 画面全体の背景色 / Block Pass テーマ色 (旧データには無い)
    if (!state.bg || typeof state.bg !== 'object') state.bg = {};
    state.bg.top = normHex(state.bg.top, '#22283b');
    state.bg.bottom = normHex(state.bg.bottom, '#22283b');
    state.bg.bar = state.bg.bar ? normHex(state.bg.bar, '') : '';
    if (!state.bpColors || typeof state.bpColors !== 'object') state.bpColors = {};
    state.bpColors.accent = normHex(state.bpColors.accent, '#ffb914');
    state.bpColors.node = normHex(state.bpColors.node, '#1a1f2e');
    state.bpColors.road = normHex(state.bpColors.road, '#1a1f2e');
    state.bpColors.header = state.bpColors.header ? normHex(state.bpColors.header, '') : '';
    // ストアの固定色 (ゴールド強調 / おまけバッジ / セール帯 / 閉じる × ボタン)。
    // 空 = 本家の素色 (#ffb914 / #1dd06d / 放射グラデ / #e34f4f) のまま
    if (!state.storeColors || typeof state.storeColors !== 'object') state.storeColors = {};
    state.storeColors.accent = state.storeColors.accent ? normHex(state.storeColors.accent, '') : '';
    state.storeColors.split = state.storeColors.split ? normHex(state.storeColors.split, '') : '';
    state.storeColors.banner = state.storeColors.banner ? normHex(state.storeColors.banner, '') : '';
    state.storeColors.close = state.storeColors.close ? normHex(state.storeColors.close, '') : '';
    // ネームタグランク (本家モジュール 703 ZU のランク定義と同一)
    if (!Array.isArray(state.ntRanks)) {
      // 旧データ (nametagOpts.badge / badgeTop / badgeBottom) からの移行:
      // badge=true → [hyper] 1個 (旧カスタムグラデも引き継ぐ)
      const old = state.nametagOpts || {};
      const hy = { id: 'hyper' };
      const t = normHex(old.badgeTop, ''), b = normHex(old.badgeBottom, '');
      if (t && t !== '#62a8ff') hy.top = t;
      if (b && b !== '#3550e6') hy.bottom = b;
      state.ntRanks = old.badge === false ? [] : [hy];
    }
    const NT_DEFS = (window.BloxdCharPreview && window.BloxdCharPreview.NT_RANKS) || {};
    state.ntRanks = state.ntRanks.filter(r => r && NT_DEFS[r.id]).map(r => {
      const def = NT_DEFS[r.id];
      const e = { id: r.id };
      if (def.hyper) {
        e.top = normHex(r.top, undefined);
        e.bottom = normHex(r.bottom, undefined);
      } else {
        e.main = normHex(r.main, undefined);
        e.shadow = normHex(r.shadow, undefined);
      }
      return e;
    });
    if (typeof state.ntSel !== 'number' || state.ntSel < 0 || state.ntSel >= state.ntRanks.length) {
      state.ntSel = state.ntRanks.length ? 0 : -1;
    }
    // ネームタグ背景色
    if (state.nametagOpts) {
      state.nametagOpts.bg = normHex(state.nametagOpts.bg, '#22283b');
      delete state.nametagOpts.badge;
      delete state.nametagOpts.badgeTop;
      delete state.nametagOpts.badgeBottom;
    }
    if (typeof state.nameColour === 'string' && /^[0-9a-fA-F]{6}$/.test(state.nameColour)) {
      state.nameColour = '#' + state.nameColour.toLowerCase();
    }
    // ランク
    for (const r of (state.ranks || [])) {
      if (!r) continue;
      if (r.kind !== 'super') r.kind = 'hyper';
      // 旧保存データ (titleIcon 無し/不正値) は既定ロゴに戻す
      if (typeof r.titleIcon !== 'string' || (r.titleIcon && !ICONS[r.titleIcon])) r.titleIcon = '';
      // 旧保存データ (titleIconColor 無し/不正値) は未設定 (既定の見た目) に戻す
      r.titleIconColor = normHex(r.titleIconColor, '');
      const fb = r.kind === 'super' ? defaultSuperRank().colors : defaultRank().colors;
      if (!r.colors) r.colors = Object.assign({}, fb);
      for (const k of Object.keys(fb)) {
        if (k === 'tile') { if (!/^#/.test(r.colors[k] || '')) r.colors[k] = fb[k]; continue; }
        r.colors[k] = normHex(r.colors[k], fb[k]);
      }
    }
    // 旧バージョン保存データへの SuperRank 既定追加 (一度だけ)
    if (!state.superMigrated) {
      state.superMigrated = true;
      if (!(state.ranks || []).some(r => r && r.kind === 'super')) {
        state.ranks.push(defaultSuperRank());
      }
    }
  }

  function persistState() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(writeStateNow, 350);
  }
  function writeStateNow() {
    try {
      const d = Object.assign({}, state, { v: 1 });
      d.bpEditTier = Math.min(bpEditTier, state.bp.columns.length - 1);
      localStorage.setItem(LS_KEY, JSON.stringify(d));
      flashSaveState();
    } catch (e) { /* quota など */ }
  }

  function flashSaveState() {
    const el = $('#rgSaveState');
    if (!el) return;
    el.textContent = t('保存済み');
    el.classList.add('rgSavedFlash');
    setTimeout(() => { el.classList.remove('rgSavedFlash'); el.textContent = t('自動保存 ON'); }, 1200);
  }

  // ---- XP ⇔ 進捗バー ⇔ ティア の双方向連動 ----
  function bpNum(v, dflt) {
    const n = parseInt(String(v).replace(/[,\s]/g, ''), 10);
    return isNaN(n) ? dflt : n;
  }

  function bpMigrateHeader(h) {
    if (!h) return;
    if (h.xpPerTier == null) {
      const m = /^\s*([\d,]+)\s*\/\s*([\d,]+)/.exec(String(h.xpText || ''));
      h.xp = m ? Math.max(0, bpNum(m[1], 0)) : 0;
      h.xpPerTier = m ? Math.max(1, bpNum(m[2], 1400)) : 1400;
    }
    h.xp = Math.max(0, bpNum(h.xp, 0));
    h.xpPerTier = Math.max(1, bpNum(h.xpPerTier, 1400));
  }

  function bpXpSync(source, rawVal) {
    const bp = state.bp, h = bp.header;
    const N = Math.max(1, bp.columns.length);
    // 正規化 (文字列で入ってくる場合があるため数値へ)
    h.xpPerTier = Math.max(1, bpNum(h.xpPerTier, 1400));
    h.xp = Math.max(0, bpNum(h.xp, 0));
    h.tier = Math.max(0, bpNum(h.tier, 0));
    const per = h.xpPerTier;
    if (source === 'tier') {
      h.tier = Math.max(0, Math.min(N, bpNum(rawVal, h.tier)));
    } else if (source === 'xp') {
      h.xp = Math.max(0, Math.min(per, bpNum(rawVal, 0)));
      // XP が満タンに達したら次のティアへロール (最終ティアで止まる)
      while (h.xp >= per && h.tier < N) { h.xp -= per; h.tier++; }
      if (h.tier >= N) { h.tier = N; h.xp = Math.min(h.xp, per); }
    } else if (source === 'total') {
      let total = Math.max(0, bpNum(rawVal, 0));
      total = Math.min(total, N * per);
      h.tier = Math.min(Math.floor(total / per), N);
      h.xp = total - h.tier * per;
    } else if (source === 'per') {
      h.xp = Math.min(Math.max(0, bpNum(h.xp, 0)), per);
    } else if (source === 'xpText') {
      const m = /^\s*([\d,]+)\s*\/\s*([\d,]+)\s*(?:XP)?\s*$/i.exec(String(rawVal || ''));
      if (m) {
        h.xpTextCustom = null;
        h.xp = Math.max(0, bpNum(m[1], 0));
        h.xpPerTier = Math.max(1, bpNum(m[2], 1400));
        const p2 = h.xpPerTier;
        while (h.xp >= p2 && h.tier < N) { h.xp -= p2; h.tier++; }
      } else {
        h.xpTextCustom = String(rawVal);   // 自由記述 (次のXP変更で自動生成に戻る)
      }
    }
    // 派生値: 進捗バー / 次ティア / XP表示 (xpPerTier を変更するブランチ (xpText) の後で再計算)
    const perNow = Math.max(1, bpNum(h.xpPerTier, 1400));
    h.barPct = Math.max(0, Math.min(100, (h.xp / perNow) * 100));
    h.nextTier = String(Math.min(h.tier + 1, N));
    h.xpText = (h.xpTextCustom != null)
      ? h.xpTextCustom
      : (h.xp.toLocaleString('en-US') + ' / ' + perNow.toLocaleString('en-US') + ' XP');
  }

  // ============================= 本家DOM抽出テンプレ =============================
  // Block Pass の報酬背景エフェクト (本家DOMからそのまま抽出)
  const PACK_EFFECTS = {
    candyCane: '<div class="CandyCanePackBackground PackBackground PackBackgroundSimple"><div class="CandyCanePackBackgroundInner"><div class="CandyCanePeppermint" style="left: 32%; top: 56%; width: 36cqh; height: 36cqh;"></div><div class="CandyCaneWrap" style="left: 20%; top: 6%; transform: rotate(-18deg) scaleX(-1);"><div class="CandyCane" style="height: 80cqh; animation-delay: 0s; animation-duration: 3.2s;"></div></div><div class="CandyCaneWrap" style="left: 50%; top: 6%; transform: rotate(18deg);"><div class="CandyCane" style="height: 80cqh; animation-delay: 0s; animation-duration: 3.2s;"></div></div></div></div>',
    snowflakes: '<div class="SnowflakesPackBackground PackBackground PackBackgroundSimple"><div class="SnowflakesPackBackgroundInner"><div class="SnowflakesSnowLayer SnowflakesSnowFar"></div><div class="SnowflakesCrystal" style="left: 13%; top: 13%; width: 74cqw;"><div class="SnowflakesCrystalSpin" style="animation-duration: 40s; animation-direction: normal;"></div></div><div class="SnowflakesGlint" style="left: 10%; top: 12%; width: 14cqh; height: 14cqh; animation-delay: 0s;"></div><div class="SnowflakesGlint" style="left: 78%; top: 76%; width: 11cqh; height: 11cqh; animation-delay: 0s;"></div><div class="SnowflakesSheen"></div></div></div>',
    jingleBells: '<div class="JingleBellsPackBackground PackBackground PackBackgroundSimple"><div class="JingleBellsPackBackgroundInner"><div class="JingleGarlands JingleGarlandsIcon"><div class="JingleGarland"><div class="JingleSwag"><div class="JingleSwagGarland"></div><div class="JingleBow"></div><div class="JingleBow JingleBowEnd"></div><div class="JingleSwagHang JingleBellPair"><div class="JingleBell"></div><div class="JingleBell"></div></div></div></div></div></div></div>',
    aurora: '<div class="AuroraPackBackground PackBackground PackBackgroundSimple"><div class="AuroraPackBackgroundInner"><div class="AuroraStar" style="left: 10%; top: 14%; width: 9cqh; height: 9cqh; animation-delay: 0s; animation-duration: 2.2s;"></div><div class="AuroraStar" style="left: 34%; top: 6%; width: 7cqh; height: 7cqh; animation-delay: 0s; animation-duration: 2.6s;"></div><div class="AuroraStar" style="left: 72%; top: 10%; width: 10cqh; height: 10cqh; animation-delay: 0s; animation-duration: 3s;"></div><div class="AuroraStar" style="left: 86%; top: 36%; width: 7cqh; height: 7cqh; animation-delay: 0s; animation-duration: 3.4s;"></div><div class="AuroraStar" style="left: 20%; top: 56%; width: 7cqh; height: 7cqh; animation-delay: 0s; animation-duration: 3.8s;"></div><div class="AuroraStar" style="left: 58%; top: 62%; width: 8cqh; height: 8cqh; animation-delay: 0s; animation-duration: 2.2s;"></div><div class="AuroraCurtain AuroraCurtainViolet"></div><div class="AuroraCurtain AuroraCurtainGreen"></div><div class="AuroraCurtain AuroraCurtainCyan"></div><div class="AuroraSparkle" style="left: 46%; top: 24%; width: 26cqh; height: 26cqh; animation-delay: 0s;"></div><div class="AuroraRidge"></div></div></div>'
  };

  // ============================= 初期化 =============================
  // 起動中ベール (#rgBoot) は bootInner が成功しても失敗しても必ず外す
  async function boot() {
    try {
      await bootInner();
    } catch (e) {
      console.error('boot failed', e);
    } finally {
      window.__rgBooted = true;
      hideBootVeil();
    }
  }
  function hideBootVeil() {
    const v = document.getElementById('rgBoot');
    if (!v) return;
    v.classList.add('rgBootHide');
    setTimeout(() => { if (v.parentNode) v.remove(); }, 300);
  }
  async function bootInner() {
    state = defaultState();

    // 本家 DOM から SVG アイコンを収集 + FAアイコンセット
    collectIcons();
    try {
      const fa = await fetch('assets/fa_icons.json').then(r => r.json());
      for (const [name, def] of Object.entries(fa)) {
        if (!ICONS[name]) ICONS[name] = { vb: '0 0 ' + def.w + ' ' + def.h, d: def.d };
      }
    } catch (e) { console.warn('fa icons load failed', e); }

    // データ読み込み
    const [cos, am, pets, bpDef] = await Promise.all([
      fetch('assets/cosmetics.json').then(r => r.json()),
      fetch('assets/atlas_map.json').then(r => r.json()),
      fetch('assets/pet_defs.json').then(r => r.json()).catch(() => ({})),
      fetch('assets/bp_default.json').then(r => r.json()).catch(() => null)
    ]);
    COSMETICS = cos; ATLAS_MAP = am; PET_DEFS = pets;
    BP_DEFAULT = bpDef;
    state.bp = bpDef ? JSON.parse(JSON.stringify(bpDef)) : fallbackBp();
    // プロモバナーの既定値 (bp_default.json に無い場合)
    state.bp.promo = Object.assign(
      { show: true, type: 'pack', name: 'High Society', count: '16 Items', cta: 'View in Store',
        chars: ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'] },
      state.bp.promo || {});
    bpMigrateHeader(state.bp.header);
    bpXpSync();

    // 保存済みの編集内容を復元 (自動保存)
    const saved = loadSavedState();
    if (saved) {
      const scr = saved.screen, view = saved.storeView;
      state = Object.assign(state, saved);
      // 旧バージョン保存データ (ntRanks 無し) は nametagOpts.badge から移行するため
      // 既定値の ntRanks を落としてから sanitizeState で変換する
      if (!('ntRanks' in saved)) delete state.ntRanks;
      if (!('ntSel' in saved)) delete state.ntSel;
      delete state.v;
      bpMigrateHeader(state.bp && state.bp.header);
      bpXpSync();
      sanitizeState();
      state.activeRank = Math.min(state.activeRank || 0, state.ranks.length - 1);
      bpEditTier = Math.min(bpEditTier, state.bp.columns.length - 1);
      if (scr === 'blockpass' || scr === 'store') state.screen = scr;
      if (view === 'home' || view === 'detail') state.storeView = view;
      if (!state.nametagOpts) state.nametagOpts = defaultState().nametagOpts;
    } else {
      sanitizeState();   // 既定値も常に正規化
    }

    // プロモバナーのホスト (本家DOM位置: EverythingMenuBody の直後)
    const menuBody = document.querySelector('.EverythingMenuBody');
    if (menuBody && !document.getElementById('rankgenBanner')) {
      const banner = document.createElement('div');
      banner.className = 'EverythingMenuBannerDiv';
      banner.id = 'rankgenBanner';
      banner.style.display = 'none';
      menuBody.insertAdjacentElement('afterend', banner);
    }

    // エディタ幅 (境界ドラッグで変更した場合) を先に反映 — 初期描画のちらつき防止
    if (!SHOT_MODE && state.panelW) applyPanelW(state.panelW, false);

    if (!SHOT_MODE) buildPanel();   // 撮影用ページにはエディタパネル不要
    wirePage();

    // 3D プレビュー
    const holder = $('#rankgenStage3d');
    if (holder) {
      const canvas = document.createElement('canvas');
      holder.appendChild(canvas);
      preview = new BloxdCharPreview(canvas, {});
      window.__rankgenPreview = preview;
      // 保存用ショット (iframe) でも同じ 3D が必要 — 準備完了を promise で共有
      const pReady = preview.init().then(() => applySkin());
      window.__rgPreviewReady = pReady.then(() => true, () => false);
      pReady.catch(e => {
        console.warn('3D init failed', e);
        holder.innerHTML = '<div class="RankGen3dError">3Dプレビューを初期化できませんでした</div>';
      });
      // ネームタグ編集ホット領域 (ネームタグ実位置に追従) — 撮影用ページには不要
      if (!SHOT_MODE) {
        ensureNtHot();
        window.addEventListener('resize', () => updateNtHotRect());
        setInterval(updateNtHotRect, 500);
        // 3D回転ドラッグ中もハイライトがネームタグに張り付くよう毎フレーム追従 (間引き)
        let _ntHotLast = 0;
        preview.onAfterRender = () => {
          const now = performance.now();
          if (now - _ntHotLast < 66) return;
          _ntHotLast = now;
          updateNtHotRect();
        };
      }
      // ビューポート切替 (本家 StorePortrait クラス等) でステージ寸法が変わっても
      // キャンバスが追従するよう (window resize 以外のレイアウト変化を拾う)
      if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
          try { preview.engine.resize(); } catch (e) { /* 初期化前は無視 */ }
          updateNtHotRect();
        });
        ro.observe(holder.closest('.HyperRankStageLive') || holder);
      }
    }

    // モバイル下シート: 折りたたみ時に見せる高さ = ヘッダー実測高 (CSS の --rgPeek)
    if (window.ResizeObserver) {
      const head = document.querySelector('#rankgenPanel .rgHead');
      if (head) new ResizeObserver(() => {
        document.documentElement.style.setProperty('--rgPeek', Math.ceil(head.getBoundingClientRect().height) + 'px');
      }).observe(head);
    }
    syncStoreResponsive();

    setScreen(state.screen === 'blockpass' ? 'blockpass' : 'store');
    if (state.screen === 'store' && state.storeView === 'home') setStoreView('home');
    applyAll();
    startClock();
    if (!SHOT_MODE) initEditorChrome();   // Canva風: ホバー枠 / 右クリックメニュー / 保存ドック
    document.title = 'HyperRank - bloxd.io (Rank Generator)';
    // ショットモード (?rgShot=1): 親ページ (保存元) から呼ぶ撮影準備フックを公開
    if (SHOT_MODE) {
      document.documentElement.classList.add('rgShot');
      window.__rgShotPrepare = shotPrepare;
    }
  }

  function fallbackBp() {
    // bp_default.json が取れない場合の最小フォールバック
    return {
      header: { title: 'Block Pass · Christmas', tier: 0, barPct: 0, xpText: '0 / 1400 XP', nextTier: '1', timeLeft: 'Ends in 28d 21h', hint: 'Play any game to earn XP', guest: 'Log in to keep your pass progress', ticketHyper: 'Hyper', ticketFree: 'Free', unlockPrice: '5,500' },
      hyperOwned: false, claimedUpTo: 0, upsell: true, unlockAll: true,
      columns: [], promo: { show: true, name: 'High Society', count: '16 Items', cta: 'View in Store', chars: ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'] }
    };
  }

  function collectIcons() {
    const svgs = document.querySelectorAll('svg[data-icon]');
    const seen = {};
    for (const s of svgs) {
      const name = s.getAttribute('data-icon');
      if (!name || seen[name]) continue;
      const vb = s.getAttribute('viewBox') || '0 0 512 512';
      const path = s.querySelector('path');
      if (!path) continue;
      seen[name] = 1;
      ICONS[name] = { vb, d: path.getAttribute('d') };
    }
  }

  function svgIcon(name, extra) {
    const ic = ICONS[name] || ICONS['star'] || { vb: '0 0 512 512', d: '' };
    return '<svg data-icon="' + name + '" class="svg-inline--fa ' + (extra || '') + '" role="img" viewBox="' + ic.vb + '" aria-hidden="true"><path fill="currentColor" d="' + ic.d + '"></path></svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ============================= 行のドラッグ並べ替え / 右クリック複製 / リッチドロップダウン =============================
  // ---- ドラッグハンドル (行の左端の ⠿ アイコン) ----
  function dragHandle(title) {
    return `<span class="rgDrag" draggable="true" title="${title || t('ドラッグで並べ替え')}" aria-hidden="true">${svgIcon('grip-dots-vertical')}</span>`;
  }

  // ---- パネルのリスト行ドラッグ (ハンドルからドラッグ → 行を入れ替え) ----
  // enableRowDrag(host, rowSel, onMove): host 内の rowSel 行をドラッグで並べ替え。
  // 再レンダリングのたびに呼ばれてもリスナーは host に 1 つだけ (コールバックは差し替え)。
  function enableRowDrag(host, rowSel, onMove) {
    if (!host) return;
    host._rgDragCfg = { rowSel, onMove };
    if (host.dataset.rgDragWired) return;
    host.dataset.rgDragWired = '1';
    host.addEventListener('dragstart', (e) => {
      const cfg = host._rgDragCfg;
      if (!cfg) return;
      const handle = e.target.closest ? e.target.closest('.rgDrag') : null;
      if (!handle) return;                       // ハンドル以外からのドラッグは無視
      const row = handle.closest(cfg.rowSel);
      if (!row || row.parentElement !== host) return;
      host._rgDragFrom = rowIndexOf(host, cfg.rowSel, row);
      host._rgDragRow = row;
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'rg-row');
        e.dataTransfer.setDragImage(row, 24, 24);
      } catch (err) { /* ignore */ }
      setTimeout(() => row.classList.add('rgDragging'), 0);
      e.stopPropagation();                        // ゲーム画面側のドラッグと干渉させない
    });
    host.addEventListener('dragover', (e) => {
      const cfg = host._rgDragCfg;
      if (!cfg || host._rgDragFrom == null) return;
      const row = e.target.closest ? e.target.closest(cfg.rowSel) : null;
      if (!row || row.parentElement !== host) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      e.stopPropagation();
      if (host._rgDragMark && host._rgDragMark !== row) host._rgDragMark.classList.remove('rgDragOver');
      if (!row.classList.contains('rgDragOver')) row.classList.add('rgDragOver');
      host._rgDragMark = row;
    });
    host.addEventListener('drop', (e) => {
      const cfg = host._rgDragCfg;
      if (!cfg || host._rgDragFrom == null) return;
      const row = e.target.closest ? e.target.closest(cfg.rowSel) : null;
      if (!row || row.parentElement !== host) return;
      e.preventDefault();
      e.stopPropagation();
      const from = host._rgDragFrom, to = rowIndexOf(host, cfg.rowSel, row);
      rowDragCleanup(host);
      if (from !== to && from >= 0 && to >= 0) cfg.onMove(from, to);
    });
    host.addEventListener('dragend', () => rowDragCleanup(host));
  }
  function rowIndexOf(host, rowSel, row) {
    return Array.prototype.indexOf.call(host.querySelectorAll(':scope > ' + rowSel), row);
  }
  function rowDragCleanup(host) {
    host._rgDragFrom = null;
    if (host._rgDragRow) host._rgDragRow.classList.remove('rgDragging');
    if (host._rgDragMark) host._rgDragMark.classList.remove('rgDragOver');
    host._rgDragRow = null; host._rgDragMark = null;
  }

  // ---- 配列の並べ替えユーティリティ (from → to へ移動) ----
  function arrMove(arr, from, to) {
    if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return;
    const [x] = arr.splice(from, 1);
    arr.splice(to, 0, x);
  }

  // ---- パネル行の右クリック複製: data-rsdup="種類:インデックス..." ----
  // 種類: rank / ntRank / group / groupItem / tile / tilePerk / fact / bpReward / srPerk
  function dupPanelRow(spec) {
    const [kind, ...rest] = spec.split(':');
    const idx = rest.map(Number);
    let label = '';
    if (kind === 'rank') {
      if (!isFinite(idx[0])) return;
      const i = idx[0];
      const copy = JSON.parse(JSON.stringify(state.ranks[i]));
      copy.title = uniqueRankTitle(copy.title);
      state.ranks.splice(i + 1, 0, copy);
      state.activeRank = i + 1;
      label = copy.title;
      renderRanksEdit(); applyAll();
    } else if (kind === 'ntRank') {
      const e = state.ntRanks[idx[0]];
      if (!e) return;
      state.ntRanks.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(e)));
      state.ntSel = idx[0] + 1;
      label = (NT_DEFS[e.id] || {}).label || e.id;
      renderNtRanksEdit(); applySkin(); refreshColorControls();
    } else if (kind === 'group') {
      const g = activeRank().groups[idx[0]];
      if (!g) return;
      activeRank().groups.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(g)));
      label = g.title || t('グループ名');
      renderGroupsEdit(); applyBenefits();
    } else if (kind === 'groupItem') {
      const g = activeRank().groups[idx[0]];
      if (!g || !g.items[idx[1]]) return;
      g.items.splice(idx[1] + 1, 0, JSON.parse(JSON.stringify(g.items[idx[1]])));
      label = g.items[idx[1]].label || t('項目名');
      renderGroupsEdit(); applyBenefits();
    } else if (kind === 'tile') {
      const r = activeRank().tiles[idx[0]];
      if (!r) return;
      activeRank().tiles.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(r)));
      label = r.title || t('タイトル');
      renderTilesEdit(); applyTiles();
    } else if (kind === 'tilePerk') {
      const r = activeRank().tilePerks[idx[0]];
      if (!r) return;
      activeRank().tilePerks.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(r)));
      label = r.label || t('項目名');
      renderTilePerksEdit(); renderRankTiles();
    } else if (kind === 'fact') {
      const r = activeRank().bp.facts[idx[0]];
      if (!r) return;
      activeRank().bp.facts.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(r)));
      label = r.text || t('注記テキスト');
      renderFactsEdit(); applyBpFeatured();
    } else if (kind === 'bpReward') {
      const r = activeRank().bp.rewards[idx[0]];
      if (!r) return;
      activeRank().bp.rewards.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(r)));
      label = r.name || t('報酬名');
      renderBpFeaturedEdit(); applyBpFeatured();
    } else if (kind === 'srPerk') {
      const p = (state.bp && state.bp.promo) || {};
      const r = (p.srPerks || [])[idx[0]];
      if (!r) return;
      p.srPerks.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(r)));
      label = r.text || t('特典の文言');
      renderSrPerksEdit(); setBanner(state.screen !== 'store' || state.storeView === 'home'); persistState();
    } else if (kind === 'bpTier') {
      const c = state.bp.columns[idx[0]];
      if (!c) return;
      state.bp.columns.splice(idx[0] + 1, 0, JSON.parse(JSON.stringify(c)));
      label = t('ティア') + ' ' + (idx[0] + 1);
      renderBpEdit(); renderBpScreen();
    } else {
      return;
    }
    persistState();
    showToast((label ? label + ' ' : '') + t('を複製しました'));
  }

  // ---- ゲーム画面側のドラッグ並べ替え (編集モード時) ----
  // 複数並ぶ領域 (ランクタイル / 特典タイル / 特典グループ / BP報酬 / BP列) を
  // ドラッグで入れ替え。ドロップ先の位置に移動する。
  const GAME_DRAGS = [
    { sel: '#rankgenRankTiles > [data-ranktile]', arr: () => state.ranks, done: () => { renderRankTiles(); applyAll(); }, label: () => t('ランクタイル') },
    { sel: '#rankgenTiles > .HyperRankPerkTile', arr: () => activeRank().tiles, done: () => { applyTiles(); renderTilesEdit(); }, label: () => t('特典タイル') },
    { sel: '#rankgenBenefitGroups > .HyperRankGameBenefitGroup', arr: () => activeRank().groups, done: () => { applyBenefits(); renderGroupsEdit(); }, label: () => t('ゲーム特典') },
    { sel: '#rankgenBpRewards > .SeasonPassRewardTile', arr: () => activeRank().bp.rewards, done: () => { applyBpFeatured(); renderBpFeaturedEdit(); }, label: () => t('Block Pass 紹介報酬') },
    { sel: '.SeasonPassTrackScroller .SeasonPassTrackColumn', arr: () => state.bp.columns, done: () => { renderBpEdit(); renderBpScreen(); }, label: () => t('ティア報酬') }
  ];
  let gameDrag = null;
  function editModeOn() {
    const el = $('#rgEditMode');
    return !!(el && el.checked);
  }
  function initGameDrag() {
    document.addEventListener('dragstart', (e) => {
      if (e.target.closest && e.target.closest('#rankgenPanel,#rgSaveDock,#rgRSMenu,#rgDialog,#rgCMenu')) return;
      if (!editModeOn()) { if (e.target.closest && e.target.closest('.EverythingMenuContainer')) e.preventDefault(); return; }
      for (const d of GAME_DRAGS) {
        const el = e.target.closest ? e.target.closest(d.sel) : null;
        if (!el) continue;
        const sibs = Array.from(el.parentElement.children).filter(c => c.matches(d.sel));
        const from = sibs.indexOf(el);
        if (from < 0) return;
        gameDrag = { d, el, from };
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', 'rg-game');
          e.dataTransfer.setDragImage(el, 40, 40);
        } catch (err) { /* ignore */ }
        setTimeout(() => el.classList.add('rgDragging'), 0);
        return;
      }
    });
    document.addEventListener('dragover', (e) => {
      if (!gameDrag) return;
      const el = e.target.closest ? e.target.closest(gameDrag.d.sel) : null;
      if (!el || el === gameDrag.el) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (gameDrag.mark && gameDrag.mark !== el) gameDrag.mark.classList.remove('rgDragOver');
      if (!el.classList.contains('rgDragOver')) el.classList.add('rgDragOver');
      gameDrag.mark = el;
    });
    document.addEventListener('drop', (e) => {
      if (!gameDrag) return;
      const el = e.target.closest ? e.target.closest(gameDrag.d.sel) : null;
      if (!el) return;
      e.preventDefault();
      const sibs = Array.from(el.parentElement.children).filter(c => c.matches(gameDrag.d.sel));
      const to = sibs.indexOf(el);
      const from = gameDrag.from;
      const arr = gameDrag.d.arr();
      const done = gameDrag.d.done;
      gameDragCleanup();
      if (from >= 0 && to >= 0 && from !== to) {
        arrMove(arr, from, to);
        done();
        persistState();
      }
    });
    document.addEventListener('dragend', gameDragCleanup);
  }
  function gameDragCleanup() {
    if (!gameDrag) return;
    if (gameDrag.el) gameDrag.el.classList.remove('rgDragging');
    if (gameDrag.mark) gameDrag.mark.classList.remove('rgDragOver');
    gameDrag = null;
  }

  // ---- リッチドロップダウン (画像付き選択メニュー) ----
  // パネル内の <select> を「画像 + ラベル」のカスタムメニューに差し替える。
  // 元の select は display:none で残し、change イベントはそのまま流れる。
  const RS_PREV = {
    rgIIcon: v => rsIco(v),
    rgTIcon: v => rsIco(v),
    rgPIcon: v => rsIco(v),
    rgFactIcon: v => rsIco(v),
    rgTitleIcon: v => rsIco(v || 'bolt'),
    rgRankKind: v => `<i class="rgRsSw" style="background:${v === 'super' ? 'linear-gradient(180deg,#e6b84d,#745309)' : 'linear-gradient(180deg,#62a8ff,#3550e6)'}"></i>`,
    rgBImg: v => rsImg(v),
    rgBpRSet: v => rsImg('character_' + v + '_piece_base'),
    rgBpRImg: v => rsImg(v),
    rgBpPromoChar: v => rsImg(v),
    rgBpREff: v => `<i class="rgRsSw" style="background:${({ candyCane: 'linear-gradient(135deg,#ff5a5a,#fff,#ff5a5a)', snowflakes: 'linear-gradient(135deg,#aee7ff,#ffffff,#aee7ff)', jingleBells: 'linear-gradient(135deg,#ff9c54,#ffe08a,#3fae5a)', aurora: 'linear-gradient(135deg,#7df2c0,#4fd2f2,#b28cff)' })[v] || '#4d6187'}"></i>`,
    rgBpRMult: v => `<i class="rgRsSw rgRsMult">${esc(v)}</i>`,
    rgBpRType: v => rsIco(({ cosmetic: 'shirt', char: 'snowman', effect: 'sparkle', xp: 'bolt', gems: 'star', bonus: 'crown' })[v] || 'star'),
    rgBpPromoType: v => rsIco(v === 'superrank' ? 'crown' : 'backpack'),
    rgBpTierSel: v => `<i class="rgRsSw rgRsMult" style="background:transparent;border-color:#4d6187">${esc(String(parseInt(v, 10) + 1 || 1))}</i>`
  };
  function rsImg(tex) {
    return tex ? `<img class="rgRsImg" loading="lazy" src="textures/charSkins/previews/${esc(tex)}.png" alt="" draggable="false">` : '';
  }
  function rsIco(name) {
    return name ? `<span class="rgRsIco">${svgIcon(name)}</span>` : '';
  }
  function rsPrevClass(sel) {
    // class で判定 (rgIIcon 等)。id しか無い select (rgBpTierSel / rgBpRType-h 等) も対応
    const id = sel.id || '';
    const idBase = id.replace(/-[hf]$/, '');
    return Object.keys(RS_PREV).find(c => sel.classList.contains(c) || id === c || idBase === c);
  }
  function updateRSFace(sel) {
    const face = sel._rsFace;
    if (!face || !sel.isConnected) return;
    const opt = sel.options[sel.selectedIndex] || { textContent: '' };
    const cls = rsPrevClass(sel);
    const prev = cls ? RS_PREV[cls](sel.value) : '';
    const car = svgIcon('angle-down', 'rgRsCar');
    const html = `${prev}<span class="rgRsTxt">${esc(opt.textContent || '')}</span>${car}`;
    if (face._cur !== html) { face._cur = html; face.innerHTML = html; }
  }
  function enhanceSelect(sel) {
    if (!sel || sel._rsDone) { if (sel) updateRSFace(sel); return; }
    if (!sel.isConnected) return;
    sel._rsDone = true;
    const wrap = document.createElement('span');
    wrap.className = 'rgRSWrap';
    const face = document.createElement('button');
    face.type = 'button';
    face.className = 'rgRSFace ' + (sel.getAttribute('class') || '');
    face.setAttribute('aria-haspopup', 'listbox');
    face.addEventListener('click', (e) => { e.preventDefault(); openRSMenu(sel); });
    sel.replaceWith(wrap);
    wrap.append(sel, face);
    sel.classList.add('rgRSNative');
    sel._rsFace = face;
    updateRSFace(sel);
  }
  function refreshPanelSelects() {
    const panel = $('#rankgenPanel');
    if (!panel) return;
    $$('select', panel).forEach(sel => {
      if (sel._rsDone) updateRSFace(sel);
      else enhanceSelect(sel);
    });
  }
  function closeRSMenu() {
    const m = document.getElementById('rgRSMenu');
    if (m) m.remove();
    $$('.rgRSFace.rgOpen').forEach(f => f.classList.remove('rgOpen'));
    document.removeEventListener('pointerdown', rsOutside, true);
    document.removeEventListener('keydown', rsEscKey, true);
  }
  function rsOutside(e) {
    const m = document.getElementById('rgRSMenu');
    if (m && !e.target.closest('#rgRSMenu')) closeRSMenu();
  }
  function rsEscKey(e) { if (e.key === 'Escape') closeRSMenu(); }
  function openRSMenu(sel) {
    closeRSMenu();
    if (!sel.isConnected) return;
    const face = sel._rsFace;
    if (!face) return;
    const cls = rsPrevClass(sel);
    const menu = document.createElement('div');
    menu.id = 'rgRSMenu';
    menu.setAttribute('role', 'listbox');
    menu.innerHTML = Array.from(sel.options).map((o, i) => {
      const prev = cls ? RS_PREV[cls](o.value) : '';
      return `<button type="button" class="rgRsOpt${i === sel.selectedIndex ? ' on' : ''}" data-i="${i}" role="option" aria-selected="${i === sel.selectedIndex}">${prev}<span class="rgRsOptTxt">${esc(o.textContent || '')}</span></button>`;
    }).join('');
    document.body.appendChild(menu);
    const fr = face.getBoundingClientRect();
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    let x = Math.min(Math.max(8, fr.left), window.innerWidth - mw - 8);
    let y = fr.bottom + 4;
    if (y + mh > window.innerHeight - 8) y = Math.max(8, fr.top - mh - 4);
    if (x < 8) x = 8;
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    face.classList.add('rgOpen');
    menu.addEventListener('click', (e) => {
      const btn = e.target.closest('.rgRsOpt');
      if (!btn) return;
      const opt = sel.options[+btn.dataset.i];
      if (!opt) return;
      closeRSMenu();
      sel.value = opt.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      if (sel.isConnected) updateRSFace(sel);
      // ハンドラ側で再レンダリングされた場合に新selectも強化する
      setTimeout(refreshPanelSelects, 0);
    });
    setTimeout(() => {
      document.addEventListener('pointerdown', rsOutside, true);
      document.addEventListener('keydown', rsEscKey, true);
    }, 0);
    window.addEventListener('resize', closeRSMenu, { once: true });
  }


  // ============================= 画面切替 =============================
  function menuTabs() {
    // data-rg-tab 属性で検索 (タイトルを書き換えても壊れない)。無い場合のみ旧ロジックのフォールバック。
    let store = document.querySelector('.EverythingMenuTab[data-rg-tab="store"]');
    let blockpass = document.querySelector('.EverythingMenuTab[data-rg-tab="blockpass"]');
    if (!store) store = [...document.querySelectorAll('.EverythingMenuTab')].find(t => t.querySelector('.EverythingMenuTabCosmeticShopText'));
    if (!blockpass) blockpass = [...document.querySelectorAll('.EverythingMenuTab')].find(t => /Block Pass/.test(t.textContent) && !t.querySelector('.EverythingMenuTabKey'));
    return { store, blockpass };
  }

  // ---- 上部メニュータブのタイトル適用 (編集可能) ----
  function applyTabTitles() {
    const tt = (state && state.tabTitles) || {};
    $$('.EverythingMenuTab[data-rg-tab]').forEach(tab => {
      const key = tab.dataset.rgTab;
      const label = tab.querySelector('.rgTabLabel');
      if (!label || !TAB_LABELS[key]) return;
      const v = String(tt[key] != null ? tt[key] : '').trim();
      label.textContent = v !== '' ? v : TAB_LABELS[key];
    });
    const em = $('.EverythingMenuTab[data-rg-tab="blockpass"] .rgTabEmoji');
    if (em) {
      const e = String(tt.bpEmoji != null ? tt.bpEmoji : '').trim();
      em.textContent = e;
      em.style.display = e ? '' : 'none';
    }
  }

  function setScreen(screen, opts) {
    state.screen = screen;
    hideRegionOverlay();   // 画面切替でハイライト枠が取り残されないように必ず消す
    const bpScreen = $('#rankgenBpScreen');
    const tabs = menuTabs();
    if (screen === 'blockpass') {
      if (bpScreen) bpScreen.style.display = 'flex';
      showStoreViews(false);
      if (tabs.blockpass) { tabs.blockpass.classList.add('EverythingMenuTabActive'); tabs.blockpass.setAttribute('data-pad-selected', 'true'); }
      if (tabs.store) { tabs.store.classList.remove('EverythingMenuTabActive'); tabs.store.removeAttribute('data-pad-selected'); }
      renderBpScreen();
      setBanner(true);
      if (!opts || !opts.keepPanel) syncPanelTop('blockpass');
    } else {
      if (bpScreen) bpScreen.style.display = 'none';
      showStoreViews(true);
      if (tabs.store) { tabs.store.classList.add('EverythingMenuTabActive'); tabs.store.setAttribute('data-pad-selected', 'true'); }
      if (tabs.blockpass) { tabs.blockpass.classList.remove('EverythingMenuTabActive'); tabs.blockpass.removeAttribute('data-pad-selected'); }
      if (!opts || !opts.keepPanel) syncPanelTop('store');
    }
    persistState();
  }

  // パネルの最上位タブ (Store / BlockPass) をゲーム画面に合わせる
  function syncPanelTop(top) {
    const panel = $('#rankgenPanel');
    if (panel) panel._curTop = top;
    $$('.rgTopTab').forEach(b => b.classList.toggle('on', b.dataset.top === top));
    $$('.rgPages[data-top-page]').forEach(p => p.style.display = p.dataset.topPage === top ? '' : 'none');
    if (top === 'blockpass' && state && state.bp) renderBpEdit();
  }

  function showStoreViews(show) {
    const home = $('#rankgenStoreHost');
    const detail = $('.Store.StoreDetailView');
    if (!show) {
      // 詳細/ホームを非表示 (Block Pass を表示中)
      if (detail) detail.style.display = 'none';
      hideStoreHome();
      return;
    }
    if (state.storeView === 'home') {
      if (detail) detail.style.display = 'none';
      showStoreHome();
      setBanner(true);
    } else {
      hideStoreHome();
      if (detail) detail.style.display = '';
      setBanner(false);
    }
  }

  // ============================= 本家と同一のレスポンシブクラス (モバイルUI崩れ修正) =============================
  // 本家 bloxd.io は .Store にビューポートに応じたクラスを付けてレイアウトを切替える
  // (実測: portrait & 幅<=700 → StorePortrait / landscape & 高さ<=420 → StoreCompact)。
  // StorePortrait がないと縦画面で特典カード・購読ボタン・比較リストが画面右に切れる。
  // ただし本家はストア ≒ ビューポート幅で判定してよいのに対し、この複製版は右側の
  // エディタパネルの分だけストア幅が詰む (例: タブレット縦 768px でストア 468px)。
  // そのため判定はビューポート幅ではなく .Store の実測幅で行う:
  //   ・縦向き でストアが 700px 以下 → StorePortrait (本家の縦画面スマホ相当)
  //   ・横向き でビューポート高 420px 以下 → StoreCompact (本家の横向きスマホ相当)
  //   ・ストアが 560px 以下なら向き不問で StorePortrait (極端に詰んだストア)
  const RG_STORE_PORTRAIT_MQ = window.matchMedia('(orientation: portrait)');
  const RG_STORE_COMPACT_MQ = window.matchMedia('(orientation: landscape) and (max-height: 420px)');
  const RG_STORE_NARROW_MQ = window.matchMedia('(max-width: 700px)');
  function syncStoreResponsive() {
    const vwNarrow = RG_STORE_NARROW_MQ.matches;
    const compact = RG_STORE_COMPACT_MQ.matches;
    const portraitOri = RG_STORE_PORTRAIT_MQ.matches;
    $$('.Store').forEach(el => {
      // 実効幅 = 目に見える幅 (ゲームUIが --rgZoom で transform 縮小されている場合は
      // rect が縮小後の寸法を返す)。非表示 (rect=0) のときは clientWidth → なければビューポート判定。
      const w = el.getBoundingClientRect().width || el.clientWidth || 0;
      const narrow = w > 0 ? w <= 700 : vwNarrow;
      const portrait = (portraitOri && narrow) || (w > 0 && w <= 560);
      el.classList.toggle('StorePortrait', portrait && !compact);
      el.classList.toggle('StoreCompact', compact);
    });
    // 728x90 の広告バナー (CosmeticPackAd / SuperRankAd) はメニュー幅に収まらないと
    // flex 縮みで内容が折り返し、タイトルが「High Societ」のように途中で切れる。
    // メニュー (パネル横幅の影響を受ける) が 700px 以下なら本家モバイルと同じく非表示。
    const menu = document.querySelector('.EverythingMenu');
    const mw = menu ? menu.getBoundingClientRect().width : 0;
    document.documentElement.classList.toggle('rgMenuNarrow', mw > 0 && mw <= 700);
  }
  [RG_STORE_PORTRAIT_MQ, RG_STORE_COMPACT_MQ, RG_STORE_NARROW_MQ].forEach(mq => {
    const onChange = () => syncStoreResponsive();
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  });
  window.addEventListener('resize', syncStoreResponsive);
  // エディタパネルの幅ドラッグでストア/メニュー幅が変わっても追随させる
  if (window.ResizeObserver) {
    const roMenu = document.querySelector('.EverythingMenu');
    if (roMenu) new ResizeObserver(() => syncStoreResponsive()).observe(roMenu);
  }

  function setStoreView(view) {
    state.storeView = view;
    hideRegionOverlay();   // 詳細⇔トップ切替でもハイライト枠を残さない
    showStoreViews(true);
    persistState();
  }

  function setBanner(show) {
    const b = $('#rankgenBanner');
    if (!b) return;
    if (show && state.bp && state.bp.promo && state.bp.promo.show) {
      b.innerHTML = promoBannerHtml();
      b.style.display = '';
      b.style.visibility = 'visible';
      b.style.opacity = '1';
    } else {
      b.style.display = 'none';
      b.innerHTML = '';
    }
  }

  function wirePage() {
    // メニュータブ (Store / Block Pass) — パネル側のタブも連動
    const tabs = menuTabs();
    if (tabs.store) tabs.store.addEventListener('click', () => {
      if (state.screen !== 'store') setScreen('store', { keepPanel: true });
      setStoreView('home');
      syncPanelTop('store');
    });
    if (tabs.blockpass) tabs.blockpass.addEventListener('click', () => setScreen('blockpass', { keepPanel: true }));

    // 詳細ページの戻るボタン → ストアトップへ
    const back = $('.StoreDetailBackButton');
    if (back) back.addEventListener('click', () => setStoreView('home'));

    // ストアトップのリンク (本家遷移先は再現対象外) を無効化
    const game = document.querySelector('.EverythingMenuContainer');
    if (game) {
      game.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (a) e.preventDefault();
      }, true);
    }

    // タイトル (logo の隣のテキスト)
    const titleEl = $('#rankgenTitle');
    if (titleEl) titleEl.textContent = state.ranks[0].title;
  }

  // ============================= 適用 (詳細ページ) =============================
  function activeRank() { return state.ranks[state.activeRank] || state.ranks[0]; }

  function applyAll() {
    applyText();
    applyColors();
    applyBgColors();
    applyBenefits();
    applyBpFeatured();
    applyTiles();
    applySkin();
    applyTabTitles();
    renderRankTiles();
  }

  // ランク名横アイコン (詳細+タイル共通):
  //  - アイコン未選択かつ色未設定: 既定ロゴ画像そのまま (従来表示)
  //  - アイコン選択あり: そのアイコンを titleIconColor (未設定なら従来色) で表示
  //  - アイコン未選択で色だけ設定: 既定ロゴ画像は単色に塗れないため、同じ稲妻の
  //    bolt アイコンを指定色で表示する (形は既定ロゴと同系統で破綻しない)
  function titleIconName(rank) {
    if (rank && rank.titleIcon && ICONS[rank.titleIcon]) return rank.titleIcon;
    if (rank && normHex(rank.titleIconColor, '')) return 'bolt';
    return '';
  }
  function titleIconHtml(rank, logoSrc) {
    const name = titleIconName(rank);
    if (name) {
      const col = normHex(rank.titleIconColor, '');
      return `<span class="rgTitleIco"${col ? ` style="color:${col}"` : ''}>${svgIcon(name)}</span>`;
    }
    return `<img class="HyperRankLogo" src="${logoSrc}" alt="" draggable="false">`;
  }
  function applyTitleIcon() {
    const r = activeRank();
    const box = $('#rankgenTitleBox');
    if (!box) return;
    const img = box.querySelector('img.HyperRankLogo');
    let span = box.querySelector('.rgTitleIco');
    const name = titleIconName(r);
    if (name) {
      if (!span) {
        span = document.createElement('span');
        span.className = 'rgTitleIco';
        box.insertBefore(span, $('#rankgenTitle'));
      }
      span.innerHTML = svgIcon(name);
      span.style.color = normHex(r.titleIconColor, '');
      span.style.display = '';
      if (img) img.style.display = 'none';
    } else {
      if (span) span.style.display = 'none';
      if (img) img.style.display = '';
    }
  }
  // ストアトップのランクタイル内タイトルアイコンだけを差し替える
  // (タイル全体の再描画は 3D ステージごと作り直すので色スライダー操作では使わない)
  function applyTileTitleIcons() {
    const host = $('#rankgenRankTiles');
    if (!host) return;
    const logoSrc = ($('#rankgenTitleBox img.HyperRankLogo') || {}).src || '';
    $$('.StoreTile[data-ranktile]', host).forEach(el => {
      const rank = state.ranks[+el.dataset.ranktile];
      const title = el.querySelector('.StoreTileTitle');
      if (!rank || !title) return;
      const cur = title.querySelector(':scope > .rgTitleIco, :scope > img.HyperRankLogo');
      const tpl = document.createElement('template');
      tpl.innerHTML = titleIconHtml(rank, logoSrc);
      const next = tpl.content.firstElementChild;
      if (!next) return;
      if (cur) cur.replaceWith(next);
      else title.insertBefore(next, title.firstChild);
    });
  }

  function applyText() {
    const r = activeRank();
    applyTitleIcon();
    document.title = (r.title || 'HyperRank') + ' - bloxd.io';
    $('#rankgenTitle').textContent = r.title;
    $('#rankgenSubscribe').textContent = r.subscribe;
    $('#rankgenSave').textContent = r.saveBadge;
    $('#rankgenBuyLabel').textContent = r.buyLabel;
    $('#rankgenBuyPrice').textContent = r.buyPrice;
    $('#rankgenWallet').textContent = state.wallet;
    $('#rankgenPlus').style.display = state.plus ? '' : 'none';
    $('#rankgenBpTitle').textContent = r.bp.title;
    $('#rankgenBpSub').textContent = r.bp.sub;
    applyStoreNew();
    persistState();
  }

  function applyStoreNew() {
    const tab = menuTabs().store;
    if (!tab) return;
    let badge = tab.querySelector('.NewBadge');
    if (state.storeNew && !badge) {
      badge = document.createElement('span');
      badge.className = 'NewBadge';
      badge.textContent = 'NEW';
      tab.appendChild(badge);
    } else if (!state.storeNew && badge) {
      badge.remove();
    }
  }

  function applyColors() {
    const r = activeRank();
    const gradCss = (c) =>
      `radial-gradient(circle at 78% 42%,${c.grad2},transparent 50%),linear-gradient(135deg,${c.grad0},${c.grad1} 58%,${c.grad3})`;
    let css = '';
    css += `.StoreHyperRankDetail,.StoreSuperRankDetail{background:${gradCss(r.colors)} !important;}`;
    css += `.HyperRankPerkTile{background-color:${r.colors.tile} !important;}`;
    // BP 紹介タイル (+2 の More 枠) は本家 CSS が background: (グラデ画像) で塗るので
    // background-color だけでは下に隠れて効かない → グラデごと上書きする
    css += `.StoreDetailView .HyperRankBattlePassPerk{background:radial-gradient(circle at 78% 42%,${r.colors.hyper},transparent 50%),linear-gradient(135deg,${r.colors.grad0},${r.colors.grad1} 58%,${r.colors.grad3}) !important;}`;
    css += `.HyperRankBattlePassMore{background:linear-gradient(165deg,${shadeHex(r.colors.grad2, 12)},${r.colors.grad1} 55%,${r.colors.grad0}) !important;border-color:${r.colors.hyper} !important;}`;
    // 紹介タイル内の報酬タイルも本家は固定 (hyper 台 #545efa→#222a9f グラデ /
    // 金枠 #fcd373 / アイコン台 #2e80ee / locked #3c4b68) → ランク色で塗り直す
    css += `.StoreDetailView #rankgenBpRewards .SeasonPassRewardTile-large{border-color:${r.colors.hyper} !important;}`;
    css += `.StoreDetailView #rankgenBpRewards .SeasonPassRewardTile-hyper{background:linear-gradient(165deg,${r.colors.grad1},${r.colors.grad3} 55%,${r.colors.grad0}) !important;}`;
    css += `.StoreDetailView #rankgenBpRewards .SeasonPassRewardTile-hyper .SeasonPassRewardIcon{background:radial-gradient(circle closest-side,${r.colors.hyper},transparent) !important;}`;
    css += `.StoreDetailView #rankgenBpRewards .SeasonPassRewardTile-locked{background:linear-gradient(165deg,${r.colors.tile},${r.colors.grad0}) !important;}`;
    // 詳細ページ最下部のアクション帯 (購読 / 購入ボタンの台) も固定 #1a1f2e → grad0 に
    css += `.StoreDetailView .StoreTileActions{background-color:${r.colors.grad0} !important;}`;
    css += `.HyperRankGameBenefitHyper{color:${r.colors.hyper} !important;}`;
    css += `.HyperRankGameBenefitFree{color:${r.colors.free} !important;}`;
    css += `.HyperRankGameBenefitArrow{color:${r.colors.free} !important;}`;
    css += `.HyperRankPerkIcon{color:${r.colors.icon} !important;}`;
    css += `.StoreSuperRankTitle{--hyper1:${r.colors.hyper} !important;}`;
    // テキスト / パーツの色 (本家は固定色 — ランクごとにカスタマイズ可能)
    css += `.StoreDetailView .StoreSuperRankTitle{color:${r.colors.title} !important;}`;
    css += `.HyperRankPerkText,.HyperRankGameBenefitText{color:${r.colors.perkText} !important;}`;
    css += `.HyperRankPerkText small,.HyperRankGameBenefitText small,.HyperRankGameBenefitGroupTitle small{color:${r.colors.subText} !important;}`;
    css += `.HyperRankGameBenefitGroupTitle{color:${r.colors.groupTitle} !important;}`;
    css += `.HyperRankPerkIcon{box-shadow:inset 0 0 0 .12em ${r.colors.iconRing} !important;}`;
    css += `.Store .StoreSubscribe .StoreSubscribeSave{background-color:${r.colors.saveBg} !important;color:${r.colors.saveText} !important;}`;
    // 購読 / 購入ボタン (本家 NewButton の CSS 変数をランク色で上書き)
    // ※ 本家の .HyperButton 等は後から @import で読み込まれるため、
    //    同一詳細度だと負ける → 変数に !important を付けて確実に勝たせる
    const btnVars = (col) => `--buttonNormalColour:${col} !important;--buttonHoverColour:${shadeHex(col, 18)} !important;--buttonTopColour:${shadeHex(col, 28)} !important;--buttonBottomColour:${shadeHex(col, -22)} !important;`;
    css += `.StoreDetailView .StoreSubscribeButton{${btnVars(r.colors.subBtn || '#2e80ee')}}`;
    css += `.StoreDetailView .StoreCtaButton{${btnVars(r.colors.buyBtn || '#3c4b68')}}`;
    css += `.SeasonPassHyperUpsellButton{${btnVars(r.colors.subBtn || '#2e80ee')}}`;
    // ランク種別ごとの詳細ページスタイル (super は本家の金色バリアント)
    const detail = document.querySelector('.Store.StoreDetailView .StoreSuperRankDetail');
    if (detail) detail.classList.toggle('StoreHyperRankDetail', r.kind !== 'super');
    // 各ランクタイルも固有のグラデ・枠線に
    state.ranks.forEach((rk, i) => {
      const c = rk.colors || r.colors;
      css += `[data-ranktile="${i}"]{background:${gradCss(c)} !important;border-color:${c.border || c.grad2} !important;}`;
      css += `[data-ranktile="${i}"] .StoreTileTitle{color:${c.title} !important;}`;
      css += `[data-ranktile="${i}"] .HyperRankTilePerks li{color:${c.perkText} !important;}`;
      css += `[data-ranktile="${i}"] .HyperRankPerkIcon{box-shadow:inset 0 0 0 .12em ${c.iconRing} !important;}`;
      css += `[data-ranktile="${i}"] .StoreSubscribeSave{background-color:${c.saveBg} !important;color:${c.saveText} !important;}`;
      css += `[data-ranktile="${i}"] .StoreSubscribeButton{${btnVars(c.subBtn || '#2e80ee')}}`;
      css += `[data-ranktile="${i}"] .StoreCtaButton{${btnVars(c.buyBtn || '#3c4b68')}}`;
    });
    let st = $('#rankgenColors');
    if (!st) { st = document.createElement('style'); st.id = 'rankgenColors'; document.head.appendChild(st); }
    st.textContent = css;
    persistState();
  }

  // ---- 画面全体の背景色 + Block Pass テーマ色 ----
  // HEX をamt%だけ明るく(+)/暗く(-)する (進捗ゴールドのハイライト/シャドウ用)
  function shadeHex(hex, amt) {
    const n = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(n)) return '#000000';
    const f = v => {
      const x = amt >= 0 ? v + (255 - v) * amt / 100 : v * (1 + amt / 100);
      return Math.max(0, Math.min(255, Math.round(x)));
    };
    const ch = i => f(parseInt(n.slice(i * 2, i * 2 + 2), 16));
    return '#' + [ch(0), ch(1), ch(2)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function applyBgColors() {
    const bg = state.bg || { top: '#22283b', bottom: '#22283b' };
    const bp = state.bpColors || { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e' };
    const isDefaultBg = bg.top === '#22283b' && bg.bottom === '#22283b';
    const isDefaultBp = bp.accent === '#ffb914' && bp.node === '#1a1f2e' && bp.road === '#1a1f2e';
    const grad = bg.top === bg.bottom ? bg.top : `linear-gradient(180deg,${bg.top},${bg.bottom})`;
    const light = shadeHex(bp.accent, 45), dark = shadeHex(bp.accent, -30);
    let css = '';
    // 既定色のときは背景の上書きをしない (本家の .EverythingMenuBody #2b3249 等をそのまま活かす)
    if (!isDefaultBg) {
      css += `body{background:${grad} !important;}`;
      // 本家の全画面下地 (.WholeAppBackground: ビューポート全体を #22283b で塗る
      // fixed + pointer-events:none レイヤー) も同じ色に。コレが残ってると
      // メニューの外 (画面下部) が永遠に #22283b のままになる。
      css += `.WholeAppBackground{background:${bg.bottom} !important;}`;
      // プロモバナーの台 (.EverythingMenuBannerDiv: pointer-events:none の全幅帯) は
      // 固定 #22283b で塗られているので透明にして下地 (上の WholeAppBackground) を通す
      css += `.EverythingMenuBannerDiv{background:transparent !important;}`;
      // ゲーム画面の背景は .EverythingMenuBody が塗っている (PNG 保存時も同じ)
      css += `.EverythingMenuBody{background:${grad} !important;}`;
      // Block Pass 画面は素の背景色を持つため同じグラデを当てる
      css += `.SeasonPassScreen .SeasonPassScreenLoaded{background:${grad} !important;}`;
    }
    if (!isDefaultBp) {
      css += `.SeasonPassTierNode{--tier-node-fill:${bp.node} !important;}`;
      css += `.SeasonPassTierNode.SeasonPassTierNodeReached{background-color:${bp.accent} !important;}`;
      css += `.SeasonPassTierNode.SeasonPassTierNodeLarge.SeasonPassTierNodeReached{box-shadow:inset 0 .2rem 0 ${light},inset 0 -.25rem 0 ${dark} !important;}`;
      css += `.SeasonPassTierNode.SeasonPassTierNodeLarge.SeasonPassTierNodeEarning{border-color:${bp.accent} !important;}`;
      css += `.SeasonPassTrackRoadHalf{background-color:${bp.road} !important;}`;
      css += `.SeasonPassTrackRoadHalf.SeasonPassTrackRoadFilled{background-color:${bp.accent} !important;}`;
      css += `.SeasonPassTrackRoadProgress{background-color:${bp.accent} !important;}`;
      css += `.SeasonPassTrackHyperLocked .SeasonPassTicketLock{background-color:${bp.accent} !important;box-shadow:inset 0 -.25em 0 ${dark} !important;}`;
      // レール背景の縞 (本家は固定 --seasonPassHyperRail:#2e80ee / --seasonPassFreeRail:#26345d)
      // も BP テーマに追従。コレが残ってると BP 画面の大半が青のまま凍る
      css += `.SeasonPassTrack{--seasonPassHyperRail:${shadeHex(bp.accent, -20)} !important;--seasonPassFreeRail:${bp.road} !important;}`;
      // XP 倍率の青文字 (#85baff 固定) / 最終ティアのロックタイル締めグラデも accent 系に
      css += `.SeasonPassRewardIconMultiplier{color:${bp.accent} !important;}`;
      css += `.SeasonPassTrackColumnFinal .SeasonPassRewardTile-locked{background:linear-gradient(165deg,${shadeHex(bp.road, 14)},${bp.road}) !important;}`;
      // Free レール側の報酬タイル台 (固定 #2b3249) と、ロック中の報酬名 (灰色) も road の色味に
      css += `.SeasonPassTrackSlot-free .SeasonPassRewardTile{background-color:${shadeHex(bp.road, 8)} !important;}`;
      // ハイパー報酬タイルの台 (固定 #545efa→#222a9f グラデ) / アイコン台 (#2e80ee /
      // #b6830e) / 金枠 (#fcd373) も BP テーマに追従させる
      css += `.SeasonPassTrack .SeasonPassRewardTile-hyper{background:linear-gradient(165deg,${shadeHex(bp.accent, -6)},${shadeHex(bp.accent, -26)} 55%,${bp.node}) !important;}`;
      css += `.SeasonPassTrack .SeasonPassRewardTile-hyper .SeasonPassRewardIcon{background:radial-gradient(circle closest-side,${bp.accent},transparent) !important;}`;
      css += `.SeasonPassTrack .SeasonPassRewardTile-large .SeasonPassRewardIcon{background:radial-gradient(circle closest-side,${shadeHex(bp.accent, -25)},transparent) !important;}`;
      css += `.SeasonPassTrack .SeasonPassRewardTile-large{border-color:${shadeHex(bp.accent, 25)} !important;}`;
      const rhsl = hexToHsl(bp.road);
      css += `.SeasonPassRewardTile-locked .SeasonPassRewardTileNameText{color:${hslToHex(rhsl[0], Math.max(rhsl[1], 18), 76)} !important;}`;
    }
    // BP ヘッダー / 上部メニューバー (既定値のときは本家 CSS をそのまま活かす)
    const hdr = (state.bpColors && state.bpColors.header) || '';
    if (hdr && hdr !== '#303a59') {
      css += `.SeasonPassHeader{background-color:${hdr} !important;}`;
      css += `.SeasonPassHeader .SeasonPassHeaderTitleBlock{background-color:${shadeHex(hdr, 14)} !important;}`;
    }
    const bar = (state.bg && state.bg.bar) || '';
    if (bar && bar !== '#22283b') {
      css += `.EverythingMenuTabList{background-color:${bar} !important;}`;
      // 選択中タブのハイライト台 (固定 #3c4b68) もバー色から自動で (少し明るく)
      css += `.EverythingMenuTab.EverythingMenuTabActive{background-color:${shadeHex(bar, 18)} !important;}`;
      // 「Buying for / Me / 検索」の帯も固定 #2b3249+#22283b → メニューバーと同じ系統に
      css += `.StoreRecipientStrip{background-color:${bar} !important;}`;
      css += `.StoreRecipientSearch{background-color:${shadeHex(bar, -6)} !important;}`;
    }
    // ストアの固定色 (ゴールド強調 / おまけバッジ / セール帯 / 閉じる × ボタン)
    const sc = (state.storeColors || {});
    if (sc.accent) {
      const acc = sc.accent;
      css += `.NewPlayerDealTag{background-color:${acc} !important;}`;
      css += `.NewPlayerDealLimit{background-color:${acc} !important;}`;
      css += `.NewPlayerDealPacks .NewPlayerDealDivider i{background-color:${acc} !important;}`;
      css += `.NewPlayerDealBanner{border-color:${acc} !important;}`;
      css += `.NewPlayerDealBuy,.DailyDropTileOpen,.GoldButton.PremiumCurrencyBundleBuy,.SeasonPassTrackUnlockAll .GoldButton{--buttonNormalColour:${acc} !important;--buttonHoverColour:${shadeHex(acc, 18)} !important;--buttonTopColour:${shadeHex(acc, 28)} !important;--buttonBottomColour:${shadeHex(acc, -22)} !important;}`;
      css += `.SeasonPassRewardTilePadlock{background-color:${acc} !important;color:#1a1f2e !important;}`;
      css += `.SeasonPassTrackFinalRibbon{background-color:${acc} !important;color:#1a1f2e !important;box-shadow:inset 0 -.2rem 0 ${shadeHex(acc, -30)} !important;}`;
      css += `.DailyDropTile.DailyDropTileReady{border-color:${acc} !important;}`;
      css += `.DailyDropTile.DailyDropTileReady:before{background:radial-gradient(circle at 50% 48%,${acc}73,transparent 60%) !important;}`;
      css += `.StoreRecipientChecked{color:${acc} !important;}`;
    }
    if (sc.split) {
      css += `.NewPlayerDealSplit{background-color:${sc.split} !important;color:#1a1f2e !important;}`;
      css += `.PremiumCurrencyBundleBonus{background-color:${sc.split} !important;color:#1a1f2e !important;}`;
    }
    if (sc.banner) {
      const ban = sc.banner;
      css += `.NewPlayerDealBanner{background:radial-gradient(circle at 50% 52%,${shadeHex(ban, 22)},${ban} 45%,${shadeHex(ban, -24)}) !important;}`;
      css += `.DailyDropTile{background:radial-gradient(circle at 50% 52%,${shadeHex(ban, -6)},${shadeHex(ban, -20)} 55%,${shadeHex(ban, -32)}) !important;}`;
      css += `.NewPlayerDealClock{background-color:${shadeHex(ban, -34)} !important;}`;
      css += `.NewPlayerDealPack{background-color:${ban}66 !important;}`;
      css += `.DailyDropTileWait{background-color:${ban}59 !important;}`;
      css += `.StoreRecipientChecked{background-color:${ban}59 !important;}`;
    }
    if (sc.close) {
      const cls = sc.close;
      // ×ボタンも本家 RedButton の定義が後読み (@import) なので !important で勝つ
      css += `.EverythingMenuCloseButton{--buttonNormalColour:${cls} !important;--buttonHoverColour:${shadeHex(cls, 18)} !important;--buttonTopColour:${shadeHex(cls, 28)} !important;--buttonBottomColour:${shadeHex(cls, -22)} !important;}`;
    }
    let st = $('#rankgenBg');
    if (!st) { st = document.createElement('style'); st.id = 'rankgenBg'; document.head.appendChild(st); }
    st.textContent = css;
    persistState();
  }

  function applyBenefits() {
    const host = $('#rankgenBenefitGroups');
    if (!host) return;
    let html = '';
    for (const g of activeRank().groups) {
      html += `<section data-group="survival" class="HyperRankGameBenefitGroup${g.wide ? ' HyperRankGameBenefitGroupWide' : ''}" draggable="true">`;
      if (g.title || g.sub) {
        html += `<h4 class="HyperRankGameBenefitGroupTitle">${esc(g.title)}`;
        if (g.sub) html += `<small>${esc(g.sub)}</small>`;
        html += `</h4>`;
      }
      html += '<ul>';
      for (const it of g.items) {
        html += `<li class="HyperRankGameBenefit">` +
          `<span class="HyperRankPerkIcon">${svgIcon(it.icon)}</span>` +
          `<span class="HyperRankGameBenefitText"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>` +
          `<span class="HyperRankGameBenefitFree">${esc(it.free)}</span>` +
          `<svg data-prefix="fas" data-icon="arrow-right" class="svg-inline--fa fa-arrow-right HyperRankGameBenefitArrow" role="img" viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l370.7 0-105.4 105.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z"></path></svg>` +
          `<span class="HyperRankGameBenefitHyper">${esc(it.hyper)}</span></li>`;
      }
      html += '</ul></section>';
    }
    host.innerHTML = html;
    persistState();
  }

  function applyBpFeatured() {
    const host = $('#rankgenBpRewards');
    if (!host) return;
    const rank = activeRank();
    host.style.setProperty('--rewardColumns', 5); // 本家DOM: 5列固定 (報酬4個+余白)
    let html = '';
    for (const r of rank.bp.rewards) {
      const auroraIcon = r.aurora
        ? `<span class="SeasonPassRewardIconPreview SeasonPassRewardIconEffect">${PACK_EFFECTS.aurora}</span>`
        : '';
      const img = r.img
        ? `<img class="SeasonPassRewardIconPreview" src="textures/charSkins/previews/${esc(r.img)}.png" alt="" draggable="false">`
        : '';
      html += `<div class="SeasonPassRewardTile SeasonPassRewardTile-large${r.hyper ? ' SeasonPassRewardTile-needsHyper SeasonPassRewardTile-hyper' : ''}" title="${esc(r.name)}" draggable="true">` +
        `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic${r.aurora ? ' SeasonPassRewardIconWithEffect' : ''}">` +
        img + auroraIcon + `</span>` +
        `<span class="SeasonPassRewardTileName"><span class="SeasonPassRewardTileNameText SmallTextBold">${esc(r.name)}</span></span>` +
        `<span class="SeasonPassRewardTileConfetti"></span></div>`;
    }
    if (rank.bp.more) html += `<span class="HyperRankBattlePassMore" id="rankgenBpMore">${esc(rank.bp.more)}</span>`;
    host.innerHTML = html;

    const facts = $('#rankgenBpFacts');
    if (facts) {
      facts.innerHTML = rank.bp.facts.map(f => `<li>${svgIcon(f.icon)}${esc(f.text)}</li>`).join('');
    }
    persistState();
  }

  function rainbowize(text) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      out += `<span style="color: ${RAINBOW[(i * 5) % RAINBOW.length]};">${esc(text[i])}</span>`;
    }
    return out;
  }

  function applyTiles() {
    const host = $('#rankgenTiles');
    if (!host) return;
    let html = '';
    for (const t of activeRank().tiles) {
      html += `<div class="HyperRankPerkTile" draggable="true">` +
        `<span class="HyperRankPerkIcon">${svgIcon(t.icon)}</span>` +
        `<div class="HyperRankPerkText"><b>${t.rainbow ? `<span class="StoreRainbowText">${rainbowize(t.title)}</span>` : esc(t.title)}</b>` +
        `${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div></div>`;
    }
    host.innerHTML = html;
    persistState();
  }

  function resolveNameColour() {
    const v = state.nameColour;
    if (v && /^#[0-9a-fA-F]{6}$/.test(v)) return v;
    return NAME_COLOUR_HEX[v] || NAME_COLOUR_HEX.default;
  }

  async function applySkin() {
    if (!preview || !preview.ready) return;
    try {
      const skinState = Object.assign({}, state.skin, {
        nametag: state.nametag,
        nameColour: resolveNameColour(),
        nametagOpts: {
          ranks: state.ntRanks || [],
          bg: (state.nametagOpts && state.nametagOpts.bg) || '#22283b'
        }
      });
      await preview.setState(skinState, COSMETICS, ATLAS_MAP, PET_DEFS);
    } catch (e) { console.warn(e); }
    updateNtHotRect();
    scheduleSnapshot();
    persistState();
  }

  function scheduleSnapshot() {
    clearTimeout(snapshotTimer);
    snapshotTimer = setTimeout(updateSnapshot, 350);
  }

  function updateSnapshot() {
    if (preview && preview.ready) {
      try { snapshotData = preview.snapshot(); } catch (e) { /* ignore */ }
    }
    $$('.RankGenTileSnapshot').forEach(img => {
      if (snapshotData) {
        img.src = snapshotData;
        const stage = img.closest('.HyperRankStage');
        if (stage) stage.classList.add('HyperRankStageDrawn');
      }
    });
  }

  // ============================= ストアトップ =============================
  async function ensureStoreHome() {
    if (STORE_HOME_HTML !== null) return STORE_HOME_HTML;
    try {
      STORE_HOME_HTML = await fetch('assets/store_home_static.html').then(r => r.text());
    } catch (e) {
      console.warn('store home template load failed', e);
      STORE_HOME_HTML = '<!--RG_RANK_TILES-->';
    }
    return STORE_HOME_HTML;
  }

  async function showStoreHome() {
    const host = $('#rankgenStoreHost');
    if (!host) return;
    if (!host.dataset.built) {
      const tpl = await ensureStoreHome();
      host.innerHTML = tpl.replace('<!--RG_RANK_TILES-->', '<div id="rankgenRankTiles"></div>');
      host.dataset.built = '1';
      // 新着セールのカウントダウン表示を開始
      host.querySelectorAll('.DaysClockCountdown').forEach(el => { el.dataset.clock = '1'; });
      renderRankTiles();
      // ランダム生成済みなら静的パーツ (SuperGems / 新規セール) も抽選結果を反映
      if (host.dataset.storeStaticRand) randomizeStoreStatic();
    }
    host.className = 'Store';
    host.style.cssText = '';
    host.style.display = '';
    syncStoreResponsive();   // クラスを付け直したので portrait/compact を再同期
  }

  function hideStoreHome() {
    const host = $('#rankgenStoreHost');
    if (!host) return;
    host.className = 'Menu ShopBody HidableBannerWrapperHidden';
    host.style.cssText = 'position: absolute; visibility: hidden; opacity: 0; pointer-events: none;';
    host.style.display = 'none';
  }

  function rankTileHtml(rank, i) {
    const logoSrc = ($('#rankgenTitleBox img.HyperRankLogo') || {}).src || '';
    const perks = rank.tilePerks.map(p =>
      `<li><span class="HyperRankPerkIcon">${svgIcon(p.icon)}</span>${p.rainbow ? `<span class="StoreRainbowText">${rainbowize(p.label)}</span>` : esc(p.label)}</li>`
    ).join('');
    const tileCls = rank.kind === 'super'
      ? 'StoreTile StoreSuperRankTile'
      : 'StoreTile StoreSuperRankTile StoreHyperRankTile';
    // 本家 (2026-12 のストア) と同じく、Super / Hyper どちらのタイルにも
    // 右側に 3D キャラプレビューのライブステージを置く。
    // (旧: 無印 Super は静的スナップショットのみ → タイルの高さが Hyper と
    //  揃わず本家と見た目が違っていた。ステージ幅は gen.css で無印 Super にも当てる)
    const stageHtml =
      `<div class="HyperRankStage StoreHyperRankTileStage">` +
      `<div class="HyperRankStageGlow"></div>` +
      `<img class="HyperRankLogo HyperRankStageStandIn" src="${logoSrc}" alt="" draggable="false">` +
      `<div class="HyperRankStageLive"><div class="CharCustomisationPreview"><img class="RankGenTileSnapshot" alt="" draggable="false"></div></div>` +
      `<div class="HyperRankStageFloor"></div></div>`;
    return `<div class="${tileCls}" data-ranktile="${i}" aria-label="${esc(rank.title)}" draggable="true">` +
      stageHtml +
      `<div class="StoreTileContent">` +
      `<div class="StoreTileTitle StoreSuperRankTitle">${titleIconHtml(rank, logoSrc)} ${esc(rank.title)}</div>` +
      `<ul class="HyperRankTilePerks">${perks}</ul>` +
      `<div class="StoreTileActions"><div class="StoreSubscribe"><div class="StoreCta StoreSubscribeCta"><div class="NewButton HyperButton StoreSubscribeButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><span class="StoreCtaLabel">${esc(rank.subscribe)}</span></div></div><span class="StoreSubscribeSave">${esc(rank.saveBadge)}</span></div></div>` +
      `<div class="StoreCta StoreCtaLabelFirst"><div class="NewButton DarkBlueButton StoreCtaButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><span class="StoreCtaLabel" title="${esc(rank.buyLabel)}">${esc(rank.buyLabel)}</span><span class="StoreCtaPrice">·<span class="PremiumCurrencyAmount"><img class="PremiumCurrencyIcon" src="static/media/superGem.c1f678d63014e29926031a861d0a0671.svg" alt="" draggable="false">${esc(rank.buyPrice)}</span></span></div></div></div></div>` +
      `</div></div>`;
  }

  function renderRankTiles() {
    const host = $('#rankgenRankTiles');
    if (!host) return;
    host.innerHTML = state.ranks.map(rankTileHtml).join('');
    $$('.StoreTile[data-ranktile]', host).forEach(el => {
      el.addEventListener('click', () => {
        state.activeRank = +el.dataset.ranktile;
        if (state.storeView !== 'detail') setStoreView('detail');
        applyAll();
        // パネルが配色タブ等を開いたままでも表示中ランクの値に追従させる
        // (色コントロール全てが前のランクの古い値のままになるのを防ぐ)
        updatePanelInputs();
      });
    });
    updateSnapshot();
  }

  // 新着セールのカウントダウン (NewPlayerDealBanner の時計)
  function startClock() {
    setInterval(() => {
      $$('[data-clock]').forEach(el => {
        const m = /^(\d+)d\s*(\d+):(\d+):(\d+)$/.exec(el.textContent.trim());
        if (!m) return;
        let d = +m[1], h = +m[2], mi = +m[3], s = +m[4];
        s -= 1;
        if (s < 0) { s = 59; mi -= 1; }
        if (mi < 0) { mi = 59; h -= 1; }
        if (h < 0) { h = 23; d -= 1; }
        if (d < 0) { d = 0; h = 0; mi = 0; s = 0; }
        el.textContent = `${d}d ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      });
    }, 1000);
  }

  // ============================= Block Pass 画面 =============================
  function bpRewardIcon(r) {
    if (!r) return '';
    switch (r.type) {
      case 'xp':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-xpBoost"><span class="SeasonPassRewardIconMultiplier"><span>${esc(r.mult || '2×')}</span><span class="SeasonPassRewardIconMultiplierXp">XP</span></span></span>`;
      case 'gems':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-gameCurrency">${svgIcon('coins')}</span>`;
      case 'bonus':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-superGemBonus"><img class="SeasonPassRewardIconPreview" src="static/media/${esc(r.img || 'tier2')}.webp" alt="" draggable="false"></span>`;
      case 'effect':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic SeasonPassRewardIconWithEffect"><span class="SeasonPassRewardIconPreview SeasonPassRewardIconEffect">${PACK_EFFECTS[r.effect] || PACK_EFFECTS.aurora}</span></span>`;
      case 'char': {
        bpNormalizeCharReward(r);
        const imgs = r.imgs;
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic"><span class="SeasonPassRewardIconPreview SeasonPassRewardIconCharacter">${imgs.map(n => `<img src="textures/charSkins/previews/${esc(n)}.png" alt="" draggable="false">`).join('')}</span></span>`;
      }
      default: // cosmetic (単一画像) — 本家DOM: img自体に SeasonPassRewardIconPreview クラス
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic">${r.img ? `<img class="SeasonPassRewardIconPreview" src="textures/charSkins/previews/${esc(r.img)}.png" alt="" draggable="false">` : ''}</span>`;
    }
  }

  function bpTileHtml(r, tier, rail, final) {
    if (!r) return '';
    const bp = state.bp;
    const reached = tier <= bp.header.tier;
    const claimed = tier <= (bp.claimedUpTo || 0);
    const hyper = rail === 'hyper';
    const owned = !hyper || bp.hyperOwned;
    const claimable = reached && owned && !claimed;
    const locked = !reached || !owned;
    let cls = 'SeasonPassRewardTile SeasonPassRewardTile-large';
    if (locked) cls += ' SeasonPassRewardTile-locked';
    if (claimable) cls += ' SeasonPassRewardTile-claimable';
    if (claimed) cls += ' SeasonPassRewardTile-claimed';
    if (hyper) cls += ' SeasonPassRewardTile-hyper';
    const padlock = (hyper && !bp.hyperOwned) ? `<span class="SeasonPassRewardTilePadlock" title="HyperRank reward">${svgIcon('lock')}</span>` : '';
    const claim = claimable ? '<span class="SeasonPassRewardTileClaim">Claim</span>' : '';
    const ribbon = final ? '<span class="SeasonPassTrackFinalRibbon">Final reward</span>' : '';
    let openTagExtra = '';
    if (r.gameArt && r.type === 'gems') {
      // CSS の url() を var() 経由で使うと CSS ファイル位置基準で解決される
      // (→ /static/css/textures/... の 404) ので、必ず絶対URLに解決してから埋める
      let artUrl = r.gameArt;
      try { artUrl = new URL(r.gameArt, document.baseURI).href; } catch (e) { /* そのまま */ }
      openTagExtra = ` SeasonPassRewardTile-gameArt" style="--tileGameArt: url('${esc(artUrl)}');`;
    }
    return `<div class="${cls}${openTagExtra}" title="${esc(r.name)}">` +
      `<button type="button" class="SeasonPassRewardTilePreview" aria-label="${esc(r.name)}"></button>` +
      bpRewardIcon(r) +
      `<span class="SeasonPassRewardTileName"><span class="SeasonPassRewardTileNameText SmallTextBold">${esc(r.name)}</span></span>` +
      padlock + claim +
      `<span class="SeasonPassRewardTileConfetti"></span>` + ribbon + `</div>`;
  }

  function renderBpScreen() {
    const host = $('#rankgenBpScreen');
    if (!host || !state.bp) return;
    const bp = state.bp;
    const h = bp.header;
    const logoSrc = ($('#rankgenTitleBox img.HyperRankLogo') || {}).src || '';
    const nTiers = bp.columns.length;
    let cols = '';
    bp.columns.forEach((c, i) => {
      const tier = i + 1;
      const last = i === nTiers - 1;
      // 本家 (バンドル c1.js) の TierNode 状態: tier<=現在 → 'reached' (道路両側 Filled)、
      // tier==現在+1 → 'earning' (左半分に Progress)、それ以外 → 'locked' (何もなし)
      const earning = tier === h.tier + 1;
      const reached = tier <= h.tier;
      const prog = Math.max(0, Math.min(100, h.barPct || 0));
      const nodeCls = earning ? ' SeasonPassTierNodeEarning' : (reached ? ' SeasonPassTierNodeReached' : '');
      const filled = reached ? ' SeasonPassTrackRoadFilled' : '';
      const leftHalf = `<span class="SeasonPassTrackRoadHalf SeasonPassTrackRoadLeft${filled}">${earning ? `<span class="SeasonPassTrackRoadProgress" style="--seasonPassRoadProgress: ${prog}%;"></span>` : ''}</span>`;
      const rightHalf = `<span class="SeasonPassTrackRoadHalf SeasonPassTrackRoadRight${filled}"></span>`;
      cols += `<div class="SeasonPassTrackColumn${last ? ' SeasonPassTrackColumnFinal' : ''}" data-tier="${tier}" draggable="true">`;
      cols += `<div class="SeasonPassTrackSlot SeasonPassTrackSlot-hyper">${bpTileHtml(c.hyper, tier, 'hyper', last)}</div>`;
      cols += `<div class="SeasonPassTrackRoad" draggable="false">${leftHalf}${rightHalf}<span class="SeasonPassTierNode SeasonPassTierNodeLarge${nodeCls}"><span class="SeasonPassTierNodeNumber">${tier}</span></span></div>`;
      cols += `<div class="SeasonPassTrackSlot SeasonPassTrackSlot-free">${bpTileHtml(c.free, tier, 'free', last)}</div>`;
      cols += '</div>';
    });

    const unlockAll = (bp.unlockAll !== false)
      ? `<div class="SeasonPassTrackUnlockAll"><div class="NewButton GoldButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><span class="SeasonPassTrackUnlockAllLabel">Unlock all<span>·</span><span class="PremiumCurrencyAmount"><img class="PremiumCurrencyIcon" src="static/media/superGem.c1f678d63014e29926031a861d0a0671.svg" alt="" draggable="false">${esc(h.unlockPrice)}</span></span></div></div></div>`
      : '';

    const upsell = (!bp.hyperOwned && bp.upsell !== false)
      ? `<div class="SeasonPassHyperUpsell"><span class="SeasonPassHyperUpsellButtonWrapper"><div class="NewButton HyperButton SeasonPassHyperUpsellButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><img class="HyperRankLogo" src="${logoSrc}" alt=""> Get HyperRank</div></div></span></div>`
      : '';

    // 本家DOM: 画面下部の SeasonPassScreenActions (Get HyperRank バー)
    const actions = (!bp.hyperOwned && bp.upsell !== false)
      ? `<div class="SeasonPassScreenActions">${upsell}</div>`
      : '';

    host.innerHTML = `<div class="SeasonPassScreenLoaded">` +
      `<header class="SeasonPassHeader">` +
      `<div class="SeasonPassHeaderTitleBlock"><h1 class="SeasonPassHeaderTitle">${esc(h.title)}</h1>${svgIcon('circle-question', 'CircleInfo SeasonPassHeaderInfo')}</div>` +
      `<div class="SeasonPassHeaderProgress"><div class="SeasonPassHeaderProgressRow">` +
      `<span class="SeasonPassHeaderTierBadge" title="Tier" aria-label="Tier ${esc(h.tier)}">${esc(h.tier)}</span>` +
      `<div class="SeasonPassHeaderBar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(h.barPct || 0)}"><div class="SeasonPassHeaderBarFill" style="width: ${h.barPct || 0}%;"></div><span class="SeasonPassHeaderBarText SmallTextBold">${esc(h.xpText)}</span></div>` +
      `${svgIcon('caret-right', 'SeasonPassHeaderNextArrow')}<span class="SeasonPassHeaderNextTier">${esc(h.nextTier)}</span></div>` +
      `<div class="SeasonPassHeaderFootnotes">` +
      `<span class="SeasonPassHeaderTimeLeft">${svgIcon('hourglass')} ${esc(h.timeLeft)}</span>` +
      (h.hint ? `<span class="SeasonPassHeaderHint">${esc(h.hint)}</span>` : '') +
      (h.guest ? `<span class="SeasonPassHeaderGuest">${esc(h.guest)}</span>` : '') +
      `</div></div></header>` +
      `<div class="SeasonPassTrack${bp.hyperOwned ? '' : ' SeasonPassTrackHyperLocked'}">` +
      `<div class="SeasonPassTrackLabels">` +
      `<div class="SeasonPassTrackLabel SeasonPassTrackLabelHyper SeasonPassTrackLabelWithUpsell">` +
      `<span class="SeasonPassTicket SeasonPassTicket-hyper"><span class="SeasonPassTicketStub"><img class="HyperRankLogo" src="${logoSrc}" alt=""></span><span class="SeasonPassTicketBody"><span class="SeasonPassTicketName">${esc(h.ticketHyper)}</span></span><span class="SeasonPassTicketLock" title="HyperRank reward">${svgIcon('lock')}</span></span>` +
      upsell +
      `</div>` +
      `<div class="SeasonPassTrackLabel SeasonPassTrackLabelFree"><span class="SeasonPassTicket SeasonPassTicket-free"><span class="SeasonPassTicketStub">${svgIcon('star')}</span><span class="SeasonPassTicketBody"><span class="SeasonPassTicketName">${esc(h.ticketFree)}</span></span></span></div>` +
      `</div>` +
      `<div class="SeasonPassTrackScroller"><div class="SeasonPassTrackRow">${cols}${unlockAll}</div></div>` +
      `</div>${actions}</div>`;
    wireBpScreen();
    persistState();
  }

  // Block Pass 画面の操作: ホイール/ドラッグで横スクロール + 列クリックでエディタ連動
  function wireBpScreen() {
    const scroller = document.querySelector('.SeasonPassTrackScroller');
    if (scroller && !scroller.dataset.rgWired) {
      scroller.dataset.rgWired = '1';
      // ホイール (縦) → 横スクロール (本家のゲームUIと同様にトラックをホイールで送れる)
      scroller.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          const before = scroller.scrollLeft;
          scroller.scrollLeft += e.deltaY;
          if (scroller.scrollLeft !== before) e.preventDefault();
        }
      }, { passive: false });
      // ドラッグでトラックを送る (道部分・ティアノード上)
      let drag = null;
      scroller.addEventListener('pointerdown', (e) => {
        if (!e.target.closest('.SeasonPassRewardTile')) drag = { x: e.clientX, sl: scroller.scrollLeft, moved: 0 };
      });
      window.addEventListener('pointermove', (e) => {
        if (!drag) return;
        drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x));
        scroller.scrollLeft = drag.sl - (e.clientX - drag.x);
      });
      window.addEventListener('pointerup', () => { setTimeout(() => { drag = null; }, 0); });
    }
    // 列クリック → そのティアをエディタで選択
    $$('.SeasonPassTrackColumn').forEach(col => {
      if (col.dataset.rgWired) return;
      col.dataset.rgWired = '1';
      col.addEventListener('click', () => {
        bpEditTier = Math.min(Math.max(0, (+col.dataset.tier || 1) - 1), state.bp.columns.length - 1);
        const sel = $('#rgBpTierSel');
        if (sel) sel.value = String(bpEditTier);
        renderBpRewardEditor();
      });
    });
  }

  // SuperRank広告テーブルの特典行の既定値 (本家DOMから抽出した7行)
  function defaultSrPerks() {
    return [
      { text: 'Block Pass Hyper rewards', rainbow: false },
      { text: 'Play Bloxd', rainbow: false },
      { text: 'Colourful Names', rainbow: true },
      { text: 'Unlock Capes', rainbow: false },
      { text: 'HyperRank Nametag', rainbow: false },
      { text: 'No Adverts', rainbow: false },
      { text: '200 Friends', rainbow: false }
    ];
  }

  function promoBannerHtml() {
    const p = state.bp.promo;
    const slotStyle = 'align-items: center; justify-content: center; --ad-banner-scale: 1; display: flex; --ad-slot-width: 970px; --ad-slot-height: 90px;';
    const bloxd = '<div class="BloxdAdContainer" style="left: 50%; top: 50%; transform: translate(-50%, -50%);">';
    if (p.type === 'superrank' && typeof window.SUPERRANK_AD_HTML === 'string') {
      // 本家 SuperRankAd (HyperRank 広告) — DOMをそのまま再現
      const ad = window.SUPERRANK_AD_HTML
        .replace(/\{\{TITLE\}\}/g, esc(p.srTitle || 'HyperRank'))
        .replace(/\{\{SUBTITLE\}\}/g, esc(p.srSubTitle || 'Get perks and help support the development of Bloxd!'))
        .replace(/\{\{CTA\}\}/g, esc(p.cta || 'Get It Now!'));
      // 特典行 (Colourful Names / Unlock Capes 等) を編集内容で差し替え
      // (テーブルは Free/Hyper の同一文言が1行に2箇所 → 行番号 = 出現順/2)
      let ad2 = ad;
      if (Array.isArray(p.srPerks) && p.srPerks.length) {
        let cellIdx = -1;
        ad2 = ad.replace(/<span class="PerkText SmallTextLight">([\s\S]*?)<\/span>/g, (m0, inner) => {
          cellIdx++;
          const row = p.srPerks[Math.floor(cellIdx / 2)];
          if (!row) return m0;
          const body = row.rainbow ? rainbowize(row.text || '') : esc(row.text || '');
          return `<span class="PerkText SmallTextLight">${body}</span>`;
        });
      }
      return `<div class="AdBannerContainer" style="${slotStyle}">${bloxd}${ad2}</div>`;
    }
    const chars = [p.chars[0], p.chars[1], p.chars[2], p.chars[3]].map(c =>
      `<img alt="character preview" class="CosmeticPackAdCharacterPreview" src="textures/charSkins/previews/${esc(c || 'character_jean_preview')}.png">`).join('');
    return `<div class="AdBannerContainer" style="${slotStyle}">` +
      bloxd +
      `<div class="AdBanner CosmeticPackAd CosmeticPackAd728x90" style="scale: 1; transform-origin: center center;">` +
      `<div class="HighSocietyPackBackground PackBackground"><div class="HighSocietyPackBackgroundInner">` +
      `<div class="HighSocietyBlob HighSocietyBlob1"></div><div class="HighSocietyBlob HighSocietyBlob2"></div><div class="HighSocietyBlob HighSocietyBlob3"></div><div class="HighSocietyBlob HighSocietyBlob4"></div><div class="HighSocietyBlob HighSocietyBlob5"></div><div class="HighSocietyBlob HighSocietyBlob6"></div></div></div>` +
      `<div class="CosmeticPackAdOverlay"><div class="CosmeticPackAdCharacters">${chars}</div>` +
      `<div class="CosmeticPackAdFooter"><div class="CosmeticPackAdTitle"><div class="CosmeticPackAdName">${esc(p.name)}</div>` +
      `<div class="CosmeticPackAdItemCount"><span class="CosmeticPackAdItemCountInner">${esc(p.count)}</span></div></div>` +
      `<span class="CosmeticPackAdCta">${esc(p.cta)} ${svgIcon('arrow-up')}</span></div></div></div></div></div>`;
  }

  // ============================= パネル =============================
  function buildPanel() {
    // 小タイルのホストを BattlePass タイルの後ろに挿入
    const bpTile = document.querySelector('.HyperRankPerkTile.HyperRankBattlePassPerk');
    if (bpTile && bpTile.parentElement && !$('#rankgenTiles')) {
      const host = document.createElement('div');
      host.id = 'rankgenTiles';
      host.style.display = 'contents';
      bpTile.parentElement.insertBefore(host, bpTile.nextSibling);
    }

    const panel = document.createElement('div');
    panel.id = 'rankgenPanel';
    panel.innerHTML = panelHtml();
    document.body.appendChild(panel);
    document.documentElement.classList.add('rgPanel');
    document.documentElement.setAttribute('lang', LANG === 'en' ? 'en' : 'ja');

    bindPanel();
    buildSkinPicker();
    updatePanelInputs();
    buildSaveDock();
    ensurePanelGrip();   // 右端の幅リサイズ境界

    // select をリッチドロップダウンに差し替え (再レンダリング後も自動追従)
    try {
      new MutationObserver(() => refreshPanelSelects()).observe(panel, { childList: true, subtree: true });
    } catch (e) { /* 古いブラウザは素の select のまま */ }
    refreshPanelSelects();

    // パネル分の領域にゲーム画面が収まるよう縮小率を更新
    updateShift();
    window.addEventListener('resize', updateShift);
  }

  function updateShift() {
    const root = document.documentElement;
    const pw = parseFloat(getComputedStyle(root).getPropertyValue('--rgPanelW')) || 336;
    root.style.setProperty('--rgZoom', Math.max(0.4, (window.innerWidth - pw) / window.innerWidth));
    // 縮小率が変わるとストアの実効幅も変わる → レイアウトクラスを再判定
    syncStoreResponsive();
  }

  // ---- エディタ幅の変更 (右端の境界ドラッグ / ダブルクリックで初期幅へ) ----
  const PANEL_W_DEFAULT = 336, PANEL_W_MIN = 250, PANEL_W_MAX = 640;
  function applyPanelW(w, save) {
    w = Math.round(+w || 0);
    if (!w) return;
    const maxW = Math.max(PANEL_W_MIN, Math.min(PANEL_W_MAX, Math.round(window.innerWidth * 0.7)));
    w = Math.max(PANEL_W_MIN, Math.min(w, maxW));
    document.documentElement.style.setProperty('--rgPanelW', w + 'px');
    if (save && state) { state.panelW = w; persistState(); }
    updateShift();
  }
  function ensurePanelGrip() {
    const panel = $('#rankgenPanel');
    if (!panel || document.getElementById('rgPanelGrip')) return;
    const grip = document.createElement('div');
    grip.id = 'rgPanelGrip';
    grip.title = t('ドラッグで幅を変更') + ' / ' + t('ダブルクリックで初期幅に戻す');
    panel.appendChild(grip);
    let dragging = false;
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      dragging = true;
      try { grip.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      document.documentElement.classList.add('rgPanelResizing');
    });
    grip.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      applyPanelW(e.clientX, false);
    });
    const finish = (e) => {
      if (!dragging) return;
      dragging = false;
      document.documentElement.classList.remove('rgPanelResizing');
      applyPanelW(e.clientX, true);
    };
    grip.addEventListener('pointerup', finish);
    grip.addEventListener('pointercancel', finish);
    grip.addEventListener('dblclick', () => {
      if (state) delete state.panelW;
      applyPanelW(PANEL_W_DEFAULT, false);
      persistState();
      showToast(t('初期幅に戻しました'), true);
    });
  }

  function panelHtml() {
    // ヘッダーは2行構造 (1行目: タイトル+言語+編集+GitHub / 2行目: サブタイトル+保存状態)。
    // 保存状態テキストは固定幅 → テキストが変わってもタイトルが折り返し↔復帰を繰り返さない。
    return `
    <div class="rgHead">\
<div class="rgHeadRow"><svg viewBox="0 0 512 512" class="rgHeadIcon"><path fill="currentColor" d="M404.7 216.1c12.3-39.7-5.1-82.7-41-101.9L288 75.9V32c0-17.7-14.3-32-32-32s-32 14.3-32 32V67.1l-87.6 20.7c-37.3 8.8-58.9 46.9-47.7 83.4 5.8 18.9 5.5 39.1-.8 57.9L73.9 320.6c-10.2 32.7 3.2 68.1 32.6 83.7l82.9 43.9c21.8 11.5 45.4 18.9 69.7 21.8v8.2c0 17.7 14.3 32 32 32s32-14.3 32-32v-8.2c24.3-2.9 47.9-10.3 69.7-21.8l82.9 43.9c29.4-15.6 42.8-51 32.6-83.7l-14.1-91.5c-6.2-18.8-6.5-39-.7-57.9zM256 320c-44.2 0-80-35.8-80-80s35.8-80 80-80 80 35.8 80 80-35.8 80-80 80z"/></svg><b class="rgHeadTitle">Rank Generator</b><span class="rgLang" id="rgLangBtns" title="Language / 言語"><button class="rgLangBtn${LANG === 'ja' ? ' on' : ''}" data-lang="ja" type="button">JA</button><button class="rgLangBtn${LANG === 'en' ? ' on' : ''}" data-lang="en" type="button">EN</button></span><label class="rgCheck rgEditTgl" title="${t('編集できる場所をホバーでハイライト')}"><input type="checkbox" id="rgEditMode" checked><span>${t('編集')}</span></label><a class="rgHeadGit" href="https://github.com/imu31465/bloxd-rank-generator" target="_blank" rel="noopener noreferrer" title="${t('GitHub リポジトリ')}" aria-label="GitHub"><svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg></a><button type="button" class="rgSheetTgl" id="rgSheetTgl" aria-label="${t('エディタを開く')}" title="${t('エディタを開く')} / ${t('エディタを閉じる')}"><svg viewBox="0 0 320 512" aria-hidden="true"><path fill="currentColor" d="M182.6 137.4c-12.5-12.5-32.8-12.5-45.3 0l-96 96c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L160 205.3l73.4 73.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-96-96zm96 128-96 96c-12.5 12.5-32.8 12.5-45.3 0l-96-96c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 306.7l73.4-73.4c12.5-12.5 32.8-12.5 45.3 0s12.5 32.8 0 45.3z"/></svg></button></div>\
<div class="rgHeadRow rgHeadSub"><small>${t('BLOXD.IO (非公式)')}</small><span class="rgSaveState" id="rgSaveState">${t('自動保存 ON')}</span></div></div>
    <div class="rgTopTabs">
      <button class="rgTopTab on" data-top="store">${t('Store')}</button>
      <button class="rgTopTab" data-top="blockpass">${t('BlockPass')}</button>
    </div>
    <div class="rgBody">
      <div class="rgPages" data-top-page="store">
        <div class="rgSubTabs">
          <button class="rgTab on" data-tab="basic">${t('基本')}</button>
          <button class="rgTab" data-tab="tabTitles">${t('タブ名')}</button>
          <button class="rgTab" data-tab="ranks">${t('ランク')}</button>
          <button class="rgTab" data-tab="nametag">${t('ネームタグ')}</button>
          <button class="rgTab" data-tab="screen">${t('画面')}</button>
          <button class="rgTab" data-tab="skin">${t('スキン')}</button>
          <button class="rgTab" data-tab="benefits">${t('特典')}</button>
          <button class="rgTab" data-tab="tiles">${t('タイル')}</button>
          <button class="rgTab" data-tab="tilePerks">${t('タイル特典')}</button>
          <button class="rgTab" data-tab="bpTeaser">${t('BP紹介')}</button>
        </div>
        <div class="rgSubPages">
          <div class="rgPage" data-page="basic">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ランク表示 (詳細ページ)')}</div>
              <label>${t('ランク名')}</label><input type="text" id="rgTitle">
              <label>${t('ランク名のアイコン')}</label><select class="rgTitleIcon" id="rgTitleIcon"></select>
              <div class="rgColorCtlWrap"><label>${t('ランク名のアイコン色')}</label><div class="rgColorCtl" data-cc="titleIconColor"></div></div>
              <button class="rgAdd" id="rgTitleIconColorReset" type="button">${t('既定に戻す')}</button>
              <div class="rgNote" id="rgTitleIconColorNote">${t('アイコン色は未設定です (既定の見た目)。色を選ぶと詳細ページとストアトップのタイル両方に反映されます。')}</div>
              <div class="rgColorCtlWrap"><label>${t('ランク名の文字色')}</label><div class="rgColorCtl" data-cc="title"></div></div>
              <div class="rgRow">
                <div>
                  <label>${t('サブスク文言')}</label><input type="text" id="rgSubscribe">
                  <div class="rgColorCtlWrap"><label>${t('購読ボタンの色')}</label><div class="rgColorCtl" data-cc="subBtn"></div></div>
                </div>
                <div>
                  <label>${t('割引バッジ')}</label><input type="text" id="rgSave">
                  <div class="rgColorCtlWrap"><label>${t('SAVE バッジ (背景)')}</label><div class="rgColorCtl" data-cc="saveBg"></div></div>
                  <div class="rgColorCtlWrap"><label>${t('SAVE バッジ (文字)')}</label><div class="rgColorCtl" data-cc="saveText"></div></div>
                </div>
              </div>
              <div class="rgRow">
                <div>
                  <label>${t('購入ボタン文言')}</label><input type="text" id="rgBuyLabel">
                  <div class="rgColorCtlWrap"><label>${t('購入ボタンの色')}</label><div class="rgColorCtl" data-cc="buyBtn"></div></div>
                </div>
                <div><label>${t('価格 (ジェム)')}</label><input type="text" id="rgBuyPrice"></div>
              </div>
              <div class="rgNote">${t('これらの色はストアトップのランクタイルにも使われます。')}</div>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ウォレット / タブ')}</div>
              <div class="rgRow">
                <div><label>${t('ウォレット残高')}</label><input type="text" id="rgWallet"></div>
                <div><label>${t('PLUS表示')}</label><label class="rgCheck" style="margin-top:1.4rem"><input type="checkbox" id="rgPlus"><span>${t('表示')}</span></label></div>
              </div>
              <label class="rgCheck"><input type="checkbox" id="rgStoreNew"><span>${t('Storeタブに「NEW」バッジを表示')}</span></label>
            </div>
          </div>

          <div class="rgPage" data-page="tabTitles" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('上部メニュータブの名前')}</div>
              <div class="rgRow">
                <div><label>${t('設定タブ (O)')}</label><input type="text" id="rgTabSettings" maxlength="40"></div>
                <div><label>${t('プレイヤータブ (N)')}</label><input type="text" id="rgTabPlayer" maxlength="40"></div>
              </div>
              <div class="rgRow">
                <div><label>${t('ソーシャルタブ')}</label><input type="text" id="rgTabSocial" maxlength="40"></div>
                <div><label>${t('実績タブ')}</label><input type="text" id="rgTabAchievements" maxlength="40"></div>
              </div>
              <div class="rgRow">
                <div><label>${t('ストアタブ')}</label><input type="text" id="rgTabStore" maxlength="40"></div>
                <div><label>${t('Block Passタブ')}</label><input type="text" id="rgTabBlockpass" maxlength="40"></div>
              </div>
              <div class="rgNote">${t('空欄で初期値に戻ります。ラベルには絵文字も使えます。')}</div>
              <button class="rgAdd" id="rgTabTitlesReset">${t('タブ名を初期値に戻す')}</button>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('Block Pass タブの絵文字')}</div>
              <div class="rgEmojiRow" id="rgEmojiRow"></div>
              <div class="rgRow">
                <div><label>${t('絵文字 (自由入力)')}</label><input type="text" id="rgTabBpEmoji" maxlength="8"></div>
              </div>
              <div class="rgNote">${t('本家ではシーズンでタブの絵文字が変わります。「なし」で消せます。')}</div>
            </div>
          </div>

          <div class="rgPage" data-page="ranks" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ランク一覧 — ストアトップに並びます')}</div>
              <div id="rgRankList"></div>
              <button class="rgAdd" id="rgAddRank">${t('+ ランクを追加')}</button>
              <div class="rgNote">${t('選択中のランクが「基本 / ランク / 特典 / タイル」タブの編集対象です。ストアトップのランクタイルをクリックすると詳細ページが開きます (戻るボタンでトップへ)。')}</div>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('選択中のランクのグラデ / タイル枠')}</div>
              <div class="rgColorCtlWrap"><label>${t('グラデ左下')}</label><div class="rgColorCtl" data-cc="grad0"></div></div>
              <div class="rgColorCtlWrap"><label>${t('グラデ中間')}</label><div class="rgColorCtl" data-cc="grad1"></div></div>
              <div class="rgColorCtlWrap"><label>${t('右上グラデ')}</label><div class="rgColorCtl" data-cc="grad2"></div></div>
              <div class="rgColorCtlWrap"><label>${t('グラデ右下')}</label><div class="rgColorCtl" data-cc="grad3"></div></div>
              <div class="rgColorCtlWrap"><label>${t('タイルの枠線の色')}</label><div class="rgColorCtl" data-cc="border"></div></div>
              <div class="rgPresets">
                <button class="rgMini" data-preset="default">${t('本家(青)')}</button>
                <button class="rgMini" data-preset="purple">${t('紫')}</button>
                <button class="rgMini" data-preset="red">${t('赤')}</button>
                <button class="rgMini" data-preset="green">${t('緑')}</button>
                <button class="rgMini" data-preset="gold">${t('金')}</button>
                <button class="rgMini" data-preset="pink">${t('ピンク')}</button>
              </div>
              <div class="rgNote">${t('グラデは詳細ページの背景とストアトップのランクタイルの両方に使われます。プリセットはグラデ・枠線に加えてランク名や特典数値の色も一緒に変えます。')}</div>
            </div>
          </div>

          <div class="rgPage" data-page="nametag" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ランク — ネームタグの左に並びます')}</div>
              <div id="rgNtRankList"></div>
              <div class="rgNtAddLbl">${t('ランクを追加')}</div>
              <div class="rgNtAddRow" id="rgNtRankAdd"></div>
              <div id="rgNtRankColorsBox">
                <div class="rgBoxTitle" id="rgNtColorTitle">${t('選択中のランクの色')}</div>
                <div class="rgColorCtlWrap"><label id="rgNtC0Lbl">${t('グラデ上')}</label><div class="rgColorCtl" data-cc="ntC0"></div></div>
                <div class="rgColorCtlWrap"><label id="rgNtC1Lbl">${t('グラデ下')}</label><div class="rgColorCtl" data-cc="ntC1"></div></div>
              </div>
              <div class="rgNote">${t('本家と同じランクを付けられます。Hyper は何個でも重ねて付けられ、左からの並び順がそのまま表示されます。行をクリックすると色を編集できます。')}</div>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('名前 (3D頭上)')}</div>
              <label>${t('名前')}</label><input type="text" id="rgNametag" maxlength="24">
              <label>${t('名前の色 (本家パレット)')}</label>
              <div class="rgPalette" id="rgNamePalette"></div>
              <div class="rgColorCtlWrap"><label>${t('名前の色 (カスタム)')}</label><div class="rgColorCtl" data-cc="nameColour"></div></div>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ネームタグ背景')}</div>
              <div class="rgColorCtlWrap"><label>${t('背景色')}</label><div class="rgColorCtl" data-cc="ntBg"></div></div>
            </div>
          </div>

          <div class="rgPage" data-page="screen" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('画面の背景 / メニューバー')}</div>
              <div class="rgColorCtlWrap"><label>${t('画面背景 (上)')}</label><div class="rgColorCtl" data-cc="gameBgTop"></div></div>
              <div class="rgColorCtlWrap"><label>${t('画面背景 (下)')}</label><div class="rgColorCtl" data-cc="gameBgBottom"></div></div>
              <div class="rgColorCtlWrap"><label>${t('上部メニューバーの色')}</label><div class="rgColorCtl" data-cc="menuBar"></div></div>
              <div class="rgNote">${t('画面背景を好きな色に変えられます (上下でグラデも可)。Store / Block Pass どちらの画面にも適用されます。')}</div>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ストアの装飾 (全画面共通)')}</div>
              <div class="rgColorCtlWrap"><label>${t('ゴールド部分の色')}</label><div class="rgColorCtl" data-cc="storeAccent"></div></div>
              <div class="rgColorCtlWrap"><label>${t('おまけバッジの色')}</label><div class="rgColorCtl" data-cc="storeSplit"></div></div>
              <div class="rgColorCtlWrap"><label>${t('セール帯の色')}</label><div class="rgColorCtl" data-cc="storeBanner"></div></div>
              <div class="rgColorCtlWrap"><label>${t('閉じるボタンの色')}</label><div class="rgColorCtl" data-cc="storeClose"></div></div>
              <div class="rgNote">${t('ゴールド部分は値引きタグ・購入ボタン・南京錠・リボンなど、画面共通の金装飾です。')}</div>
              <button class="rgAdd" id="rgBgReset">${t('背景と装飾を初期値に戻す')}</button>
            </div>
          </div>

          <div class="rgPage" data-page="skin" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('コスメ / ペット')}</div>
              <div class="rgSkinTabs" id="rgSkinTabs"></div>
              <div class="rgSkinGrid" id="rgSkinGrid"></div>
            </div>
          </div>

          <div class="rgPage" data-page="benefits" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ゲーム特典')} <small class="rgBoxSub">${t('詳細ページ下部の Free / ランク値 比較リスト')}</small></div>
              <div id="rgGroups"></div>
              <button class="rgAdd" id="rgAddGroup">${t('+ グループを追加')}</button>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('比較リストの色')}</div>
              <div class="rgColorCtlWrap"><label>${t('比較グループ見出しの色')}</label><div class="rgColorCtl" data-cc="groupTitle"></div></div>
              <div class="rgColorCtlWrap"><label>${t('特典数値色')}</label><div class="rgColorCtl" data-cc="hyper"></div></div>
              <div class="rgColorCtlWrap"><label>${t('無料枠の色')}</label><div class="rgColorCtl" data-cc="free"></div></div>
              <div class="rgNote">${t('特典数値の色は、BP 紹介タイルの報酬枠やスーパーランクのタイトルにも使われます。')}</div>
            </div>
          </div>

          <div class="rgPage" data-page="tiles" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('特典タイル')} <small class="rgBoxSub">${t('詳細ページ中央の特典タイル')}</small></div>
              <div id="rgTilesEdit"></div>
              <button class="rgAdd" id="rgAddTile">${t('+ タイルを追加')}</button>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('タイル / アイコンの色')}</div>
              <div class="rgColorCtlWrap"><label>${t('タイル背景色')}</label><div class="rgColorCtl" data-cc="tile"></div></div>
              <div class="rgColorCtlWrap"><label>${t('アイコン色')}</label><div class="rgColorCtl" data-cc="icon"></div></div>
              <div class="rgColorCtlWrap"><label>${t('アイコン枠の色')}</label><div class="rgColorCtl" data-cc="iconRing"></div></div>
              <div class="rgColorCtlWrap"><label>${t('特典ラベルの文字色')}</label><div class="rgColorCtl" data-cc="perkText"></div></div>
              <div class="rgColorCtlWrap"><label>${t('サブテキストの文字色')}</label><div class="rgColorCtl" data-cc="subText"></div></div>
              <div class="rgNote">${t('ストアトップのタイル内リスト (タイル特典タブ) の文字色・アイコン枠にも同じ色が使われます。')}</div>
            </div>
          </div>

          <div class="rgPage" data-page="tilePerks" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ランクタイルの特典リスト')} <small class="rgBoxSub">${t('ストアトップのタイル内リスト')}</small></div>
              <div id="rgTilePerks"></div>
              <button class="rgAdd" id="rgAddTilePerk">${t('+ 項目を追加')}</button>
              <div class="rgNote">${t('文字色・アイコン枠の色は「タイル」タブで編集します。')}</div>
            </div>
          </div>

          <div class="rgPage" data-page="bpTeaser" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('Block Pass 紹介')} <small class="rgBoxSub">${t('詳細ページの Block Pass タイル')}</small></div>
              <div class="rgRow">
                <div><label>${t('タイトル')}</label><input type="text" id="rgBpTitle"></div>
                <div><label>${t('期間')}</label><input type="text" id="rgBpSub"></div>
              </div>
              <div id="rgFactsEdit"></div>
              <button class="rgAdd" id="rgAddFact">${t('+ 注記を追加')}</button>
              <div id="rgBpEdit"></div>
              <button class="rgAdd" id="rgAddBp">${t('+ 報酬を追加')}</button>
              <div class="rgRow" style="margin-top:.4rem">
                <div><label>${t('+N 表示')}</label><input type="text" id="rgBpMore"></div>
              </div>
              <div class="rgNote">${t('紹介タイルの背景グラデは「ランク」タブ、報酬タイルの枠の色は「特典」タブの設定を使います。')}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="rgPages" data-top-page="blockpass" style="display:none">
        <div class="rgSubTabs">
          <button class="rgTab on" data-tab="bpProgress">${t('進捗')}</button>
          <button class="rgTab" data-tab="bpRewards">${t('報酬')}</button>
          <button class="rgTab" data-tab="bpTickets">${t('チケット')}</button>
          <button class="rgTab" data-tab="bpPromo">${t('プロモ')}</button>
        </div>
        <div class="rgSubPages">
          <div class="rgPage" data-page="bpProgress">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('ヘッダー / XP進捗')}</div>
              <label>${t('タイトル')}</label><input type="text" id="rgBpHTitle">
              <label>${t('ティア')} <span class="rgInlineLbl" id="rgBpTierLbl">0</span></label>
              <input type="range" id="rgBpHTierRange" min="0" max="20" step="1">
              <label>${t('XP (ティア内)')} — <span class="rgInlineLbl" id="rgBpXpLbl">0</span> / <span class="rgInlineLbl" id="rgBpXpMaxLbl">1400</span></label>
              <input type="range" id="rgBpXpRange" min="0" max="1400" step="10">
              <div class="rgRow">
                <div><label>${t('総XP')}</label><input type="number" id="rgBpHTotal" min="0" step="1"></div>
                <div><label>${t('現在ティア')}</label><input type="number" id="rgBpHTier" min="0" step="1"></div>
              </div>
              <div class="rgRow">
                <div><label>${t('XP (ティア内)')}</label><input type="number" id="rgBpXpNum" min="0" step="1"></div>
                <div><label>${t('1ティアのXP')}</label><input type="number" id="rgBpXpPer" min="1" step="1"></div>
              </div>
              <label>${t('XP表示 (「123 / 1400 XP」形式で連動)')}</label><input type="text" id="rgBpXpText">
              <div class="rgNote">${t('XP・進捗バー・ティアは双方向で連動します。XPが満タンになると次のティアへ進み、道のノードと報酬が解放されます。総XPで一気に指定もできます。')}</div>
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('残り時間 / 注記')}</div>
              <label>${t('残り時間')}</label><input type="text" id="rgBpHTime">
              <label>${t('ヒント')}</label><input type="text" id="rgBpHHint">
              <label>${t('ゲスト注記 (空で非表示)')}</label><input type="text" id="rgBpHGuest">
            </div>
            <div class="rgBox">
              <div class="rgBoxTitle">${t('Block Pass のテーマ色')}</div>
              <div class="rgColorCtlWrap"><label>${t('BP ヘッダーの背景色')}</label><div class="rgColorCtl" data-cc="bpHeader"></div></div>
              <div class="rgColorCtlWrap"><label>${t('BP ゴールド (進捗)')}</label><div class="rgColorCtl" data-cc="bpAccent"></div></div>
              <div class="rgColorCtlWrap"><label>${t('BP ティアノード')}</label><div class="rgColorCtl" data-cc="bpNode"></div></div>
              <div class="rgColorCtlWrap"><label>${t('BP 道 (未進捗)')}</label><div class="rgColorCtl" data-cc="bpRoad"></div></div>
              <div class="rgNote">${t('Block Pass 画面のヘッダー・進捗バー・ティアノード・道の色です。')}</div>
              <button class="rgAdd" id="rgBpThemeReset">${t('テーマ色を初期値に戻す')}</button>
            </div>
          </div>

          <div class="rgPage" data-page="bpRewards" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('報酬トラック')}</div>
              <label>${t('編集するティア')}</label><select id="rgBpTierSel"></select>
              <div class="rgNote">${t('Block Pass 画面の列 (ティア) をクリックしても選択できます。')}</div>
              <div class="rgSlotEdit">
                <div class="rgSlotTitle">${t('Hyper枠')}</div>
                <label>${t('種類')}</label><select id="rgBpRType-h"></select>
                <label>${t('名前')}</label><input type="text" id="rgBpRName-h">
                <div class="rgBpRFields" id="rgBpRFields-h"></div>
              </div>
              <div class="rgSlotEdit">
                <div class="rgSlotTitle">${t('Free枠')}</div>
                <label>${t('種類')}</label><select id="rgBpRType-f"></select>
                <label>${t('名前')}</label><input type="text" id="rgBpRName-f">
                <div class="rgBpRFields" id="rgBpRFields-f"></div>
              </div>
              <div class="rgRow">
                <button class="rgAdd" id="rgAddBpTier">${t('+ ティアを追加')}</button>
                <button class="rgDelTier" id="rgDelBpTier">${t('－ 最後のティアを削除')}</button>
              </div>
            </div>
          </div>

          <div class="rgPage" data-page="bpTickets" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('チケット / 解放状態')}</div>
              <div class="rgRow">
                <div><label>${t('Hyperチケット名')}</label><input type="text" id="rgBpTkHyper"></div>
                <div><label>${t('Freeチケット名')}</label><input type="text" id="rgBpTkFree"></div>
              </div>
              <label class="rgCheck"><input type="checkbox" id="rgBpOwned"><span>${t('HyperRank所持 (Hyper枠を解放)')}</span></label>
              <label>${t('クレーム済みティア (まで)')} — <span class="rgInlineLbl" id="rgBpClLbl">0</span></label>
              <input type="range" id="rgBpClaimedRange" min="0" max="20" step="1">
              <div class="rgRow">
                <div><label>${t('クレーム済みティア')}</label><input type="number" id="rgBpClaimed" min="0" step="1"></div>
                <div><label>${t('まとめて解放 価格')}</label><input type="text" id="rgBpUnlock"></div>
              </div>
              <label class="rgCheck"><input type="checkbox" id="rgBpUnlockShow"><span>${t('「Unlock all」ボタンを表示')}</span></label>
              <label class="rgCheck"><input type="checkbox" id="rgBpUpsell"><span>${t('「Get HyperRank」ボタンを表示 (未所持時)')}</span></label>
            </div>
          </div>

          <div class="rgPage" data-page="bpPromo" style="display:none">
            <div class="rgBox">
              <div class="rgBoxTitle">${t('プロモバナー (下部)')}</div>
              <label class="rgCheck"><input type="checkbox" id="rgBpPromoShow"><span>${t('バナーを表示')}</span></label>
              <label>${t('バナーの種類')}</label>
              <select id="rgBpPromoType">
                <option value="pack">${t('コスメパック広告')}</option>
                <option value="superrank">${t('HyperRank広告')}</option>
              </select>
              <div id="rgBpPromoPackBox">
                <div class="rgRow">
                  <div><label>${t('パック名')}</label><input type="text" id="rgBpPromoName"></div>
                  <div><label>${t('アイテム数')}</label><input type="text" id="rgBpPromoCount"></div>
                </div>
                <label>${t('CTA文言')}</label><input type="text" id="rgBpPromoCta">
                <div class="rgRow" id="rgBpPromoChars"></div>
              </div>
              <div id="rgBpPromoSrBox" style="display:none">
                <label>${t('タイトル')}</label><input type="text" id="rgBpPromoSrTitle">
                <label>${t('サブタイトル')}</label><input type="text" id="rgBpPromoSrSub">
                <label>${t('ボタン文言')}</label><input type="text" id="rgBpPromoSrCta">
                <label>${t('特典行 (テーブル内の文言)')}</label>
                <div id="rgBpPromoSrPerks"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="rgActions">
      <div class="NewButton BlueButton rgBtn" id="rgRandom"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">${t('ランダム')}</div></div>
      <div class="NewButton DarkBlueButton rgBtn" id="rgReset"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">${t('リセット')}</div></div>
    </div>`;
  }

  // ---------------- パネル: スキン ----------------
  const SKIN_CATS = [
    ['char', 'キャラ'],
    ['skin', 'スキン'], ['head', 'ヘア'], ['eyebrows', 'まゆげ'], ['eyes', '目'],
    ['hat', '帽子'], ['back', '背中'], ['body', 'トップス'], ['hands', '手'],
    ['legs', 'ボトムス'], ['shoes', '靴'], ['cape', 'ケープ'], ['pet', 'ペット'], ['aura', 'オーラ'], ['walk', '歩き方']
  ];
  let curSkinCat = 'skin';

  // 本家メインバンドルのキャラクターセット定義 (53種、pj3onf.6e808522)。
  // 1 タップで全身を着替えられる (Infernal は relatedAura: aura_rising_embers も同時装備)。
  const CHAR_SETS = {
    bob: { tier:'common', cosmetics:{ skin:'skin_0_12', hat:'hat_none', head:'head_1_2', eyebrows:'eyebrows_1_2', eyes:'eyes_0_0', back:'back_none', body:'body_4_3', hands:'hands_none', legs:'legs_0_1', shoes:'shoes_0_1' } },
    sara: { tier:'common', cosmetics:{ skin:'skin_0_3', hat:'hat_none', head:'head_7_2', eyebrows:'eyebrows_2_2', eyes:'eyes_0_3', back:'back_none', body:'body_5_1', hands:'hands_none', legs:'legs_2_1', shoes:'shoes_2_0' } },
    emma: { tier:'common', cosmetics:{ skin:'skin_0_18', hat:'hat_none', head:'head_4_1', eyebrows:'eyebrows_2_1', eyes:'eyes_0_1', back:'back_none', body:'body_3_2', hands:'hands_none', legs:'legs_0_2', shoes:'shoes_0_1' } },
    sanjay: { tier:'common', cosmetics:{ skin:'skin_0_5', hat:'hat_none', head:'head_2_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_2', back:'back_none', body:'body_6_5', hands:'hands_none', legs:'legs_0_2', shoes:'shoes_0_0' } },
    leo: { tier:'common', cosmetics:{ skin:'skin_0_18', hat:'hat_none', head:'head_2_2', eyebrows:'eyebrows_3_2', eyes:'eyes_0_0', back:'back_none', body:'body_0_1', hands:'hands_none', legs:'legs_0_0', shoes:'shoes_0_0' } },
    enoch: { tier:'common', cosmetics:{ skin:'skin_0_3', hat:'hat_none', head:'head_2_0', eyebrows:'eyebrows_1_0', eyes:'eyes_0_2', back:'back_none', body:'body_0_1', hands:'hands_none', legs:'legs_0_2', shoes:'shoes_0_0' } },
    isabel: { tier:'common', cosmetics:{ skin:'skin_0_12', hat:'hat_none', head:'head_7_2', eyebrows:'eyebrows_3_2', eyes:'eyes_0_1', back:'back_none', body:'body_3_6', hands:'hands_none', legs:'legs_2_2', shoes:'shoes_0_1' } },
    imara: { tier:'common', cosmetics:{ skin:'skin_0_5', hat:'hat_none', head:'head_3_0', eyebrows:'eyebrows_3_0', eyes:'eyes_0_3', back:'back_none', body:'body_2_7', hands:'hands_none', legs:'legs_2_1', shoes:'shoes_2_1' } },
    alice: { tier:'epic', cosmetics:{ skin:'skin_0_0', hat:'hat_0_2', head:'head_8_0', eyebrows:'eyebrows_2_0', eyes:'eyes_5_4', back:'back_none', body:'body_7_4', hands:'hands_none', legs:'legs_3_0', shoes:'shoes_3_0' } },
    roy: { tier:'epic', cosmetics:{ skin:'skin_0_14', hat:'hat_1_0', head:'head_10_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_2', back:'back_none', body:'body_8_0', hands:'hands_none', legs:'legs_4_2', shoes:'shoes_4_5' } },
    ela: { tier:'epic', cosmetics:{ skin:'skin_0_3', hat:'hat_none', head:'head_11_6', eyebrows:'eyebrows_0', eyes:'eyes_0_1', back:'back_none', body:'body_9_0', hands:'hands_none', legs:'legs_5_0', shoes:'shoes_5_0' } },
    tilly: { tier:'epic', cosmetics:{ skin:'skin_0_15', hat:'hat_2_0', head:'head_12_1', eyebrows:'eyebrows_0', eyes:'eyes_0_0', back:'back_none', body:'body_10_3', hands:'hands_none', legs:'legs_6_4', shoes:'shoes_0_0' } },
    harry: { tier:'epic', cosmetics:{ skin:'skin_0_12', hat:'hat_13_3', head:'head_7_2', eyebrows:'eyebrows_2_2', eyes:'eyes_0_1', back:'back_0_3', body:'body_11_3', hands:'hands_none', legs:'legs_7_3', shoes:'shoes_6_3' } },
    gnome: { tier:'epic', cosmetics:{ skin:'skin_0_16', hat:'hat_14_6', head:'head_13_5', eyebrows:'eyebrows_0', eyes:'eyes_6_0', back:'back_none', body:'body_12_6', hands:'hands_none', legs:'legs_8_6', shoes:'shoes_7_0' } },
    poppy: { tier:'epic', cosmetics:{ skin:'skin_0_3', hat:'hat_15_2', head:'head_4_0', eyebrows:'eyebrows_3_0', eyes:'eyes_0_1', back:'back_none', body:'body_13_3', hands:'hands_none', legs:'legs_9_5', shoes:'shoes_8_4' } },
    daisy: { tier:'epic', cosmetics:{ skin:'skin_0_18', hat:'hat_16_0', head:'head_14_4', eyebrows:'eyebrows_3_1', eyes:'eyes_0_0', back:'back_none', body:'body_14_3', hands:'hands_none', legs:'legs_10_2', shoes:'shoes_9_4' } },
    zara: { tier:'epic', cosmetics:{ skin:'skin_1_3', hat:'hat_17_3', head:'head_0', eyebrows:'eyebrows_0', eyes:'eyes_6_3', back:'back_none', body:'body_15_1', hands:'hands_none', legs:'legs_11_1', shoes:'shoes_10_3' } },
    nova: { tier:'epic', cosmetics:{ skin:'skin_0_10', hat:'hat_18_5', head:'head_2_4', eyebrows:'eyebrows_2_4', eyes:'eyes_2_1', back:'back_none', body:'body_16_5', hands:'hands_none', legs:'legs_12_5', shoes:'shoes_11_5' } },
    rex: { tier:'epic', cosmetics:{ skin:'skin_1_4', hat:'hat_19_4', head:'head_15_0', eyebrows:'eyebrows_0', eyes:'eyes_0_0', back:'back_none', body:'body_17_0', hands:'hands_none', legs:'legs_13_0', shoes:'shoes_12_3' } },
    vex: { tier:'epic', cosmetics:{ skin:'skin_0_5', hat:'hat_20_4', head:'head_9_1', eyebrows:'eyebrows_2_1', eyes:'eyes_9_0', back:'back_1_4', body:'body_18_4', hands:'hands_none', legs:'legs_12_4', shoes:'shoes_13_4' } },
    jean: { tier:'rare', cosmetics:{ skin:'skin_0_3', hat:'hat_21_0', head:'head_16_0', eyebrows:'eyebrows_2_0', eyes:'eyes_8_2', back:'back_none', body:'body_19_3', hands:'hands_none', legs:'legs_15_3', shoes:'shoes_0_0' } },
    jane: { tier:'rare', cosmetics:{ skin:'skin_0_18', hat:'hat_22_7', head:'head_17_4', eyebrows:'eyebrows_3_1', eyes:'eyes_0_0', back:'back_none', body:'body_20_7', hands:'hands_none', legs:'legs_16_7', shoes:'shoes_14_7' } },
    john: { tier:'epic', cosmetics:{ skin:'skin_0_12', hat:'hat_none', head:'head_18_0', eyebrows:'eyebrows_2_0', eyes:'eyes_8_0', back:'back_none', body:'body_21_0', hands:'hands_none', legs:'legs_17_0', shoes:'shoes_0_0' } },
    joe: { tier:'rare', cosmetics:{ skin:'skin_0_16', hat:'hat_none', head:'head_19_3', eyebrows:'eyebrows_1_3', eyes:'eyes_8_1', back:'back_none', body:'body_22_3', hands:'hands_none', legs:'legs_18_0', shoes:'shoes_0_0' } },
    bee: { tier:'epic', cosmetics:{ skin:'skin_2_0', hat:'hat_23_0', head:'head_0', eyebrows:'eyebrows_0', eyes:'eyes_10', back:'back_2', body:'body_23_0', hands:'hands_none', legs:'legs_19', shoes:'shoes_none' } },
    beeKeeper: { tier:'epic', cosmetics:{ skin:'skin_0_3', hat:'hat_24_0', head:'head_1_0', eyebrows:'eyebrows_1_0', eyes:'eyes_0_1', back:'back_none', body:'body_24_0', hands:'hands_none', legs:'legs_20_0', shoes:'shoes_15_0' } },
    gardener: { tier:'epic', cosmetics:{ skin:'skin_0_11', hat:'hat_25_1', head:'head_0', eyebrows:'eyebrows_3_2', eyes:'eyes_0_0', back:'back_3', body:'body_25_1', hands:'hands_none', legs:'legs_21_1', shoes:'shoes_16_1' } },
    brent: { tier:'epic', cosmetics:{ skin:'skin_0_18', hat:'hat_26_0', head:'head_20_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_26_0', hands:'hands_none', legs:'legs_22_0', shoes:'shoes_17_0' } },
    knight: { tier:'legendary', cosmetics:{ skin:'skin_0_10', hat:'hat_27_1', head:'head_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_1', back:'back_none', body:'body_27_1', hands:'hands_none', legs:'legs_23', shoes:'shoes_18' } },
    king: { tier:'legendary', cosmetics:{ skin:'skin_0_18', hat:'hat_28_2', head:'head_2_2', eyebrows:'eyebrows_1_2', eyes:'eyes_0_0', back:'back_4_2', body:'body_28_2', hands:'hands_none', legs:'legs_24_2', shoes:'shoes_19_1' } },
    jester: { tier:'legendary', cosmetics:{ skin:'skin_0_18', hat:'hat_29_1', head:'head_8_0', eyebrows:'eyebrows_0', eyes:'eyes_4_0', back:'back_none', body:'body_29_1', hands:'hands_none', legs:'legs_25_1', shoes:'shoes_20_1' } },
    queen: { tier:'legendary', cosmetics:{ skin:'skin_0_5', hat:'hat_30_1', head:'head_21_0', eyebrows:'eyebrows_3_0', eyes:'eyes_0_3', back:'back_none', body:'body_30_1', hands:'hands_none', legs:'legs_26_1', shoes:'shoes_0_0' } },
    bear: { tier:'epic', cosmetics:{ skin:'skin_0_6', hat:'hat_31', head:'head_0', eyebrows:'eyebrows_0', eyes:'eyes_0_4', back:'back_5', body:'body_31', hands:'hands_none', legs:'legs_27', shoes:'shoes_none' } },
    kitsune: { tier:'legendary', cosmetics:{ skin:'skin_0_10', hat:'hat_32', head:'head_8_3', eyebrows:'eyebrows_0', eyes:'eyes_0_4', back:'back_7', body:'body_32', hands:'hands_none', legs:'legs_28', shoes:'shoes_none' } },
    shark: { tier:'legendary', cosmetics:{ skin:'skin_0_14', hat:'hat_33', head:'head_0', eyebrows:'eyebrows_0', eyes:'eyes_0_4', back:'back_8', body:'body_33', hands:'hands_none', legs:'legs_29', shoes:'shoes_none' } },
    wolfKnight: { tier:'legendary', cosmetics:{ skin:'skin_0_6', hat:'hat_34', head:'head_6_0', eyebrows:'eyebrows_0', eyes:'eyes_0_4', back:'back_9', body:'body_34', hands:'hands_none', legs:'legs_30', shoes:'shoes_none' } },
    elf: { tier:'epic', cosmetics:{ skin:'skin_0_12', hat:'hat_36', head:'head_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_12', body:'body_45', hands:'hands_none', legs:'legs_31', shoes:'shoes_23' } },
    jolly: { tier:'uncommon', cosmetics:{ skin:'skin_0_12', hat:'hat_none', head:'head_23', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_47', hands:'hands_none', legs:'legs_33', shoes:'shoes_25' } },
    snowman: { tier:'epic', cosmetics:{ skin:'skin_7', hat:'hat_37', head:'head_22', eyebrows:'eyebrows_0', eyes:'eyes_11', back:'back_none', body:'body_48', hands:'hands_0', legs:'legs_32', shoes:'shoes_24' } },
    nutcracker: { tier:'legendary', cosmetics:{ skin:'skin_8', hat:'hat_38', head:'head_24', eyebrows:'eyebrows_4', eyes:'eyes_12', back:'back_14', body:'body_50', hands:'hands_none', legs:'legs_34', shoes:'shoes_26' } },
    giftBot: { tier:'mythic', cosmetics:{ skin:'skin_11', hat:'hat_42', head:'head_0', eyebrows:'eyebrows_0', eyes:'eyes_15', back:'back_none', body:'body_63', hands:'hands_none', legs:'legs_47', shoes:'shoes_39' }, walk:'walk_gift_bot' },
    infernal: { tier:'mythic', cosmetics:{ skin:'skin_12', hat:'hat_39', head:'head_0', eyebrows:'eyebrows_0', eyes:'eyes_13', back:'back_15', body:'body_51', hands:'hands_none', legs:'legs_35', shoes:'shoes_27' }, aura:'aura_rising_embers' },
    cherry: { tier:'mythic', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_25', eyebrows:'eyebrows_5', eyes:'eyes_0_0', back:'back_none', body:'body_52', hands:'hands_none', legs:'legs_36', shoes:'shoes_28' } },
    rin: { tier:'mythic', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_26', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_53', hands:'hands_none', legs:'legs_37', shoes:'shoes_29' } },
    edgar: { tier:'uncommon', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_27', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_54', hands:'hands_none', legs:'legs_38', shoes:'shoes_30' } },
    sable: { tier:'uncommon', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_28', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_55', hands:'hands_none', legs:'legs_39', shoes:'shoes_31' } },
    camilla: { tier:'uncommon', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_29', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_56', hands:'hands_none', legs:'legs_40', shoes:'shoes_32' } },
    ron: { tier:'uncommon', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_30', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_57', hands:'hands_none', legs:'legs_41', shoes:'shoes_33' } },
    robin: { tier:'uncommon', cosmetics:{ skin:'skin_0_4', hat:'hat_none', head:'head_31', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_58', hands:'hands_none', legs:'legs_42', shoes:'shoes_34' } },
    wrongBob: { tier:'rare', cosmetics:{ skin:'skin_10', hat:'hat_none', head:'head_32', eyebrows:'eyebrows_2_0', eyes:'eyes_14', back:'back_none', body:'body_59', hands:'hands_none', legs:'legs_43', shoes:'shoes_35' } },
    yeti: { tier:'rare', cosmetics:{ skin:'skin_9', hat:'hat_none', head:'head_33', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_60', hands:'hands_none', legs:'legs_44', shoes:'shoes_36' } },
    snorkleson: { tier:'rare', cosmetics:{ skin:'skin_0_4', hat:'hat_40', head:'head_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_none', body:'body_61', hands:'hands_none', legs:'legs_45', shoes:'shoes_37' } },
    bubbles: { tier:'legendary', cosmetics:{ skin:'skin_0_4', hat:'hat_41', head:'head_0', eyebrows:'eyebrows_2_0', eyes:'eyes_0_0', back:'back_16', body:'body_62', hands:'hands_none', legs:'legs_46', shoes:'shoes_38' } }
  };
  const CHAR_SET_ORDER = Object.keys(CHAR_SETS);
  function charSetMatches(id) {
    const s = CHAR_SETS[id]; if (!s) return false;
    return Object.keys(s.cosmetics).every(k => state.skin[k] === s.cosmetics[k]);
  }
  function applyCharSet(id) {
    const s = CHAR_SETS[id]; if (!s) return;
    Object.assign(state.skin, s.cosmetics);
    if (s.aura) state.skin.aura = s.aura;   // セット専属オーラ (Infernal = rising embers)
    if (s.walk) state.skin.walk = s.walk;   // セット専属の歩き方 (Gift Bot = walk_gift_bot)
  }

  function cosmeticItems(cat) {
    if (cat === 'pet') {
      const pets = Object.keys(PET_DEFS || {});
      return [{ name: 'pet_none', def: { previewTex: petPreviewTex('pet_none') } }]
        .concat(pets.map(p => ({ name: p, def: { previewTex: petPreviewTex(p), clientIdx: 1 } })));
    }
    if (cat === 'aura') {
      // オーラ: previewTex の有無に関わらず全項目 (rising_embers は後から追加されたので
      // カタログに previewTex が無い → ファイル名規則へフォールバック)
      const m = COSMETICS.aura || {};
      return Object.keys(m).map(name => ({
        name,
        def: { previewTex: m[name].previewTex || (name + '_preview'), clientIdx: m[name].clientIdx }
      })).sort((a, b) => (a.def.clientIdx || 0) - (b.def.clientIdx || 0));
    }
    const m = COSMETICS[cat] || {};
    return Object.keys(m).map(name => ({ name, def: m[name] }))
      .filter(x => x.def.previewTex || x.name === cat + '_none')
      .sort((a, b) => {
        const an = a.name === cat + '_none' ? -1 : (a.def.clientIdx || 0);
        const bn = b.name === cat + '_none' ? -1 : (b.def.clientIdx || 0);
        return an - bn;
      });
  }

  function petPreviewTex(name) {
    if (name === 'pet_none') return '';
    if (COSMETICS.pet && COSMETICS.pet[name] && COSMETICS.pet[name].previewTex) return COSMETICS.pet[name].previewTex;
    // pet_defs → pet_x_preview (無い場合は同一モデルのプレビューへフォールバック)
    const direct = name + '_preview';
    return direct;
  }

  function buildSkinPicker() {
    const tabs = $('#rgSkinTabs');
    if (!tabs) return;
    tabs.innerHTML = SKIN_CATS.map(([id, label]) =>
      `<button class="rgSkinTab${id === curSkinCat ? ' on' : ''}" data-cat="${id}">${t(label)}</button>`).join('');
    $$('.rgSkinTab', tabs).forEach(b => b.addEventListener('click', () => {
      curSkinCat = b.dataset.cat;
      $$('.rgSkinTab', tabs).forEach(x => x.classList.toggle('on', x === b));
      renderSkinGrid();
    }));
    renderSkinGrid();
  }

  function renderSkinGrid() {
    const grid = $('#rgSkinGrid');
    if (!grid) return;
    // キャラタブ: セット単位で全身着替え (本家ストアの Characters と同じ一覧)
    if (curSkinCat === 'char') {
      let html = '';
      for (const id of CHAR_SET_ORDER) {
        const isSel = charSetMatches(id);
        html += `<button class="rgSkinCell rgSkinCellChar${isSel ? ' on' : ''}" data-set="${esc(id)}" title="${esc(id)}">` +
          `<img loading="lazy" src="textures/charSkins/previews/character_${esc(id)}_preview.png" alt="">` +
          `<span class="rgSkinCellCharName">${esc(id)}</span></button>`;
      }
      grid.innerHTML = html;
      $$('.rgSkinCell', grid).forEach(b => b.addEventListener('click', () => {
        applyCharSet(b.dataset.set);
        $$('.rgSkinCell', grid).forEach(x => x.classList.toggle('on', x === b));
        applySkin();
      }));
      return;
    }
    const items = cosmeticItems(curSkinCat);
    const sel = curSkinCat === 'pet' ? state.skin.pet : state.skin[curSkinCat];
    let html = '';
    for (const it of items) {
      const isSel = it.name === sel;
      const tex = curSkinCat === 'pet' ? petPreviewTex(it.name) : it.def.previewTex;
      const isNone = it.name === curSkinCat + '_none';
      const img = (!isNone && tex) ? `<img loading="lazy" src="textures/charSkins/previews/${tex}.png" alt="">` : '';
      html += `<button class="rgSkinCell${isSel ? ' on' : ''}${isNone ? ' none' : ''}" data-name="${esc(it.name)}" title="${esc(it.name)}">${img || `<span>${t('なし')}</span>`}</button>`;
    }
    grid.innerHTML = html;
    // 小さい画像 (ドット絵) はセルいっぱいに拡大表示 (本家コスメショップと同様)
    const markPx = (el) => {
      if (!el || el.tagName !== 'IMG') return;
      const apply = () => { if (el.naturalWidth > 0 && el.naturalWidth <= 64) el.classList.add('px'); };
      if (el.complete) apply(); else el.addEventListener('load', apply, { once: true });
    };
    $$('img', grid).forEach(markPx);
    $$('.rgSkinCell', grid).forEach(b => b.addEventListener('click', () => {
      if (curSkinCat === 'pet') state.skin.pet = b.dataset.name;
      else state.skin[curSkinCat] = b.dataset.name;
      $$('.rgSkinCell', grid).forEach(x => x.classList.toggle('on', x === b));
      applySkin();
    }));
  }

  // ---------------- パネル: ランク一覧 ----------------
  function renderRanksEdit() {
    const host = $('#rgRankList');
    if (!host) return;
    host.innerHTML = state.ranks.map((r, i) =>
      `<div class="rgRankRow${i === state.activeRank ? ' on' : ''}" data-i="${i}" data-rsdup="rank:${i}">` +
      dragHandle() +
      `<span class="rgRankNo">${i + 1}</span>` +
      `<input type="text" class="rgRankName" data-i="${i}" value="${esc(r.title)}" placeholder="${t('ランク名')}">` +
      `<select class="rgRankKind" data-k="${i}" title="${t('スタイル')}">` +
      `<option value="hyper"${r.kind !== 'super' ? ' selected' : ''}>${t('青 (Hyper)')}</option>` +
      `<option value="super"${r.kind === 'super' ? ' selected' : ''}>${t('金 (Super)')}</option></select>` +
      `<button class="rgMiniBtn" data-dup="${i}" title="${t('複製')}">${svgIcon('copy')}</button>` +
      `<button class="rgDel" data-rdel="${i}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`
    ).join('');
    $$('.rgRankRow', host).forEach(row => row.addEventListener('click', e => {
      if (e.target.closest('input,button,select,.rgRSFace,.rgDrag')) return;
      state.activeRank = +row.dataset.i;
      renderRanksEdit();
      applyAll();
      updatePanelInputs();   // 色コントロール等を新しいランクの値に追従させる
    }));
    $$('.rgRankName', host).forEach(el => el.addEventListener('input', () => {
      state.ranks[+el.dataset.i].title = el.value;
      if (+el.dataset.i === state.activeRank) { applyText(); renderRankTiles(); }
      else renderRankTiles();
    }));
    $$('.rgRankKind', host).forEach(el => el.addEventListener('change', () => {
      state.ranks[+el.dataset.k].kind = el.value;
      applyColors(); renderRankTiles();
    }));
    $$('[data-dup]', host).forEach(el => el.addEventListener('click', () => dupPanelRow('rank:' + el.dataset.dup)));
    $$('[data-rdel]', host).forEach(el => el.addEventListener('click', () => {
      if (state.ranks.length <= 1) { showToast(t('最後のランクは削除できません'), false); return; }
      const i = +el.dataset.rdel;
      state.ranks.splice(i, 1);
      if (state.activeRank >= state.ranks.length) state.activeRank = state.ranks.length - 1;
      renderRanksEdit(); applyAll();
    }));
    enableRowDrag(host, '.rgRankRow', (from, to) => {
      arrMove(state.ranks, from, to);
      if (state.activeRank === from) state.activeRank = to;
      else if (from < state.activeRank && to >= state.activeRank) state.activeRank--;
      else if (from > state.activeRank && to <= state.activeRank) state.activeRank++;
      renderRanksEdit(); applyAll();
    });
    refreshPanelSelects();
  }

  function uniqueRankTitle(base) {
    let t = base, n = 2;
    while (state.ranks.some(r => r.title === t)) { t = base + ' ' + n; n++; }
    return t;
  }

  // ---------------- パネル: 特典 ----------------
  function iconOptions(selected) {
    return Object.keys(ICONS).sort().map(n => `<option value="${n}"${n === selected ? ' selected' : ''}>${n}</option>`).join('');
  }

  function renderGroupsEdit() {
    const host = $('#rgGroups');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.groups.forEach((g, gi) => {
      html += `<div class="rgGroup" data-rsdup="group:${gi}">`;
      html += `<div class="rgGroupHead">${dragHandle()}` +
        `<input type="text" class="rgGTitle" data-gi="${gi}" value="${esc(g.title)}" placeholder="${t('グループ名')}">` +
        `<input type="text" class="rgGSub" data-gi="${gi}" value="${esc(g.sub)}" placeholder="${t('補足')}">` +
        `<label class="rgCheck rgWide"><input type="checkbox" data-gwide="${gi}"${g.wide ? ' checked' : ''}>${t('横幅')}</label>` +
        `<button class="rgDel" data-gdel="${gi}" title="${t('グループを削除')}">${svgIcon('xmark')}</button></div>`;
      g.items.forEach((it, ii) => {
        html += `<div class="rgItem" data-rsdup="groupItem:${gi}:${ii}">` +
          `<div class="rgIconWrap cIcon">${svgIcon(it.icon)}<select class="rgIIcon" data-gi="${gi}" data-ii="${ii}" title="${esc(it.icon)}">${iconOptions(it.icon)}</select></div>` +
          `<input type="text" class="rgILabel cLabel" data-gi="${gi}" data-ii="${ii}" value="${esc(it.label)}" placeholder="${t('項目名')}">` +
          `<input type="text" class="rgISub cSub" data-gi="${gi}" data-ii="${ii}" value="${esc(it.sub)}" placeholder="${t('補足 (空欄可)')}">` +
          `<input type="text" class="rgIFree rgNum cFree" data-gi="${gi}" data-ii="${ii}" value="${esc(it.free)}" placeholder="${t('Free')}" title="${t('Free')}">` +
          `<input type="text" class="rgIHyper rgNum cHyper" data-gi="${gi}" data-ii="${ii}" value="${esc(it.hyper)}" placeholder="Hyper" title="${t('ランク値')}">` +
          `<button class="rgDel cDel" data-idel="${gi}:${ii}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`;
      });
      html += `<button class="rgAdd rgAddItem" data-gadd="${gi}">${t('+ 項目')}</button></div>`;
    });
    host.innerHTML = html;

    $$('.rgGTitle', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].title = el.value; applyBenefits(); }));
    $$('.rgGSub', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].sub = el.value; applyBenefits(); }));
    $$('[data-gwide]', host).forEach(el => el.addEventListener('change', () => { rank.groups[+el.dataset.gwide].wide = el.checked; applyBenefits(); }));
    $$('[data-gdel]', host).forEach(el => el.addEventListener('click', () => { rank.groups.splice(+el.dataset.gdel, 1); renderGroupsEdit(); applyBenefits(); }));
    $$('.rgIIcon', host).forEach(el => el.addEventListener('change', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].icon = el.value; applyBenefits(); renderGroupsEdit(); }));
    $$('.rgILabel', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].label = el.value; applyBenefits(); }));
    $$('.rgISub', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].sub = el.value; applyBenefits(); }));
    $$('.rgIFree', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].free = el.value; applyBenefits(); }));
    $$('.rgIHyper', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].hyper = el.value; applyBenefits(); }));
    $$('[data-idel]', host).forEach(el => el.addEventListener('click', () => {
      const [gi, ii] = el.dataset.idel.split(':').map(Number);
      rank.groups[gi].items.splice(ii, 1); renderGroupsEdit(); applyBenefits();
    }));
    $$('[data-gadd]', host).forEach(el => el.addEventListener('click', () => {
      rank.groups[+el.dataset.gadd].items.push({ icon: 'star', label: 'New perk', sub: '', free: '0', hyper: '0' });
      renderGroupsEdit(); applyBenefits();
    }));
    // グループ行 / 項目行のドラッグ並べ替え
    enableRowDrag(host, '.rgGroup', (from, to) => {
      arrMove(rank.groups, from, to);
      renderGroupsEdit(); applyBenefits();
    });
    $$('.rgGroup', host).forEach((gEl, gi) => {
      enableRowDrag(gEl, '.rgItem', (from, to) => {
        arrMove(rank.groups[gi].items, from, to);
        renderGroupsEdit(); applyBenefits();
      });
    });
    refreshPanelSelects();
  }

  function renderTilesEdit() {
    const host = $('#rgTilesEdit');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.tiles.forEach((tl, i) => {
      html += `<div class="rgItem" data-rsdup="tile:${i}">` +
        dragHandle() +
        `<div class="rgIconWrap cIcon">${svgIcon(tl.icon)}<select class="rgTIcon" data-ti="${i}" title="${esc(tl.icon)}">${iconOptions(tl.icon)}</select></div>` +
        `<input type="text" class="rgTTitle cTitle" data-ti="${i}" value="${esc(tl.title)}" placeholder="${t('タイトル')}">` +
        `<input type="text" class="rgTSub cSub" data-ti="${i}" value="${esc(tl.sub)}" placeholder="${t('補足 (空欄可)')}">` +
        `<label class="rgCheck cRain"><input type="checkbox" data-train="${i}"${tl.rainbow ? ' checked' : ''}>${t('虹色')}</label>` +
        `<button class="rgDel cDel" data-tdel="${i}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgTIcon', host).forEach(el => el.addEventListener('change', () => { rank.tiles[+el.dataset.ti].icon = el.value; applyTiles(); renderTilesEdit(); }));
    $$('.rgTTitle', host).forEach(el => el.addEventListener('input', () => { rank.tiles[+el.dataset.ti].title = el.value; applyTiles(); }));
    $$('.rgTSub', host).forEach(el => el.addEventListener('input', () => { rank.tiles[+el.dataset.ti].sub = el.value; applyTiles(); }));
    $$('[data-train]', host).forEach(el => el.addEventListener('change', () => { rank.tiles[+el.dataset.train].rainbow = el.checked; applyTiles(); }));
    $$('[data-tdel]', host).forEach(el => el.addEventListener('click', () => { rank.tiles.splice(+el.dataset.tdel, 1); renderTilesEdit(); applyTiles(); }));
    enableRowDrag(host, '.rgItem', (from, to) => { arrMove(rank.tiles, from, to); renderTilesEdit(); applyTiles(); });
    refreshPanelSelects();
  }

  function renderTilePerksEdit() {
    const host = $('#rgTilePerks');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.tilePerks.forEach((p, i) => {
      html += `<div class="rgItem" data-rsdup="tilePerk:${i}">` +
        dragHandle() +
        `<div class="rgIconWrap cIcon">${svgIcon(p.icon)}<select class="rgPIcon" data-pi="${i}" title="${esc(p.icon)}">${iconOptions(p.icon)}</select></div>` +
        `<input type="text" class="rgPLabel cLabel" data-pi="${i}" value="${esc(p.label)}" placeholder="${t('項目名')}">` +
        `<label class="rgCheck cRain"><input type="checkbox" data-prain="${i}"${p.rainbow ? ' checked' : ''}>${t('虹色')}</label>` +
        `<button class="rgDel cDel" data-pdel="${i}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgPIcon', host).forEach(el => el.addEventListener('change', () => { rank.tilePerks[+el.dataset.pi].icon = el.value; renderRankTiles(); renderTilePerksEdit(); }));
    $$('.rgPLabel', host).forEach(el => el.addEventListener('input', () => { rank.tilePerks[+el.dataset.pi].label = el.value; renderRankTiles(); }));
    $$('[data-prain]', host).forEach(el => el.addEventListener('change', () => { rank.tilePerks[+el.dataset.prain].rainbow = el.checked; renderRankTiles(); }));
    $$('[data-pdel]', host).forEach(el => el.addEventListener('click', () => { rank.tilePerks.splice(+el.dataset.pdel, 1); renderTilePerksEdit(); renderRankTiles(); }));
    enableRowDrag(host, '.rgItem', (from, to) => { arrMove(rank.tilePerks, from, to); renderTilePerksEdit(); renderRankTiles(); });
    refreshPanelSelects();
  }

  // SuperRank広告テーブルの特典行エディタ (Colourful Names / Unlock Capes 等)
  function renderSrPerksEdit() {
    const host = $('#rgBpPromoSrPerks');
    if (!host) return;
    const p = (state.bp && state.bp.promo) || {};
    if (!Array.isArray(p.srPerks) || !p.srPerks.length) p.srPerks = defaultSrPerks();
    host.innerHTML = p.srPerks.map((row, i) =>
      `<div class="rgItem" data-rsdup="srPerk:${i}">` +
      dragHandle() +
      `<input type="text" class="rgSrPerk cLabel" data-spi="${i}" value="${esc(row.text || '')}" placeholder="${t('特典の文言')}">` +
      `<label class="rgCheck cRain"><input type="checkbox" data-srain="${i}"${row.rainbow ? ' checked' : ''}>${t('虹色')}</label>` +
      `</div>`).join('');
    $$('.rgSrPerk', host).forEach(el => el.addEventListener('input', () => {
      p.srPerks[+el.dataset.spi].text = el.value;
      setBanner(state.screen !== 'store' || state.storeView === 'home');
      persistState();
    }));
    $$('[data-srain]', host).forEach(el => el.addEventListener('change', () => {
      p.srPerks[+el.dataset.srain].rainbow = el.checked;
      setBanner(state.screen !== 'store' || state.storeView === 'home');
      persistState();
    }));
    enableRowDrag(host, '.rgItem', (from, to) => {
      arrMove(p.srPerks, from, to);
      renderSrPerksEdit(); setBanner(state.screen !== 'store' || state.storeView === 'home'); persistState();
    });
  }

  function renderBpFeaturedEdit() {
    const host = $('#rgBpEdit');
    if (!host) return;
    const rank = activeRank();
    const previewImgs = collectPreviewImages();
    let html = '';
    rank.bp.rewards.forEach((r, i) => {
      html += `<div class="rgItem" data-rsdup="bpReward:${i}">` +
        dragHandle() +
        `<input type="text" class="rgBName cName" data-bi="${i}" value="${esc(r.name)}" placeholder="${t('報酬名')}">` +
        `<select class="rgBImg cImg" data-bi="${i}" title="${t('画像')}"><option value="">${t('(画像なし)')}</option>${previewImgs.map(p => `<option value="${p}"${p === r.img ? ' selected' : ''}>${p.replace('_preview', '')}</option>`).join('')}</select>` +
        `<span class="rgMiniChecks cChecks"><label class="rgCheck"><input type="checkbox" data-baur="${i}"${r.aurora ? ' checked' : ''}>${t('オーロラ')}</label>` +
        `<label class="rgCheck"><input type="checkbox" data-bhyp="${i}"${r.hyper ? ' checked' : ''}>${t('Hyper枠')}</label></span>` +
        `<button class="rgDel cDel" data-bdel="${i}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgBName', host).forEach(el => el.addEventListener('input', () => { rank.bp.rewards[+el.dataset.bi].name = el.value; applyBpFeatured(); }));
    $$('.rgBImg', host).forEach(el => el.addEventListener('change', () => { rank.bp.rewards[+el.dataset.bi].img = el.value; applyBpFeatured(); }));
    $$('[data-baur]', host).forEach(el => el.addEventListener('change', () => { rank.bp.rewards[+el.dataset.baur].aurora = el.checked; applyBpFeatured(); }));
    $$('[data-bhyp]', host).forEach(el => el.addEventListener('change', () => { rank.bp.rewards[+el.dataset.bhyp].hyper = el.checked; applyBpFeatured(); }));
    $$('[data-bdel]', host).forEach(el => el.addEventListener('click', () => { rank.bp.rewards.splice(+el.dataset.bdel, 1); renderBpFeaturedEdit(); applyBpFeatured(); }));
    enableRowDrag(host, '.rgItem', (from, to) => { arrMove(rank.bp.rewards, from, to); renderBpFeaturedEdit(); applyBpFeatured(); });
    refreshPanelSelects();
  }

  function renderFactsEdit() {
    const host = $('#rgFactsEdit');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.bp.facts.forEach((f, i) => {
      html += `<div class="rgItem" data-rsdup="fact:${i}">` +
        dragHandle() +
        `<div class="rgIconWrap cIcon">${svgIcon(f.icon)}<select class="rgFactIcon" data-fi="${i}" title="${esc(f.icon)}">${iconOptions(f.icon)}</select></div>` +
        `<input type="text" class="rgFactText cLabel" data-fi="${i}" value="${esc(f.text)}" placeholder="${t('注記テキスト')}">` +
        `<button class="rgDel cDel" data-fdel="${i}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgFactIcon', host).forEach(el => el.addEventListener('change', () => { rank.bp.facts[+el.dataset.fi].icon = el.value; applyBpFeatured(); renderFactsEdit(); }));
    $$('.rgFactText', host).forEach(el => el.addEventListener('input', () => { rank.bp.facts[+el.dataset.fi].text = el.value; applyBpFeatured(); }));
    $$('[data-fdel]', host).forEach(el => el.addEventListener('click', () => { rank.bp.facts.splice(+el.dataset.fdel, 1); renderFactsEdit(); applyBpFeatured(); }));
    enableRowDrag(host, '.rgItem', (from, to) => { arrMove(rank.bp.facts, from, to); renderFactsEdit(); applyBpFeatured(); });
    refreshPanelSelects();
  }

  let _previewImgCache = null;
  function collectPreviewImages() {
    if (_previewImgCache) return _previewImgCache;
    _previewImgCache = [];
    for (const cat of Object.keys(COSMETICS)) {
      for (const [name, def] of Object.entries(COSMETICS[cat])) {
        if (def.previewTex) _previewImgCache.push(def.previewTex);
      }
    }
    _previewImgCache.sort();
    return _previewImgCache;
  }

  // ---------------- パネル: Block Pass ----------------
  const BP_REWARD_TYPES = [
    ['cosmetic', 'コスメ画像'], ['char', 'キャラ重ね (セット+パーツ)'], ['effect', 'エフェクト背景'],
    ['xp', 'XPブースト'], ['gems', 'ゲーム通貨'], ['bonus', 'SuperGemsボーナス']
  ];
  const BP_EFFECTS = [['candyCane', 'Candy Cane'], ['snowflakes', 'Snowflakes'], ['jingleBells', 'Jingle Bells'], ['aurora', 'Aurora']];
  // キャラ重ね: セット毎にベース + パーツ (同一セット内のみ組み合わせ可能)
  const PIECE_SETS = {
    snowman: {
      label: 'Chill Bill (スノーマン)',
      base: 'character_snowman_piece_base',
      parts: [
        ['seasonPass1SnowmanFace', '顔'],
        ['seasonPass1SnowmanBody', '体'],
        ['seasonPass1SnowmanHat', '帽子']
      ]
    },
    jolly: {
      label: 'Jolly (ジョリー)',
      base: 'character_jolly_piece_base',
      parts: [
        ['seasonPass1JollyTrousers', 'ズボン'],
        ['seasonPass1JollyShoes', '靴'],
        ['seasonPass1JollyHat', '帽子']
      ]
    }
  };
  function bpCharSetName(img) {
    const m = /^character_(snowman|jolly)_piece_/.exec(String(img || ''));
    return m ? m[1] : null;
  }
  // char報酬の正規化: r.set / r.pieces から imgs (ベース→パーツ順) を生成
  function bpNormalizeCharReward(r) {
    if (!r) return;
    if (!r.set && (r.imgs && r.imgs.length)) r.set = bpCharSetName(r.imgs[0]) || 'snowman';
    if (!r.set && r.img) r.set = bpCharSetName(r.img) || 'snowman';
    if (!PIECE_SETS[r.set]) r.set = 'snowman';
    const set = PIECE_SETS[r.set];
    let pieces = Array.isArray(r.pieces) ? r.pieces.slice() : null;
    if (!pieces) {
      // 旧データ (img2/img3 / imgs 配列) からの移行
      const old = (r.imgs && r.imgs.length ? r.imgs : [r.img, r.img2, r.img3]).filter(Boolean);
      pieces = old.slice(1).map(n => { const m = /^character_\w+_piece_(\w+)$/.exec(n); return m ? m[1] : null; }).filter(Boolean)
        .filter(p => set.parts.some(pp => pp[0] === p));
    }
    pieces = pieces.filter(p => set.parts.some(pp => pp[0] === p));
    r.pieces = pieces;
    r.imgs = [set.base, ...pieces.map(p => 'character_' + r.set + '_piece_' + p)];
    delete r.img; delete r.img2; delete r.img3;
  }

  function bpImgOptions(selected, withEmpty) {
    const imgs = collectPreviewImages();
    return (withEmpty ? `<option value="">${t('(なし)')}</option>` : '') + imgs.map(p => `<option value="${p}"${p === selected ? ' selected' : ''}>${p.replace('_preview', '')}</option>`).join('');
  }

  function bpRewardFields(r, rail) {
    let html = '';
    if (!r) return '';
    if (r.type === 'char') {
      bpNormalizeCharReward(r);
      const set = PIECE_SETS[r.set];
      html += `<label>${t('キャラセット (パーツは同じセット内だけ選べます)')}</label>` +
        `<select class="rgBpRSet" data-rail="${rail}">${Object.keys(PIECE_SETS).map(k => `<option value="${k}"${k === r.set ? ' selected' : ''}>${PIECE_SETS[k].label}</option>`).join('')}</select>`;
      html += `<div class="rgPieceChecks">` + set.parts.map(([id, lbl]) =>
        `<label class="rgCheck"><input type="checkbox" class="rgBpRPiece" data-rail="${rail}" data-piece="${id}"${(r.pieces || []).includes(id) ? ' checked' : ''}>${t(lbl)}</label>`).join('') + `</div>`;
    } else if (r.type === 'cosmetic' || r.type === 'bonus') {
      html += `<label>${t('画像')}</label><select class="rgBpRImg" data-rail="${rail}">${bpImgOptions(r.img || (r.type === 'bonus' ? 'tier2' : ''), true)}</select>`;
    }
    if (r.type === 'effect') {
      html += `<label>${t('エフェクト')}</label><select class="rgBpREff" data-rail="${rail}">${BP_EFFECTS.map(([v, l]) => `<option value="${v}"${v === r.effect ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    }
    if (r.type === 'xp') {
      html += `<label>${t('倍率')}</label><select class="rgBpRMult" data-rail="${rail}">${['2×', '3×', '4×', '5×', '10×'].map(v => `<option${v === r.mult ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
    }
    return html;
  }

  function renderBpEdit() {
    if (!state.bp) return;
    // BPエディタはパネル内の入力欄に書き込む — 撮影用ショット (?rgShot) では
    // パネルを作らないため、入力欄が無ければ何もしない (bootInner が落ちるのを防ぐ)
    if (!$('#rgBpHTitle')) return;
    const bp = state.bp;
    const h = bp.header;
    const N = Math.max(1, bp.columns.length);
    // ヘッダー入力 (XP連動)
    $('#rgBpHTitle').value = h.title;
    $('#rgBpHTier').value = h.tier;
    $('#rgBpXpText').value = h.xpText;
    $('#rgBpHTime').value = h.timeLeft;
    $('#rgBpHHint').value = h.hint || '';
    $('#rgBpHGuest').value = h.guest || '';
    const tierRange = $('#rgBpHTierRange');
    tierRange.max = String(N);
    tierRange.value = String(Math.min(h.tier, N));
    $('#rgBpTierLbl').textContent = h.tier;
    const xpRange = $('#rgBpXpRange');
    xpRange.max = String(h.xpPerTier);
    xpRange.value = String(h.xp);
    $('#rgBpXpLbl').textContent = h.xp.toLocaleString('en-US');
    $('#rgBpXpMaxLbl').textContent = h.xpPerTier.toLocaleString('en-US');
    $('#rgBpXpNum').value = h.xp;
    $('#rgBpXpPer').value = h.xpPerTier;
    $('#rgBpHTotal').value = h.tier * h.xpPerTier + h.xp;
    $('#rgBpTkHyper').value = h.ticketHyper;
    $('#rgBpTkFree').value = h.ticketFree;
    $('#rgBpOwned').checked = !!bp.hyperOwned;
    const clRange = $('#rgBpClaimedRange');
    clRange.max = String(N);
    clRange.value = String(Math.min(bp.claimedUpTo || 0, N));
    $('#rgBpClLbl').textContent = String(bp.claimedUpTo || 0);
    $('#rgBpClaimed').value = bp.claimedUpTo || 0;
    $('#rgBpUnlock').value = h.unlockPrice;
    $('#rgBpUnlockShow').checked = bp.unlockAll !== false;
    $('#rgBpUpsell').checked = bp.upsell !== false;
    // プロモ
    const p = bp.promo || (bp.promo = fallbackBp().promo);
    if (!p.chars || p.chars.length < 4) p.chars = ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'];
    if (!p.srTitle) p.srTitle = 'HyperRank';
    if (!p.srSubTitle) p.srSubTitle = 'Get perks and help support the development of Bloxd!';
    if (!p.cta) p.cta = p.type === 'superrank' ? 'Get It Now!' : 'View in Store';
    if (!Array.isArray(p.srPerks) || !p.srPerks.length) p.srPerks = defaultSrPerks();
    renderSrPerksEdit();
    $('#rgBpPromoShow').checked = p.show !== false;
    $('#rgBpPromoType').value = p.type === 'superrank' ? 'superrank' : 'pack';
    $('#rgBpPromoPackBox').style.display = p.type === 'superrank' ? 'none' : '';
    $('#rgBpPromoSrBox').style.display = p.type === 'superrank' ? '' : 'none';
    $('#rgBpPromoName').value = p.name;
    $('#rgBpPromoCount').value = p.count;
    $('#rgBpPromoCta').value = p.cta;
    $('#rgBpPromoSrTitle').value = p.srTitle;
    $('#rgBpPromoSrSub').value = p.srSubTitle;
    const srCtaEl = $('#rgBpPromoSrCta');
    if (srCtaEl) srCtaEl.value = p.cta;
    $('#rgBpPromoChars').innerHTML = [0, 1, 2, 3].map(i =>
      `<div><label>${t('キャラ')}${i + 1}</label><select class="rgBpPromoChar" data-pi="${i}">${bpImgOptions(p.chars[i], false)}</select></div>`).join('');
    $$('.rgBpPromoChar').forEach(el => el.addEventListener('change', () => {
      p.chars[+el.dataset.pi] = el.value; setBanner(state.screen !== 'store' || state.storeView === 'home'); persistState();
    }));
    // ティア
    if (bpEditTier >= bp.columns.length) bpEditTier = Math.max(0, bp.columns.length - 1);
    const sel = $('#rgBpTierSel');
    sel.innerHTML = bp.columns.map((c, i) => `<option value="${i}"${i === bpEditTier ? ' selected' : ''}>${t('ティア')} ${i + 1}${c.hyper ? ' · ' + c.hyper.name : ''}</option>`).join('');
    renderBpRewardEditor();
    syncAllRangeFills();
    refreshPanelSelects();
  }

  function renderBpRewardEditor() {
    const bp = state.bp;
    const col = bp.columns[bpEditTier];
    if (!col) return;
    [['h', 'hyper'], ['f', 'free']].forEach(([sfx, rail]) => {
      const r = col[rail] || (col[rail] = { type: 'xp', name: 'New reward', mult: '2×' });
      if (r.type === 'char') bpNormalizeCharReward(r);
      $('#rgBpRType-' + sfx).innerHTML = BP_REWARD_TYPES.map(([v, l]) => `<option value="${v}"${v === r.type ? ' selected' : ''}>${t(l)}</option>`).join('');
      $('#rgBpRName-' + sfx).value = r.name || '';
      $('#rgBpRFields-' + sfx).innerHTML = bpRewardFields(r, rail);
    });
    // fields listeners (rendered fresh each time)
    $$('.rgBpRImg,.rgBpREff,.rgBpRMult,.rgBpRSet,.rgBpRPiece').forEach(el => {
      const handler = () => {
        const r = state.bp.columns[bpEditTier][el.dataset.rail];
        if (el.classList.contains('rgBpRImg')) r.img = el.value;
        if (el.classList.contains('rgBpREff')) r.effect = el.value;
        if (el.classList.contains('rgBpRMult')) r.mult = el.value;
        if (el.classList.contains('rgBpRSet')) {
          r.set = el.value;
          r.pieces = [];                       // セット変更時はパーツをリセット
          bpNormalizeCharReward(r);
        }
        if (el.classList.contains('rgBpRPiece')) {
          const piece = el.dataset.piece;
          const cur = new Set(r.pieces || []);
          if (el.checked) cur.add(piece); else cur.delete(piece);
          const set = PIECE_SETS[r.set || 'snowman'];
          r.pieces = set.parts.map(p => p[0]).filter(p => cur.has(p));   // 正規の順序に並べ替え
          bpNormalizeCharReward(r);
        }
        renderBpRewardEditor();
        renderBpScreen();
      };
      el.addEventListener('change', handler);
    });
  }

  // ---------------- パネル配線 ----------------
  function bindPanel() {
    // 全レンジスライダー: 操作中に塗りも追従
    const panelEl = $('#rankgenPanel');
    panelEl.addEventListener('input', (e) => {
      if (e.target && e.target.type === 'range') syncRangeFill(e.target);
    });

    // 最上位タブ (Store / BlockPass) — ゲーム画面も切り替わる
    $$('.rgTopTab').forEach(b => b.addEventListener('click', () => {
      syncPanelTop(b.dataset.top);
      if (b.dataset.top === 'blockpass') { if (state.screen !== 'blockpass') setScreen('blockpass', { keepPanel: true }); }
      else { if (state.screen !== 'store') setScreen('store', { keepPanel: true }); }
    }));

    // サブタブ
    $$('.rgPages[data-top-page]').forEach(pages => {
      const tabs = $$('.rgTab', pages);
      tabs.forEach(b => b.addEventListener('click', () => {
        tabs.forEach(x => x.classList.toggle('on', x === b));
        $$('.rgPage', pages).forEach(p => p.style.display = p.dataset.page === b.dataset.tab ? '' : 'none');
        const panelEl = $('#rankgenPanel');
        if (panelEl) panelEl._curSub = b.dataset.tab;
        if (b.dataset.tab === 'nametag') { renderNtRanksEdit(); renderNamePalette(); }
        if (b.dataset.tab === 'ranks') renderRanksEdit();
        if (b.dataset.tab === 'tabTitles') renderEmojiRow();
        if (b.dataset.tab === 'skin') renderSkinGrid();
        if (b.dataset.tab === 'benefits') renderGroupsEdit();
        if (b.dataset.tab === 'tiles') renderTilesEdit();
        if (b.dataset.tab === 'tilePerks') renderTilePerksEdit();
        if (b.dataset.tab === 'bpTeaser') { renderBpFeaturedEdit(); renderFactsEdit(); }
        // 色コントロールを含むタブは開いたタイミングで表示を最新化 (配色タブ廃止で各タブに分散したため)
        const _pg = $$('.rgPage', pages).find(p => p.dataset.page === b.dataset.tab);
        if (_pg && $('.rgColorCtl', _pg)) refreshColorControls();
        refreshPanelSelects();
      }));
    });

    // 言語切替 (日本語 / English)
    $$('.rgLangBtn', panelEl).forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

    const bindTxt = (id, fn) => $(id).addEventListener('input', e => { fn(e.target.value); });
    bindTxt('#rgTitle', v => { activeRank().title = v; applyText(); renderRankTiles(); });
    $('#rgTitleIcon').addEventListener('change', e => {
      activeRank().titleIcon = e.target.value;
      applyTitleIcon(); renderRankTiles(); persistState();
    });
    $('#rgTitleIconColorReset').addEventListener('click', () => {
      activeRank().titleIconColor = '';
      applyTitleIcon(); applyTileTitleIcons(); refreshColorControls();
      refreshTitleIconColorUi(); persistState();
    });
    bindTxt('#rgSubscribe', v => { activeRank().subscribe = v; applyText(); renderRankTiles(); });
    bindTxt('#rgSave', v => { activeRank().saveBadge = v; applyText(); renderRankTiles(); });
    bindTxt('#rgBuyLabel', v => { activeRank().buyLabel = v; applyText(); renderRankTiles(); });
    bindTxt('#rgBuyPrice', v => { activeRank().buyPrice = v; applyText(); renderRankTiles(); });
    bindTxt('#rgWallet', v => { state.wallet = v; applyText(); });
    $('#rgPlus').addEventListener('change', e => { state.plus = e.target.checked; applyText(); });
    $('#rgStoreNew').addEventListener('change', e => { state.storeNew = e.target.checked; applyStoreNew(); persistState(); });

    // 上部メニュータブのタイトル (Settings / Player / Social / Block Pass / Achievements / Store)
    bindTxt('#rgTabSettings', v => { state.tabTitles.settings = v; applyTabTitles(); persistState(); });
    bindTxt('#rgTabPlayer', v => { state.tabTitles.player = v; applyTabTitles(); persistState(); });
    bindTxt('#rgTabSocial', v => { state.tabTitles.social = v; applyTabTitles(); persistState(); });
    bindTxt('#rgTabBlockpass', v => { state.tabTitles.blockpass = v; applyTabTitles(); persistState(); });
    bindTxt('#rgTabAchievements', v => { state.tabTitles.achievements = v; applyTabTitles(); persistState(); });
    bindTxt('#rgTabStore', v => { state.tabTitles.store = v; applyTabTitles(); persistState(); });
    bindTxt('#rgTabBpEmoji', v => { state.tabTitles.bpEmoji = v; applyTabTitles(); renderEmojiRow(); persistState(); });
    $('#rgTabTitlesReset').addEventListener('click', () => {
      state.tabTitles = { settings: '', player: '', social: '', blockpass: '', achievements: '', store: '', bpEmoji: '🎅' };
      applyTabTitles(); updatePanelInputs(); persistState();
      showToast(t('タブ名を初期値に戻しました'));
    });
    renderEmojiRow();

    // ネームタグ
    $('#rgNametag').addEventListener('input', e => { state.nametag = e.target.value; applySkin(); });
    buildColorControls();

    // 配色 (スライダーコンポーネント経由)
    $$('.rgPresets .rgMini').forEach(b => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      activeRank().colors = Object.assign({}, activeRank().colors, p);
      updatePanelInputs(); applyColors(); refreshColorControls();
    }));

    // 画面背景 / ストア装飾を初期値に戻す (BP テーマ色は Block Pass 側のリセット担当)
    $('#rgBgReset').addEventListener('click', () => {
      state.bg = { top: '#22283b', bottom: '#22283b' };
      state.storeColors = { accent: '', split: '', banner: '', close: '' };
      applyBgColors(); refreshColorControls();
      showToast(t('背景と装飾を初期値に戻しました'));
    });

    // Block Pass のテーマ色を初期値に戻す
    $('#rgBpThemeReset').addEventListener('click', () => {
      state.bpColors = { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e', header: '#303a59' };
      applyBgColors(); refreshColorControls();
      showToast(t('テーマ色を初期値に戻しました'));
    });

    // ランク
    $('#rgAddRank').addEventListener('click', () => {
      const r = defaultRank();
      r.title = uniqueRankTitle('NewRank');
      state.ranks.push(r);
      state.activeRank = state.ranks.length - 1;
      renderRanksEdit(); applyAll();
    });

    // 特典
    $('#rgAddGroup').addEventListener('click', () => {
      activeRank().groups.push({ title: 'New group', sub: '', wide: false, items: [{ icon: 'star', label: 'New perk', sub: '', free: '0', hyper: '0' }] });
      renderGroupsEdit(); applyBenefits();
    });
    $('#rgAddTile').addEventListener('click', () => {
      activeRank().tiles.push({ icon: 'star', title: 'New perk', sub: '' });
      renderTilesEdit(); applyTiles();
    });
    $('#rgAddTilePerk').addEventListener('click', () => {
      activeRank().tilePerks.push({ icon: 'star', label: 'New perk', rainbow: false });
      renderTilePerksEdit(); renderRankTiles();
    });
    $('#rgAddBp').addEventListener('click', () => {
      activeRank().bp.rewards.push({ name: 'New reward', img: collectPreviewImages()[0] || 'pet_brown_reindeer_preview', aurora: false, hyper: true });
      renderBpFeaturedEdit(); applyBpFeatured();
    });
    bindTxt('#rgBpTitle', v => { activeRank().bp.title = v; applyText(); });
    bindTxt('#rgBpSub', v => { activeRank().bp.sub = v; applyText(); });
    bindTxt('#rgBpMore', v => { activeRank().bp.more = v; applyBpFeatured(); });
    $('#rgAddFact').addEventListener('click', () => {
      activeRank().bp.facts.push({ icon: 'star', text: 'New note' });
      renderFactsEdit(); applyBpFeatured();
    });

    // Block Pass: XP 連動
    const bpBind = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, e => fn(e.target.value)); };
    bpBind('#rgBpHTitle', 'input', v => { state.bp.header.title = v; renderBpScreen(); });
    bpBind('#rgBpHTier', 'input', v => { bpXpSync('tier', v); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpHTierRange', 'input', v => { bpXpSync('tier', v); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpXpRange', 'input', v => { bpXpSync('xp', v); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpXpNum', 'input', v => { bpXpSync('xp', v); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpXpPer', 'input', v => { state.bp.header.xpPerTier = v; bpXpSync('per'); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpHTotal', 'input', v => { bpXpSync('total', v); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpXpText', 'input', v => { bpXpSync('xpText', v); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpHTime', 'input', v => { state.bp.header.timeLeft = v; renderBpScreen(); });
    bpBind('#rgBpHHint', 'input', v => { state.bp.header.hint = v; renderBpScreen(); });
    bpBind('#rgBpHGuest', 'input', v => { state.bp.header.guest = v; renderBpScreen(); });
    bpBind('#rgBpTkHyper', 'input', v => { state.bp.header.ticketHyper = v; renderBpScreen(); });
    bpBind('#rgBpTkFree', 'input', v => { state.bp.header.ticketFree = v; renderBpScreen(); });
    bpBind('#rgBpClaimed', 'input', v => { state.bp.claimedUpTo = Math.max(0, parseInt(v || '0', 10) || 0); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpClaimedRange', 'input', v => { state.bp.claimedUpTo = Math.max(0, parseInt(v || '0', 10) || 0); renderBpScreen(); renderBpEdit(); });
    bpBind('#rgBpUnlock', 'input', v => { state.bp.header.unlockPrice = v; renderBpScreen(); });
    bpBind('#rgBpPromoName', 'input', v => { state.bp.promo.name = v; setBanner(true); persistState(); });
    bpBind('#rgBpPromoCount', 'input', v => { state.bp.promo.count = v; setBanner(true); persistState(); });
    bpBind('#rgBpPromoCta', 'input', v => { state.bp.promo.cta = v; setBanner(true); persistState(); });
    bpBind('#rgBpPromoSrTitle', 'input', v => { state.bp.promo.srTitle = v; setBanner(true); persistState(); });
    bpBind('#rgBpPromoSrSub', 'input', v => { state.bp.promo.srSubTitle = v; setBanner(true); persistState(); });
    bpBind('#rgBpPromoSrCta', 'input', v => { state.bp.promo.cta = v; setBanner(true); persistState(); });
    $('#rgBpOwned').addEventListener('change', e => { state.bp.hyperOwned = e.target.checked; renderBpScreen(); });
    $('#rgBpUnlockShow').addEventListener('change', e => { state.bp.unlockAll = e.target.checked; renderBpScreen(); });
    $('#rgBpUpsell').addEventListener('change', e => { state.bp.upsell = e.target.checked; renderBpScreen(); });
    $('#rgBpPromoShow').addEventListener('change', e => { state.bp.promo.show = e.target.checked; setBanner(true); persistState(); });
    $('#rgBpPromoType').addEventListener('change', e => {
      state.bp.promo.type = e.target.value;
      if (e.target.value === 'superrank' && !/Get It Now/.test(state.bp.promo.cta || '')) state.bp.promo.cta = 'Get It Now!';
      if (e.target.value === 'pack' && /Get It Now/.test(state.bp.promo.cta || '')) state.bp.promo.cta = 'View in Store';
      renderBpEdit(); setBanner(true); persistState();
    });
    $('#rgBpTierSel').addEventListener('change', e => { bpEditTier = +e.target.value; renderBpRewardEditor(); });
    [['h', 'hyper'], ['f', 'free']].forEach(([sfx, rail]) => {
      $('#rgBpRType-' + sfx).addEventListener('change', e => {
        const r = state.bp.columns[bpEditTier][rail];
        r.type = e.target.value;
        if (r.type === 'bonus' && !r.img) r.img = 'tier2';
        if (r.type === 'effect' && !r.effect) r.effect = 'aurora';
        if (r.type === 'xp' && !r.mult) r.mult = '2×';
        renderBpRewardEditor(); renderBpScreen();
      });
      $('#rgBpRName-' + sfx).addEventListener('input', e => { state.bp.columns[bpEditTier][rail].name = e.target.value; renderBpScreen(); });
    });
    $('#rgAddBpTier').addEventListener('click', () => {
      state.bp.columns.push({
        hyper: { type: 'xp', name: '4× XP for 15 min', mult: '4×', hyper: true },
        free: { type: 'xp', name: '2× XP for 15 min', mult: '2×' }
      });
      renderBpEdit(); renderBpScreen();
    });
    $('#rgDelBpTier').addEventListener('click', () => {
      if (state.bp.columns.length <= 1) { showToast('最後のティアは削除できません', false); return; }
      state.bp.columns.pop();
      if (state.bp.header.tier >= state.bp.columns.length) state.bp.header.tier = state.bp.columns.length - 1;
      if (state.bp.claimedUpTo >= state.bp.columns.length) state.bp.claimedUpTo = state.bp.columns.length - 1;
      bpXpSync();
      renderBpEdit(); renderBpScreen();
    });

    $('#rgRandom').addEventListener('click', randomButton);
    $('#rgReset').addEventListener('click', async () => {
      const ok = await rgDialog({ title: t('リセット'), body: t('編集内容をすべて初期値に戻します。<br>自動保存された内容も消去されます。'), ok: t('リセットする'), cancel: t('キャンセル') });
      if (!ok) return;
      try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
      state = defaultState();
      state.bp = BP_DEFAULT ? JSON.parse(JSON.stringify(BP_DEFAULT)) : fallbackBp();
      state.bp.promo = Object.assign(
        { show: true, type: 'pack', name: 'High Society', count: '16 Items', cta: 'View in Store',
          chars: ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'] },
        state.bp.promo || {});
      bpMigrateHeader(state.bp.header);
      bpXpSync();
      sanitizeState();
      bpEditTier = 0;
      updatePanelInputs(); applyAll();
      setScreen('store');
      setStoreView('detail');
      refreshColorControls();
      showToast(t('初期値に戻しました'));
    });
  }

  // ---- Block Pass タブの絵文字クイック選択 ----
  function renderEmojiRow() {
    const host = $('#rgEmojiRow');
    if (!host) return;
    const cur = (state.tabTitles && typeof state.tabTitles.bpEmoji === 'string') ? state.tabTitles.bpEmoji : '🎅';
    host.innerHTML = BP_EMOJI_PRESETS.map(e =>
      `<button type="button" class="rgEmojiBtn${e === cur ? ' on' : ''}" data-emoji="${e}" title="${e === '' ? t('なし') : e}">${e === '' ? t('なし') : e}</button>`
    ).join('') + `<button type="button" class="rgEmojiBtn${BP_EMOJI_PRESETS.indexOf(cur) === -1 ? ' on' : ''}" data-emoji="__custom" title="${t('カスタム')}">${t('その他…')}</button>`;
    $$('.rgEmojiBtn', host).forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.emoji;
      state.tabTitles.bpEmoji = v === '__custom' ? (BP_EMOJI_PRESETS.indexOf(cur) === -1 ? cur : '') : v;
      applyTabTitles(); updatePanelInputs(); persistState();
    }));
  }

  // アイコン色が未設定かどうかを注記とリセットボタンの有効/無効で示す
  function refreshTitleIconColorUi() {
    const note = $('#rgTitleIconColorNote');
    const btn = $('#rgTitleIconColorReset');
    if (!note && !btn) return;
    const isSet = !!normHex(activeRank().titleIconColor, '');
    if (note) note.style.display = isSet ? 'none' : '';
    if (btn) btn.disabled = !isSet;
  }

  function updatePanelInputs() {
    const r = activeRank();
    refreshTitleIconColorUi();
    $('#rgTitle').value = r.title;
    const _ti = $('#rgTitleIcon');
    if (_ti) {
      _ti.innerHTML = `<option value="">${t('既定ロゴ')}</option>` + iconOptions(r.titleIcon || '');
      _ti.value = r.titleIcon || '';
    }
    $('#rgSubscribe').value = r.subscribe;
    $('#rgSave').value = r.saveBadge;
    $('#rgBuyLabel').value = r.buyLabel;
    $('#rgBuyPrice').value = r.buyPrice;
    $('#rgWallet').value = state.wallet;
    $('#rgPlus').checked = !!state.plus;
    $('#rgStoreNew').checked = !!state.storeNew;
    const _nc = $('#rgNametag'); if (_nc) _nc.value = state.nametag || '';
    // 上部メニュータブのタイトル (空欄 = 既定)
    const _tt = state.tabTitles || {};
    const _setTab = (id, k) => { const el = $(id); if (el) el.value = _tt[k] || ''; };
    _setTab('#rgTabSettings', 'settings'); _setTab('#rgTabPlayer', 'player');
    _setTab('#rgTabSocial', 'social'); _setTab('#rgTabAchievements', 'achievements');
    _setTab('#rgTabStore', 'store'); _setTab('#rgTabBlockpass', 'blockpass');
    const _em = $('#rgTabBpEmoji'); if (_em) _em.value = _tt.bpEmoji != null ? _tt.bpEmoji : '';
    renderEmojiRow();
    renderNtRanksEdit();
    $('#rgBpTitle').value = r.bp.title;
    $('#rgBpSub').value = r.bp.sub;
    $('#rgBpMore').value = r.bp.more;
    renderSkinGrid();
    refreshColorControls();
    renderNamePalette();
    syncAllRangeFills();
    if (state.bp) renderBpEdit();
    refreshPanelSelects();
  }

  // ---------------- ランダム ----------------
  // スコープ付き: 右クリックの「ランダム」はクリックした部分だけ、
  // 左下のランダムボタンは開いてるランク (開いてなければ全体) を対象にする
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function randHex() { return '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); }
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  // HSL → HEX (色相は自由、彩度/明度を範囲で縛って「どんな Hue でも読める色」を出す)
  function hslHex(h, s, l) {
    h = ((Math.round(h) % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const seg = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6];
    return '#' + seg.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }
  // 2 色のコントラスト比 (WCAG)
  function contrastRatio(hexA, hexB) {
    const rgb = (h) => [0, 2, 4].map(i => parseInt(String(h).replace('#', '').slice(i, i + 2), 16) / 255);
    const L = (v) => { v = v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); return v; };
    const lum = (h) => { const [r, g, b] = rgb(h).map(L); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const a = lum(hexA), b = lum(hexB);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  // 上に乗せる濃文字とのコントラストが min を満たすまで明度を上げる
  // (青系など「HSL 明度の割に暗く見える」Hue の救済。黄色系は最初から十分明るいので据え置き)
  function liftForDarkText(h, s, l, darkHex, min) {
    let out = hslHex(h, s, l);
    for (let li = l; li <= 92; li += 3) {
      out = hslHex(h, s, li);
      if (contrastRatio(out, darkHex) >= min) return out;
    }
    return out;
  }
  // 逆パターン: 白文字を乗せるためコントラストが min を満たすまで明度を下げる
  // (黄色系など明るすぎる Hue の救済)
  function dropForLightText(h, s, l, min) {
    let out = hslHex(h, s, l);
    for (let li = l; li >= 12; li -= 3) {
      out = hslHex(h, s, li);
      if (contrastRatio(out, '#ffffff') >= min) return out;
    }
    return out;
  }
  function randIcon() { return pick(Object.keys(ICONS)); }
  // 語彙集 — どのスコープでも同じ候補から抽選
  const RAND_WORDS = {
    titles: ['HyperRank', 'MegaRank', 'UltraRank', 'NetherRank', 'AquaRank', 'TurboRank', 'CrownRank', 'CosmicRank'],
    subscribes: ['Subscribe', 'Subscribe · $9.99/month', 'Subscribe · $14.99/month', 'Subscribe · $19.99/month'],
    saves: ['Save 10%', 'Save 20%', 'Save 32%', 'Save 45%', 'Save 50%', 'Best value'],
    prices: ['800', '1,200', '1,600', '2,000', '2,400'],
    wallets: ['0', '500', '1,600', '9,999', '100,000'],
    names: ['UnrulyPenguin77', 'SneakyLlama42', 'CrazyWaffle9', 'TurboMelon21', 'FunkyNoodle8', 'SpicyPickle13', 'WobblyBadge55', 'JollyCarrot3'],
    frees: ['0', '1', '3', '5', '8', '10', '30', '50', '100'],
    hypers: ['2', '7', '16', '12', '90', '120', '200', '500'],
    hyperColors: ['#3fd2f2', '#ffd700', '#ff66cc', '#7dff9e', '#ff9c54'],
    borders: ['#4f94f1', '#b6830e', '#3fd2f2'],
    ntBg: ['#22283b', '#1a1f2e', '#0f0f0f', '#2e2e4a'],
    ntIds: ['hyper', 'hyper', 'hyper', 'super', 'youtuber', 'creatorLevel1', 'creatorLevel2', 'creatorLevel3', 'developer', 'admin'],
    bpTitles: ['Block Pass · Christmas', 'Block Pass · Halloween', 'Block Pass · Summer', 'Block Pass · Easter'],
    teaserTitles: ['Block Pass · Christmas: Hyper track', 'Block Pass · Christmas: extra rewards', 'Block Pass · Halloween: Hyper track', 'Block Pass · Summer: Hyper track', 'Block Pass · Spring: extra rewards', 'Block Pass · Autumn: Hyper track', 'Block Pass · Anniversary: extra rewards', 'Block Pass · Winter: Hyper track'],
    teaserSubs: ['20 tiers · ends January 1', '12 tiers · ends February 14', '30 tiers · ends March 20', '40 tiers · ends July 4', '15 tiers · ends April 1', '25 tiers · ends June 21', '10 tiers · ends September 9', '35 tiers · ends December 25'],
    mores: ['+1', '+2', '+3', '+4', '+5', '+8', '+12'],
    factTexts: ['2× XP boosts', "Extra rewards from tiers you've already reached unlock at once", 'Rewards apply instantly on purchase', 'Stacks with every XP boost', 'Includes exclusive cosmetics', 'Includes SuperGems bonus', 'One-time purchase, lifetime perks', 'Gift to a friend anytime'],
    dropInfos: ['Basic items', 'Skins', 'Blocks', 'Cosmetics', 'Charms', 'Hat sets'],
    dealRecipients: ['Buying for', 'Gifting to', 'Sending to'],
    timeLefts: ['Ends in 28d 21h', 'Ends in 13d 4h', 'Ends in 2d 12h', 'Ends in 7d 0h'],
    hints: ['Play any game to earn XP', 'Complete quests for bonus XP', 'Win games to earn XP faster'],
    guests: ['Log in to keep your pass progress', 'Log in to sync your progress', 'Log in to claim rewards'],
    ticketHypers: ['Hyper', 'Hyper Pass'],
    ticketFrees: ['Free', 'Free Track'],
    unlockPrices: ['5,500', '4,500', '6,000', '3,000'],
    tabNames: ['Home', 'Hub', 'Arcade', 'Friends', 'Clans', 'Shop', 'Vault', 'Pass', 'Quests', 'Rewards', 'Awards', 'Profile', 'Party', 'Social', 'Stats'],
    mults: ['2×', '3×', '4×', '5×', '10×'],
    gemNames: ['500 SuperGems', '1,000 SuperGems', '2,000 SuperGems', '10,000 SuperGems'],
    promoNames: ['High Society', 'Winter Pack', 'Aurora Set', 'Candy Cane Pack'],
    promoCounts: ['16 Items', '12 Items', '20 Items', '8 Items'],
    promoCtas: ['View in Store', 'Get the Pack', 'See Details'],
    srCtas: ['Get It Now!', 'Get perks!', 'Subscribe!'],
    srSubs: ['Get perks and help support the development of Bloxd!', 'Subscribe and support the devs!', 'Get perks and support Bloxd!'],
    // 詳細ページの細かい部品用 (特典グループ / 特典行 / 特典タイル)
    groupTitles: ['Survival & Classic', 'SMP', 'Skyblock', 'Bedwars', 'Creative', 'All games', 'Minigames', 'Economy', 'Lobby perks'],
    groupSubs: ['', '', '', 'All modes', 'Includes Skyblock worlds', 'Every game mode'],
    perkLabels: ['Homes', 'Protectors', 'Offline protection', 'Map votes', 'Friends', 'Market listings', 'Buy orders', 'Plots', 'Chest slots', 'Warps', 'Team size', 'Render distance', 'Private worlds', 'Priority queue', 'Chat colours'],
    perkSubs: ['', '', '', 'per day', 'at once', 'total', 'max'],
    tileTitles: ['Colourful names', 'Unlock capes', 'Custom chat', 'Fancy hats', 'Emotes', 'Pet friends', '2× XP', 'SuperGems bonus', 'Aurora skin', 'Party effects', 'No adverts', 'Discord role'],
    tileSubs: ["Pick your name's colour", 'Wear any cape', 'Chat in style', 'Stand out from the crowd', 'Express yourself', 'A loyal companion', 'Level up faster', 'Earn extra gems', 'Shimmer and shine', 'Celebrate in style', 'Ad-free forever', 'Join the community'],
    // ストアトップの静的パーツ (SuperGems バンドル / 新規セール / BP 進捗)
    gemAmts: ['150', '450', '650', '900', '1,000', '1,200', '2,100', '3,000', '5,250', '6,500', '11,000'],
    usdPrices: ['$0.99', '$1.99', '$4.99', '$9.99', '$14.99', '$19.99', '$49.99', '$99.99'],
    gemBonuses: ['+5% bonus', '+8% bonus', '+11% bonus', '+16% bonus', '+22% bonus', '+50% bonus'],
    clockTimes: ['0d 23:59:59', '1d 12:00:00', '3d 04:30:00', '5d 18:00:12', '9d 02:15:00', '13d 00:00:01'],
    xpTexts: ['0 / 1,400 XP', '260 / 1,400 XP', '740 / 1,400 XP', '1,180 / 1,400 XP', '1,398 / 1,400 XP', '55 / 2,000 XP', '990 / 2,000 XP', '1,530 / 2,000 XP'],
    dailyDrops: ['Lucky Skin Block', 'Mystery Block', 'Daily Skin Drop', 'Gem Drop Block', 'Rainbow Block'],
    dealTitles: ['New player deal', 'Starter deal', 'Welcome pack deal', 'First purchase bonus'],
    dealLimits: ['Limit 1/1', 'Limit 1/3', 'Limit 2/5', 'Limit 0/1']
  };
  // 他のランクと重複しないランク名を 1 個抽選
  function randRankTitle(self) {
    const used = new Set((state.ranks || []).filter(r => r && r !== self).map(r => r.title));
    const opts = RAND_WORDS.titles.filter(x => !used.has(x));
    return pick(opts.length ? opts : RAND_WORDS.titles);
  }
  // ランクの配色 — 全パーツを抽選。テーマの Hue を 1 個決めて全体を統一しつつ、
  // 暗い所は暗く / 文字は明るく縛るのでどんな Hue でも読める (グラデ中間だけ完全ランダム)
  function randomizeRankColors(rank) {
    const c = Object.assign({}, rank.colors || {});
    const h = Math.floor(Math.random() * 360);
    c.grad1 = randHex(); c.grad2 = randHex(); c.grad3 = randHex();
    c.grad0 = hslHex(h, randInt(30, 55), randInt(8, 16));            // タイル土台 (暗いテーマ色)
    c.hyper = hslHex(h + randInt(-25, 25), randInt(75, 100), randInt(68, 82));
    c.border = hslHex(h + randInt(-20, 20), randInt(70, 100), randInt(45, 60));
    c.tile = hslHex(h, randInt(25, 45), randInt(17, 25));            // 特典タイル背景 (暗め)
    c.icon = hslHex(h + randInt(15, 45), randInt(70, 100), randInt(68, 82));
    c.free = hslHex(h, randInt(8, 22), randInt(72, 84));
    c.title = hslHex(h + randInt(10, 35), randInt(55, 95), randInt(82, 94)); // 明るい色味付き白 (グラデの上でも白文字並み)
    c.perkText = hslHex(h, randInt(8, 18), randInt(88, 96));         // ほぼ白 + ほのかにテーマ色
    c.subText = hslHex(h, randInt(6, 16), randInt(68, 78));
    c.groupTitle = hslHex(h, randInt(6, 16), randInt(74, 84));
    c.iconRing = hslHex(h + randInt(-15, 15), randInt(70, 100), randInt(46, 60));
    const hSave = (h + randInt(140, 220)) % 360;                     // SAVE バッジは補色で映える
    c.saveText = hslHex(hSave, randInt(25, 45), randInt(6, 12));     // ほぼ黒 (バッジ上の太字)
    c.saveBg = liftForDarkText(hSave, randInt(60, 95), randInt(48, 58), c.saveText, 4);
    // 購読 / 購入ボタン (白文字を乗せるので明度上限をコントラストで担保)
    c.subBtn = dropForLightText(h + randInt(0, 40), randInt(75, 100), randInt(40, 54), 3.2);
    c.buyBtn = dropForLightText(h + randInt(140, 240), randInt(40, 75), randInt(30, 44), 3.2);
    rank.colors = c;
  }
  // ランク内のリスト (特典グループ / 特典タイル / タイル特典 / BP紹介) のアイコンと数値
  function randomizeRankLists(rank) {
    for (const g of rank.groups || []) {
      randomizeGroupItems(g);
    }
    for (const tl of rank.tiles || []) if (Math.random() < 0.5) tl.icon = randIcon();
    for (const p of rank.tilePerks || []) if (Math.random() < 0.5) p.icon = randIcon();
    if (rank.bp) {
      const imgs = collectPreviewImages();
      // 紹介タイルの文言 (見出し / サブ / +N) も毎回引き直す
      // (ここを拾わないと詳細ページの BP 紹介タイルが永遠に同じ文言のまま)
      rank.bp.title = pick(RAND_WORDS.teaserTitles);
      rank.bp.sub = pick(RAND_WORDS.teaserSubs);
      rank.bp.more = pick(RAND_WORDS.mores);
      // 報酬はタイプごと引き直し (オーロラ / エフェクト枠も毎回変わる。
      // 旧ロジックは画像差し替えのみで、エフェクト系が一度も変わらなかった)
      for (const rw of rank.bp.rewards || []) {
        if (imgs.length && Math.random() < 0.8) randomizeBpReward(rw);
      }
      for (const f of rank.bp.facts || []) {
        f.text = pick(RAND_WORDS.factTexts);
        if (Math.random() < 0.4) f.icon = randIcon();
      }
    }
  }
  // 特典グループ 1 個分 (見出しは変えずアイコンと数値を引き直し)
  function randomizeGroupItems(g) {
    for (const it of g.items || []) {
      if (Math.random() < 0.4) it.icon = randIcon();
      it.free = pick(RAND_WORDS.frees);
      it.hyper = pick(RAND_WORDS.hypers);
    }
  }
  // 特典タイルの文言 (タイトル / 補足 / 芸色) だけ引き直し
  function randomizeTileText(tl) {
    tl.title = pick(RAND_WORDS.tileTitles);
    tl.sub = Math.random() < 0.75 ? pick(RAND_WORDS.tileSubs) : (tl.sub || '');
    tl.rainbow = Math.random() < 0.25;
  }
  // 1 個のランクを丸ごとランダム (ウォレット / スキン / ネームタグなど外側の物は触らない)
  function randomizeRank(rank) {
    if (!rank) return;
    rank.title = randRankTitle(rank);
    rank.subscribe = pick(RAND_WORDS.subscribes);
    rank.saveBadge = pick(RAND_WORDS.saves);
    rank.buyPrice = pick(RAND_WORDS.prices);
    randomizeRankColors(rank);
    randomizeRankLists(rank);
  }
  function randomizeSkins() {
    // 65% はキャラクターセット丸ごと (統制の取れた見た目)、35% はパーツ単位のカオス混ぜ
    if (CHAR_SET_ORDER.length && Math.random() < 0.65) {
      applyCharSet(pick(CHAR_SET_ORDER));
    } else {
      const cats = ['skin', 'head', 'eyebrows', 'eyes', 'hat', 'back', 'body', 'legs', 'shoes', 'cape'];
      for (const cat of cats) {
        const items = cosmeticItems(cat).filter(x => x.name !== cat + '_none');
        if (items.length) state.skin[cat] = pick(items).name;
      }
    }
    const pets = cosmeticItems('pet').filter(x => x.name !== 'pet_none');
    if (pets.length) state.skin.pet = pick(pets).name;
    // オーラは希少コスメなので「なし」を多めに (本家でもaura持ちが並ぶことは稀)
    const auras = cosmeticItems('aura').filter(x => x.name !== 'aura_none');
    state.skin.aura = (auras.length && Math.random() < 0.4) ? pick(auras).name : 'aura_none';
  }
  // ネームタグのランク 1 個 (種類と色を引き直し、個数は変えない)
  function randomizeNtRankEntry(e) {
    e.id = pick(RAND_WORDS.ntIds);
    delete e.top; delete e.bottom; delete e.main; delete e.shadow;
    const def = NT_DEFS[e.id] || {};
    if (def.hyper) { if (Math.random() < 0.6) { e.top = randHex(); e.bottom = randHex(); } }
    else if (Math.random() < 0.3) { e.main = randHex(); }
    return e;
  }
  function randomizeNtRanks() {
    // ネームタグ ランクリスト (ランクを 0〜3個、hyper は重複して複数)
    const nNt = pick([0, 1, 1, 1, 2, 2, 3]);
    state.ntRanks = [];
    for (let i = 0; i < nNt; i++) state.ntRanks.push(randomizeNtRankEntry({ id: pick(RAND_WORDS.ntIds) }));
    state.ntSel = state.ntRanks.length ? 0 : -1;
  }
  function randomizeNametag() {
    state.nametag = pick(RAND_WORDS.names) + (Math.random() < 0.5 ? Math.floor(Math.random() * 100) : '');
    state.nameColour = pick(Object.keys(NAME_COLOUR_HEX));
    state.nametagOpts = state.nametagOpts || {};
    state.nametagOpts.bg = pick(RAND_WORDS.ntBg.concat([randHex()]));
    randomizeNtRanks();
  }
  function randomizePromo() {
    const p = state.bp.promo || (state.bp.promo = fallbackBp().promo);
    const imgs = collectPreviewImages();
    // 広告の種類 (SuperRank 広告 / パック広告) も半々で引き直す
    p.type = Math.random() < 0.4 ? 'superrank' : 'pack';
    if (p.type === 'superrank') {
      p.srTitle = pick(RAND_WORDS.titles);
      p.srSubTitle = pick(RAND_WORDS.srSubs);
      p.cta = pick(RAND_WORDS.srCtas);
    } else {
      p.name = pick(RAND_WORDS.promoNames);
      p.count = pick(RAND_WORDS.promoCounts);
      p.cta = pick(RAND_WORDS.promoCtas);
      if (imgs.length) p.chars = [0, 1, 2, 3].map(() => pick(imgs));
    }
    for (const row of p.srPerks || []) row.rainbow = Math.random() < 0.3;
  }
  // BPの報酬 1 個 (種類ごとに必要な項目を揃えて抽選)
  function randomizeBpReward(r) {
    if (!r) return;
    r.type = pick(BP_REWARD_TYPES.map(x => x[0]));
    delete r.img; delete r.effect; delete r.mult; delete r.set; delete r.pieces; delete r.imgs;
    const imgs = collectPreviewImages();
    if (r.type === 'cosmetic') {
      if (imgs.length) {
        r.img = pick(imgs);
        r.name = r.img.replace(/_preview$/, '').replace(/_/g, ' ');
      }
    } else if (r.type === 'effect') {
      const eff = pick(BP_EFFECTS);
      r.effect = eff[0];
      r.name = eff[1] + ' background';
    } else if (r.type === 'xp') {
      r.mult = pick(RAND_WORDS.mults);
      r.name = 'XP boost';
    } else if (r.type === 'gems') {
      r.name = pick(RAND_WORDS.gemNames);
    } else if (r.type === 'bonus') {
      r.name = 'SuperGems bonus';
    } else if (r.type === 'char') {
      r.set = pick(Object.keys(PIECE_SETS));
      const parts = PIECE_SETS[r.set].parts.map(pp => pp[0]).filter(() => Math.random() < 0.7);
      if (!parts.length) parts.push(PIECE_SETS[r.set].parts[0][0]);
      r.pieces = parts;
      r.name = String(PIECE_SETS[r.set].label).split(' (')[0];
      bpNormalizeCharReward(r);
    }
  }
  function randomizeBpColumn(col, railOnly) {
    if (!col) return;
    for (const rail of (railOnly ? [railOnly] : ['hyper', 'free'])) {
      const r = col[rail] || (col[rail] = { type: 'xp', name: 'New reward', mult: '2×' });
      randomizeBpReward(r);
    }
  }
  // ランクタイル内の部品 → 対象ランク (タイルから特定できない場合は null)
  function rankOfTile(el) {
    const tile = el && el.closest ? el.closest('[data-ranktile]') : null;
    const r = tile ? state.ranks[+tile.dataset.ranktile] : null;
    return r || null;
  }
  // ---- 部分ランダム: ゲーム画面の編集領域 (EDIT_REGIONS) ----
  function randomizeRegionId(id, el) {
    const rank = activeRank();
    switch (id) {
      case 'title': rank.title = randRankTitle(rank); return true;
      case 'subscribe': rank.subscribe = pick(RAND_WORDS.subscribes); rank.saveBadge = pick(RAND_WORDS.saves); return true;
      case 'buy': rank.buyPrice = pick(RAND_WORDS.prices); return true;
      case 'wallet': state.wallet = pick(RAND_WORDS.wallets); return true;
      case 'rankPerks': {
        const tile = el && el.closest ? el.closest('[data-ranktile]') : null;
        const r = tile ? state.ranks[+tile.dataset.ranktile] : rank;
        if (!r) return false;
        for (const p of r.tilePerks || []) if (Math.random() < 0.6) p.icon = randIcon();
        return true;
      }
      case 'ranktile': {
        const tile = el && el.closest ? el.closest('[data-ranktile]') : null;
        const r = tile ? state.ranks[+tile.dataset.ranktile] : rank;
        if (!r) return false;
        randomizeRank(r);
        return true;
      }
      case 'ntHot': randomizeNametag(); return true;
      case 'stage': randomizeSkins(); return true;
      case 'benefits':
        for (const g of rank.groups || []) {
          for (const it of g.items || []) {
            if (Math.random() < 0.4) it.icon = randIcon();
            it.free = pick(RAND_WORDS.frees);
            it.hyper = pick(RAND_WORDS.hypers);
          }
        }
        return true;
      case 'tiles':
        for (const tl of rank.tiles || []) if (Math.random() < 0.5) tl.icon = randIcon();
        return true;
      case 'bpteaser': {
        rank.bp.title = pick(RAND_WORDS.teaserTitles);
        rank.bp.sub = pick(RAND_WORDS.teaserSubs);
        rank.bp.more = pick(RAND_WORDS.mores);
        const imgs = collectPreviewImages();
        for (const rw of rank.bp.rewards || []) if (!rw.aurora && imgs.length && Math.random() < 0.6) rw.img = pick(imgs);
        return true;
      }
      case 'bpTeaserTitle': rank.bp.title = pick(RAND_WORDS.teaserTitles); return true;
      case 'bpTeaserSub': rank.bp.sub = pick(RAND_WORDS.teaserSubs); return true;
      case 'bpMore': rank.bp.more = pick(RAND_WORDS.mores); return true;
      case 'bpReward': {
        // 右クリックした報酬 1 個だけ引き直し (オーロラ表示も引き直す)
        const host = $('#rankgenBpRewards');
        const tiles = host ? Array.from(host.children).filter(c => c.classList.contains('SeasonPassRewardTile')) : [];
        const i = el ? tiles.indexOf(el) : -1;
        const rw = i >= 0 ? rank.bp.rewards[i] : null;
        if (!rw) return false;
        const imgs = collectPreviewImages();
        rw.aurora = Math.random() < 0.25;
        if (rw.aurora) rw.img = '';
        else if (imgs.length) rw.img = pick(imgs);
        rw.hyper = Math.random() < 0.8;
        return true;
      }
      case 'bpFact': {
        // 右クリックした注記 1 個のアイコンを引き直し
        const host = $('#rankgenBpFacts');
        const lis = host ? Array.from(host.children) : [];
        const i = el ? lis.indexOf(el) : -1;
        const f = i >= 0 ? rank.bp.facts[i] : null;
        if (!f) return false;
        f.icon = randIcon();
        return true;
      }
      case 'bpfeat': {
        const imgs = collectPreviewImages();
        for (const rw of rank.bp.rewards || []) {
          if (!rw.aurora && imgs.length && Math.random() < 0.8) rw.img = pick(imgs);
          rw.hyper = Math.random() < 0.8;
        }
        for (const f of rank.bp.facts || []) if (Math.random() < 0.5) f.icon = randIcon();
        return true;
      }
      case 'promo': randomizePromo(); return true;
      case 'bpTitle': state.bp.header.title = pick(RAND_WORDS.bpTitles); return true;
      case 'bpBar': {
        const h = state.bp.header;
        h.xpTextCustom = null;
        h.tier = Math.floor(Math.random() * (state.bp.columns.length + 1));
        h.xp = Math.floor(Math.random() * Math.max(1, bpNum(h.xpPerTier, 1400)));
        bpXpSync();
        return true;
      }
      case 'bpTierBadge':
        state.bp.header.xpTextCustom = null;
        bpXpSync('tier', Math.floor(Math.random() * (state.bp.columns.length + 1)));
        return true;
      case 'bpTime': state.bp.header.timeLeft = pick(RAND_WORDS.timeLefts); return true;
      case 'bpFoot': state.bp.header.hint = pick(RAND_WORDS.hints); state.bp.header.guest = pick(RAND_WORDS.guests); return true;
      case 'bpTicketH': state.bp.header.ticketHyper = pick(RAND_WORDS.ticketHypers); return true;
      case 'bpTicketF': state.bp.header.ticketFree = pick(RAND_WORDS.ticketFrees); return true;
      case 'bpTicketNameH': state.bp.header.ticketHyper = pick(RAND_WORDS.ticketHypers); return true;
      case 'bpTicketNameF': state.bp.header.ticketFree = pick(RAND_WORDS.ticketFrees); return true;
      case 'bpHint': state.bp.header.hint = pick(RAND_WORDS.hints); return true;
      case 'bpGuest': state.bp.header.guest = pick(RAND_WORDS.guests); return true;
      case 'bpBarText':
        state.bp.header.xpTextCustom = null;
        bpXpSync();
        return true;
      case 'bpNextTier':
        state.bp.header.xpTextCustom = null;
        bpXpSync('tier', Math.floor(Math.random() * (state.bp.columns.length + 1)));
        return true;
      case 'navTab': {
        // 右クリックした上部タブ 1 個の名前だけ引き直し
        const tab = el && el.closest ? el.closest('.EverythingMenuTab') : null;
        const key = tab ? tab.dataset.rgTab : '';
        if (!TAB_KEYS.includes(key)) return false;
        state.tabTitles[key] = pick(RAND_WORDS.tabNames);
        applyTabTitles();
        return true;
      }
      case 'bpRewardTile': {
        // 右クリックした報酬 1 個 (Hyper / Free 枠) だけ引き直し
        const col = el && el.closest ? el.closest('.SeasonPassTrackColumn') : null;
        const i = col ? Math.max(0, (+col.dataset.tier || 1) - 1) : -1;
        const c = i >= 0 ? state.bp.columns[i] : null;
        if (!c) return false;
        const slot = el.closest ? el.closest('.SeasonPassTrackSlot') : null;
        const rail = (slot && slot.classList.contains('SeasonPassTrackSlot-free')) ? 'free' : 'hyper';
        randomizeBpColumn(c, rail);
        return true;
      }
      case 'bpTierNode':
      case 'bpTier': {
        const col = el && el.closest ? el.closest('.SeasonPassTrackColumn') : null;
        const i = col ? Math.max(0, (+col.dataset.tier || 1) - 1) : -1;
        if (i >= 0 && state.bp.columns[i]) { randomizeBpColumn(state.bp.columns[i]); return true; }
        for (const c of state.bp.columns) randomizeBpColumn(c);
        return true;
      }
      // ---- ストアトップのランクタイル内の部品 ----
      case 'tileTitleText': {
        const r = rankOfTile(el) || rank; if (!r) return false;
        r.title = randRankTitle(r);
        return true;
      }
      case 'tileSubscribe': {
        const r = rankOfTile(el) || rank; if (!r) return false;
        r.subscribe = pick(RAND_WORDS.subscribes);
        r.saveBadge = pick(RAND_WORDS.saves);
        return true;
      }
      case 'tileSaveBadge': {
        const r = rankOfTile(el) || rank; if (!r) return false;
        r.saveBadge = pick(RAND_WORDS.saves);
        return true;
      }
      case 'tileBuy': {
        const r = rankOfTile(el) || rank; if (!r) return false;
        r.buyPrice = pick(RAND_WORDS.prices);
        return true;
      }
      case 'tileStage': randomizeSkins(); return true;
      case 'bpUnlock': state.bp.header.unlockPrice = pick(RAND_WORDS.unlockPrices); return true;
      // ---- 詳細ページの細かい部品: 特典タイル 1 個 / アイコン / テキスト ----
      case 'tileIcon': {
        const tl = rank.tiles[tileIndexOf(el)];
        if (!tl) return false;
        tl.icon = randIcon();
        return true;
      }
      case 'tileText': {
        const tl = rank.tiles[tileIndexOf(el)];
        if (!tl) return false;
        randomizeTileText(tl);
        return true;
      }
      case 'tileUnit': {
        const tl = rank.tiles[tileIndexOf(el)];
        if (!tl) return false;
        tl.icon = randIcon();
        randomizeTileText(tl);
        return true;
      }
      // ---- 詳細ページの細かい部品: 特典グループ / 特典行 / 行内の値 ----
      case 'benefitRowIcon': {
        const loc = benefitLocOf(el);
        if (!loc || !loc.item) return false;
        loc.item.icon = randIcon();
        return true;
      }
      case 'benefitRowText': {
        const loc = benefitLocOf(el);
        if (!loc || !loc.item) return false;
        loc.item.label = pick(RAND_WORDS.perkLabels);
        if (Math.random() < 0.4) loc.item.sub = pick(RAND_WORDS.perkSubs);
        return true;
      }
      case 'benefitRowFree': {
        const loc = benefitLocOf(el);
        if (!loc || !loc.item) return false;
        loc.item.free = pick(RAND_WORDS.frees);
        return true;
      }
      case 'benefitRowHyper': {
        const loc = benefitLocOf(el);
        if (!loc || !loc.item) return false;
        loc.item.hyper = pick(RAND_WORDS.hypers);
        return true;
      }
      case 'benefitRow': {
        const loc = benefitLocOf(el);
        if (!loc || !loc.item) return false;
        if (Math.random() < 0.6) loc.item.icon = randIcon();
        loc.item.free = pick(RAND_WORDS.frees);
        loc.item.hyper = pick(RAND_WORDS.hypers);
        return true;
      }
      case 'benefitGroupTitle': {
        const g = rank.groups[benefitGroupIndexOf(el)];
        if (!g) return false;
        g.title = pick(RAND_WORDS.groupTitles);
        g.sub = pick(RAND_WORDS.groupSubs);
        return true;
      }
      case 'benefitGroup': {
        const g = rank.groups[benefitGroupIndexOf(el)];
        if (!g) return false;
        randomizeGroupItems(g);
        return true;
      }
      case 'bgGrad': randomizeRankColors(rank); return true;
    }
    return false;
  }
  // ---- 部分ランダム: 複製と同じ書式の spec (パネル行 data-rsdup と共通) ----
  // 種類: rank / ntRank / group / groupItem / tile / tilePerk / fact / bpReward / srPerk / bpTier
  function randomizeSpec(spec) {
    const [kind, ...rest] = String(spec || '').split(':');
    const idx = rest.map(Number);
    const rank = activeRank();
    if (kind === 'rank') {
      const r = state.ranks[idx[0]];
      if (!r) return false;
      randomizeRank(r);
    } else if (kind === 'ntRank') {
      if (!state.ntRanks[idx[0]]) return false;
      state.ntRanks[idx[0]] = randomizeNtRankEntry(state.ntRanks[idx[0]]);
      state.ntSel = idx[0];
    } else if (kind === 'group') {
      const g = rank.groups[idx[0]];
      if (!g) return false;
      for (const it of g.items || []) {
        if (Math.random() < 0.4) it.icon = randIcon();
        it.free = pick(RAND_WORDS.frees);
        it.hyper = pick(RAND_WORDS.hypers);
      }
    } else if (kind === 'groupItem') {
      const it = rank.groups[idx[0]] && rank.groups[idx[0]].items[idx[1]];
      if (!it) return false;
      if (Math.random() < 0.6) it.icon = randIcon();
      it.free = pick(RAND_WORDS.frees);
      it.hyper = pick(RAND_WORDS.hypers);
    } else if (kind === 'tile') {
      const tl = rank.tiles[idx[0]];
      if (!tl) return false;
      tl.icon = randIcon();
    } else if (kind === 'tilePerk') {
      const p = rank.tilePerks[idx[0]];
      if (!p) return false;
      p.icon = randIcon();
      p.rainbow = Math.random() < 0.3;
    } else if (kind === 'fact') {
      const f = rank.bp.facts[idx[0]];
      if (!f) return false;
      f.icon = randIcon();
    } else if (kind === 'bpReward') {
      const rw = rank.bp.rewards[idx[0]];
      if (!rw) return false;
      const imgs = collectPreviewImages();
      rw.aurora = Math.random() < 0.25;
      if (rw.aurora) rw.img = '';
      else if (imgs.length) rw.img = pick(imgs);
      rw.hyper = Math.random() < 0.8;
    } else if (kind === 'srPerk') {
      const p = state.bp && state.bp.promo;
      const row = p && (p.srPerks || [])[idx[0]];
      if (!row) return false;
      row.text = pick(defaultSrPerks()).text;
      row.rainbow = Math.random() < 0.3;
    } else if (kind === 'bpTier') {
      const c = state.bp.columns[idx[0]];
      if (!c) return false;
      randomizeBpColumn(c);
    } else {
      return false;
    }
    return true;
  }
  // ランダム後の一括再描画 (関係する編集リスト + ゲーム画面 + パネル入力)
  function finishRandom() {
    renderRanksEdit();
    renderGroupsEdit();
    renderTilesEdit();
    renderTilePerksEdit();
    renderBpFeaturedEdit();
    renderFactsEdit();
    renderSrPerksEdit();
    renderNtRanksEdit();
    renderBpEdit();
    renderBpScreen();
    updatePanelInputs();
    applyAll();
    refreshColorControls();
    setBanner(state.screen !== 'store' || state.storeView === 'home');
    persistState();
  }
  // ストアトップの静的パーツ (テンプレート直書きで state が無い部分) を抽選で差し替え
  // SuperGems バンドル / 新規プレイヤーセール / デイリードロップ / セール時計
  function randomizeStoreStatic() {
    const host = $('#rankgenStoreHost');
    if (!host || !host.dataset.built) return;
    host.dataset.storeStaticRand = '1';   // 後でホームを開いた時も抽選結果を反映
    const fmtInt = (n) => Number(n).toLocaleString('en-US');
    // 宝石の山の絵 (tier1〜5.webp) も引き直す
    const randPile = () => 'static/media/tier' + randInt(1, 5) + '.webp';
    // SuperGems バンドル (量 / ボーナス / 価格 / aria)
    $$('.PremiumCurrencyBundle', host).forEach(el => {
      const amt = el.querySelector('.PremiumCurrencyBundleAmount');
      const bonus = el.querySelector('.PremiumCurrencyBundleBonus');
      const buy = el.querySelector('.PremiumCurrencyBundleBuy');
      const n = pick(RAND_WORDS.gemAmts);
      const price = pick(RAND_WORDS.usdPrices);
      if (amt) {
        const icon = amt.querySelector('img.PremiumCurrencyIcon');
        amt.textContent = '';
        if (icon) amt.appendChild(icon);
        amt.appendChild(document.createTextNode(n));
      }
      if (bonus) bonus.textContent = pick(RAND_WORDS.gemBonuses);
      const pile = el.querySelector('.PremiumCurrencyBundlePile img');
      if (pile) pile.src = randPile();
      if (buy) {
        const body = buy.querySelector('.ButtonBody');
        if (body) body.textContent = 'Buy · ' + price;
        buy.setAttribute('aria-label', 'Buy ' + n + ' SuperGems for ' + price);
      }
    });
    // 新規プレイヤーセール (見出し / タグ / 量 / 内訳 / 価格 / 回数制限 / 残り時間)
    const dealTitle = host.querySelector('.NewPlayerDealBannerTitle');
    if (dealTitle) dealTitle.textContent = pick(RAND_WORDS.dealTitles);
    $$('[data-clock]', host).forEach(el => { el.textContent = pick(RAND_WORDS.clockTimes); });
    $$('.NewPlayerDealPack', host).forEach(el => {
      const tag = el.querySelector('.NewPlayerDealTag');
      const amt = el.querySelector('.NewPlayerDealPackAmount');
      const split = el.querySelector('.NewPlayerDealSplit');
      const buy = el.querySelector('.NewPlayerDealBuy');
      const limit = el.querySelector('.NewPlayerDealLimit');
      const art = el.querySelector('.NewPlayerDealPackArt img');
      const base = pick([500, 1000, 2000, 3500, 5000, 10000]);
      const mult = pick([2, 2, 2, 3, 4]);
      const price = pick(RAND_WORDS.usdPrices);
      if (art) art.src = randPile();
      if (tag) tag.textContent = mult + 'x value';
      if (amt) {
        const icon = amt.querySelector('img.PremiumCurrencyIcon');
        amt.textContent = '';
        if (icon) amt.appendChild(icon);
        amt.appendChild(document.createTextNode(fmtInt(base * mult)));
      }
      if (split) split.textContent = fmtInt(base) + ' + ' + fmtInt(base) + ' bonus';
      if (buy) {
        const body = buy.querySelector('.ButtonBody');
        if (body) body.textContent = 'Buy · ' + price;
        buy.setAttribute('aria-label', 'Buy ' + fmtInt(base * mult) + ' SuperGems for ' + price);
      }
      if (limit) limit.textContent = pick(RAND_WORDS.dealLimits);
    });
    // デイリードロップのタイトル / 収集状況の行 / 受取人ラベル
    const dd = host.querySelector('.DailyDropTileTitle');
    if (dd) dd.textContent = pick(RAND_WORDS.dailyDrops);
    const info = host.querySelector('.DailyDropTileInfo');
    if (info) {
      const spans = info.querySelectorAll('span');
      if (spans[0]) spans[0].textContent = pick(RAND_WORDS.dropInfos) + ' ·';
      if (spans[1]) spans[1].textContent = randInt(0, 140) + ' of ' + randInt(141, 260) + ' collected';
    }
    const recip = host.querySelector('.StoreRecipientLabel');
    if (recip) recip.textContent = pick(RAND_WORDS.dealRecipients);
  }
  // 全体ランダム (開いてるランクが無いときの左下ボタン)
  function randomizeAll() {
    // 開いてるランクがあればその 1 個だけ、無ければ (ストアトップ等) 全ランクを引き直す
    if (rankOpen()) randomizeRank(activeRank());
    else (state.ranks || []).forEach(r => randomizeRank(r));
    state.wallet = pick(RAND_WORDS.wallets);
    state.nametag = pick(RAND_WORDS.names) + (Math.random() < 0.5 ? Math.floor(Math.random() * 100) : '');
    state.nameColour = pick(Object.keys(NAME_COLOUR_HEX));
    state.plus = Math.random() < 0.7;
    randomizeSkins();
    randomizeNtRanks();
    state.nametagOpts = state.nametagOpts || {};
    state.nametagOpts.bg = pick(RAND_WORDS.ntBg.concat([randHex()]));
    // 画面背景 / 上部メニューバー / Block Pass テーマも引き直す (明度を暗く縛って文字は読めるまま)
    const hBg = Math.floor(Math.random() * 360);
    state.bg = state.bg || {};
    state.bg.top = hslHex(hBg, randInt(22, 42), randInt(13, 21));
    state.bg.bottom = hslHex(hBg, randInt(22, 42), randInt(17, 27));
    state.bg.bar = hslHex(hBg, randInt(22, 42), randInt(15, 23));
    const hBp = (hBg + randInt(100, 260)) % 360;
    state.bpColors = state.bpColors || {};
    state.bpColors.accent = liftForDarkText(hBp, randInt(75, 100), randInt(46, 56), '#1a1f2e', 3);
    state.bpColors.node = hslHex(hBp, randInt(25, 45), randInt(12, 18));
    state.bpColors.road = hslHex(hBp, randInt(25, 45), randInt(14, 20));
    state.bpColors.header = hslHex(hBp, randInt(25, 45), randInt(20, 28));
    // ストアの固定色 (ゴールド強調 / おまけ / セール帯 / ×ボタン) も毎回引き直す。
    // ゴールド系は暗字 #1a1f2e を乗せるので、コントラストが取れるまで明度を上げる。
    // ×ボタンは白字なので逆に落とす (dropForLightText)。
    state.storeColors = state.storeColors || {};
    state.storeColors.accent = liftForDarkText(Math.floor(Math.random() * 360), randInt(78, 100), randInt(56, 64), '#1a1f2e', 3);
    state.storeColors.split = liftForDarkText((Math.floor(Math.random() * 360) + randInt(60, 300)) % 360, randInt(65, 100), randInt(52, 62), '#1a1f2e', 3);
    state.storeColors.banner = hslHex(Math.floor(Math.random() * 360), randInt(45, 75), randInt(28, 40));
    state.storeColors.close = dropForLightText(Math.floor(Math.random() * 360), randInt(70, 100), randInt(42, 52), 3);
    // Block Pass 画面 (ヘッダー文言 / 進捗 / 全ティア報酬) とプロモバナーも引き直し
    if (state.bp) {
      randomizePromo();
      const hd = state.bp.header || (state.bp.header = {});
      hd.title = pick(RAND_WORDS.bpTitles);
      hd.timeLeft = pick(RAND_WORDS.timeLefts);
      hd.ticketHyper = pick(RAND_WORDS.ticketHypers);
      hd.ticketFree = pick(RAND_WORDS.ticketFrees);
      hd.hint = pick(RAND_WORDS.hints);
      hd.guest = pick(RAND_WORDS.guests);
      hd.unlockPrice = pick(RAND_WORDS.unlockPrices);
      hd.tier = randInt(0, Math.max(0, (state.bp.columns || []).length - 1));
      hd.nextTier = String(hd.tier + 1);
      hd.barPct = randInt(2, 98);
      hd.xpText = pick(RAND_WORDS.xpTexts);
      for (const c of state.bp.columns || []) randomizeBpColumn(c);
    }
    // ストアトップの静的パーツ (SuperGems / 新規セール) も抽選
    randomizeStoreStatic();
    // Block Pass タブの絵文字もランダム (なし含む)
    state.tabTitles.bpEmoji = pick(BP_EMOJI_PRESETS);
    finishRandom();
  }
  // 開いてるランク = ストアの詳細ページを表示中
  function rankOpen() { return state.screen === 'store' && state.storeView === 'detail'; }
  // ランダム対象を決める (hit = 編集領域, dup = 複製対象 → より狭い方を優先)
  // 細分化された領域 (特典行 / タイル内パーツ等) は行単位の複製より狭いので領域を優先する
  const FINE_REGION_IDS = ['rankPerks', 'ntHot',
    'tileIcon', 'tileText', 'tileUnit',
    'benefitRowIcon', 'benefitRowText', 'benefitRowFree', 'benefitRowHyper', 'benefitRow',
    'benefitGroupTitle', 'benefitGroup',
    'tileStage', 'tileTitleText', 'tileSaveBadge', 'tileSubscribe', 'tileBuy',
    'bpRewardTile', 'bpTierNode', 'bpTicketNameH', 'bpTicketNameF',
    'bpHint', 'bpGuest', 'bpBarText', 'bpNextTier', 'navTab'];
  function randScopeFor(hit, dup) {
    if (hit && FINE_REGION_IDS.indexOf(hit.def.id) >= 0) {
      return { kind: 'region', id: hit.def.id, el: hit.el, label: t(hit.def.label) };
    }
    if (dup) {
      let label = dup.label;
      const m = /^rank:(\d+)$/.exec(dup.spec);
      if (m && state.ranks[+m[1]]) label = state.ranks[+m[1]].title;
      return { kind: 'spec', spec: dup.spec, label };
    }
    if (hit) {
      let label = t(hit.def.label);
      if (hit.def.id === 'ranktile') {
        const tile = hit.el && hit.el.closest ? hit.el.closest('[data-ranktile]') : null;
        const r = tile ? state.ranks[+tile.dataset.ranktile] : null;
        if (r) label = r.title;
      }
      return { kind: 'region', id: hit.def.id, el: hit.el, label };
    }
    if (rankOpen()) return { kind: 'rank', label: activeRank().title };
    return { kind: 'all', label: t('全体') };
  }
  function runScopedRandom(sc) {
    if (sc && sc.kind === 'spec' && randomizeSpec(sc.spec)) { finishRandom(); return; }
    if (sc && sc.kind === 'region' && randomizeRegionId(sc.id, sc.el)) { finishRandom(); return; }
    if (sc && sc.kind === 'rank') { randomizeRank(activeRank()); finishRandom(); return; }
    randomizeAll();
  }
  // 左下のランダムボタン / 保存ドックの「ランダム生成」:
  // スキン・コスメ・ネームタグなどキャラクター側も全部引き直す
  // (開いてるランクがあればそのランク基準。何も開いて無ければ全体)
  function randomButton() {
    randomizeAll();
    const label = rankOpen() ? activeRank().title : t('全体');
    showToast((label ? label + ' ' : '') + t('をランダムにしました'));
  }

  // ============================= カラーコントロール (スライダー) =============================
  // .rgColorCtl[data-cc] を「スウォッチ + HEX + H/S/L スライダー」に組み立てる
  const _ccRegistry = {};   // data-cc → { get(), set(hex) }

  function ccDefs() {
    const d = {
      nameColour: {
        get: () => /^#[0-9a-fA-F]{6}$/.test(state.nameColour || '') ? state.nameColour : (NAME_COLOUR_HEX[state.nameColour] || '#dff8ff'),
        set: hex => { state.nameColour = hex; renderNamePalette(); applySkin(); }
      }
    };
    d.ntC0 = {
      get: () => {
        const e = ntSelEntry(); if (!e) return '#62a8ff';
        const def = NT_DEFS[e.id] || {};
        return def.hyper ? normHex(e.top, '#62a8ff') : normHex(e.main, def.main || '#ffcc00');
      },
      set: h => {
        const e = ntSelEntry(); if (!e) return;
        const def = NT_DEFS[e.id] || {};
        if (def.hyper) e.top = h; else e.main = h;
        applySkin(); renderNtRanksEdit();
      }
    };
    d.ntC1 = {
      get: () => {
        const e = ntSelEntry(); if (!e) return '#3550e6';
        const def = NT_DEFS[e.id] || {};
        return def.hyper ? normHex(e.bottom, '#3550e6') : normHex(e.shadow, def.iconShadow || '#000000');
      },
      set: h => {
        const e = ntSelEntry(); if (!e) return;
        const def = NT_DEFS[e.id] || {};
        if (def.hyper) e.bottom = h; else e.shadow = h;
        applySkin(); renderNtRanksEdit();
      }
    };
    d.ntBg = { get: () => (state.nametagOpts && state.nametagOpts.bg) || '#22283b', set: h => { state.nametagOpts = state.nametagOpts || {}; state.nametagOpts.bg = h; applySkin(); } };
    // 画面全体の背景 / BP テーマ (ランク個別ではなく全体設定)
    d.gameBgTop = { get: () => (state.bg && state.bg.top) || '#22283b', set: h => { state.bg = state.bg || { top: '#22283b', bottom: '#22283b' }; state.bg.top = h; applyBgColors(); } };
    d.gameBgBottom = { get: () => (state.bg && state.bg.bottom) || '#22283b', set: h => { state.bg = state.bg || { top: '#22283b', bottom: '#22283b' }; state.bg.bottom = h; applyBgColors(); } };
    d.bpAccent = { get: () => (state.bpColors && state.bpColors.accent) || '#ffb914', set: h => { state.bpColors = state.bpColors || { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e' }; state.bpColors.accent = h; applyBgColors(); } };
    d.bpNode = { get: () => (state.bpColors && state.bpColors.node) || '#1a1f2e', set: h => { state.bpColors = state.bpColors || { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e' }; state.bpColors.node = h; applyBgColors(); } };
    d.bpRoad = { get: () => (state.bpColors && state.bpColors.road) || '#1a1f2e', set: h => { state.bpColors = state.bpColors || { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e' }; state.bpColors.road = h; applyBgColors(); } };
    d.bpHeader = { get: () => (state.bpColors && state.bpColors.header) || '#303a59', set: h => { state.bpColors = state.bpColors || { accent: '#ffb914', node: '#1a1f2e', road: '#1a1f2e' }; state.bpColors.header = h; applyBgColors(); } };
    d.menuBar = { get: () => (state.bg && state.bg.bar) || '#22283b', set: h => { state.bg = state.bg || { top: '#22283b', bottom: '#22283b' }; state.bg.bar = h; applyBgColors(); } };
    // ストアの固定色 (空 = 本家の素色のまま)
    const SC_DEF = { accent: '#ffb914', split: '#1dd06d', banner: '#463bd9', close: '#e34f4f' };
    d.storeAccent = { get: () => (state.storeColors && state.storeColors.accent) || SC_DEF.accent, set: h => { state.storeColors = state.storeColors || {}; state.storeColors.accent = h; applyBgColors(); } };
    d.storeSplit = { get: () => (state.storeColors && state.storeColors.split) || SC_DEF.split, set: h => { state.storeColors = state.storeColors || {}; state.storeColors.split = h; applyBgColors(); } };
    d.storeBanner = { get: () => (state.storeColors && state.storeColors.banner) || SC_DEF.banner, set: h => { state.storeColors = state.storeColors || {}; state.storeColors.banner = h; applyBgColors(); } };
    d.storeClose = { get: () => (state.storeColors && state.storeColors.close) || SC_DEF.close, set: h => { state.storeColors = state.storeColors || {}; state.storeColors.close = h; applyBgColors(); } };
    for (const k of ['grad0', 'grad1', 'grad2', 'grad3', 'hyper', 'free', 'icon', 'tile', 'title', 'perkText', 'subText', 'groupTitle', 'iconRing', 'saveBg', 'saveText', 'subBtn', 'buyBtn']) {
      d[k] = { get: () => activeRank().colors[k], set: h => { activeRank().colors[k] = h; applyColors(); } };
    }
    // ランク名横アイコンの色 (未設定 '' = 既定の見た目。コントロール上は稲妻の金色を初期表示)
    d.titleIconColor = {
      get: () => normHex(activeRank().titleIconColor, '') || '#fcd373',
      set: h => {
        activeRank().titleIconColor = h;
        applyTitleIcon(); applyTileTitleIcons(); refreshTitleIconColorUi(); persistState();
      }
    };
    // ランクタイルの枠線 (未設定の旧データは grad2 相当の見た目なので同じ値を表示する)
    d.border = { get: () => activeRank().colors.border || activeRank().colors.grad2, set: h => { activeRank().colors.border = h; applyColors(); } };
    return d;
  }

  function hexToHsl(hex) {
    let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const dd = mx - mn;
      s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
      if (mx === r) h = (g - b) / dd + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / dd + 2;
      else h = (r - g) / dd + 4;
      h *= 60;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.min(100, Math.max(0, s)) / 100; l = Math.min(100, Math.max(0, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const to = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return '#' + to(r) + to(g) + to(b);
  }

  function buildColorControls() {
    const defs = ccDefs();
    $$('.rgColorCtl').forEach(el => {
      const key = el.dataset.cc;
      // パネル再構築 (言語切替) 後も新要素に束ね直せるよう、要素単位で判定
      if (!key || !defs[key] || el.classList.contains('built')) return;
      _ccRegistry[key] = defs[key];
      el.classList.add('built');
      el.innerHTML =
        `<div class="rgCcRow"><span class="rgCcSwatch"></span><input class="rgCcHex" type="text" spellcheck="false" maxlength="7"><button class="rgCcToggle" title="${t('スライダーを開閉')}">${svgIcon('angle-down', 'rgCaret')}</button></div>` +
        `<div class="rgCcSliders" style="display:none">` +
        `<div class="rgCcSlider" data-ch="h"><span>H</span><input type="range" min="0" max="360" step="1"><b></b></div>` +
        `<div class="rgCcSlider" data-ch="s"><span>S</span><input type="range" min="0" max="100" step="1"><b></b></div>` +
        `<div class="rgCcSlider" data-ch="l"><span>L</span><input type="range" min="0" max="100" step="1"><b></b></div>` +
        `</div>`;
      const hexIn = $('.rgCcHex', el);
      const swatch = $('.rgCcSwatch', el);
      const sliders = $$('.rgCcSlider', el);
      const applyHex = (hex, from) => {
        hex = String(hex || '').trim();
        if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
        _ccRegistry[key].set(hex.toLowerCase());
        paint(el, hex, from);
      };
      const paint = (root, hex, from) => {
        const sw = $('.rgCcSwatch', root), hx = $('.rgCcHex', root);
        if (sw) sw.style.background = hex;
        if (hx && from !== 'hex') hx.value = hex;
        const [h, s, l] = hexToHsl(hex);
        $$('.rgCcSlider', root).forEach(row => {
          const inp = $('input', row); const b = $('b', row);
          const v = row.dataset.ch === 'h' ? h : (row.dataset.ch === 's' ? s : l);
          if (inp && from !== 'slider:' + row.dataset.ch) inp.value = String(v);
          if (b) b.textContent = String(v);
          if (inp) {
            const pct = (inp.value - inp.min) / (inp.max - inp.min || 1);
            inp.style.setProperty('--rgPct', (pct * 100).toFixed(1) + '%');
          }
          if (row.dataset.ch === 'h') row.style.setProperty('--rgHue', h + 'deg');
        });
      };
      el._paint = hex => paint(el, hex, null);
      hexIn.addEventListener('change', () => applyHex(hexIn.value, 'hex'));
      hexIn.addEventListener('blur', () => applyHex(hexIn.value, 'hex'));
      $('.rgCcToggle', el).addEventListener('click', () => {
        const box = $('.rgCcSliders', el);
        box.style.display = box.style.display === 'none' ? '' : 'none';
      });
      sliders.forEach(row => {
        const inp = $('input', row);
        inp.addEventListener('input', () => {
          const cur = /^#[0-9a-fA-F]{6}$/.test($('.rgCcHex', el).value || '') ? $('.rgCcHex', el).value.toLowerCase() : '#000000';
          const [h, s, l] = hexToHsl(cur);
          let nh = h, ns = s, nl = l;
          if (row.dataset.ch === 'h') nh = +inp.value;
          if (row.dataset.ch === 's') ns = +inp.value;
          if (row.dataset.ch === 'l') nl = +inp.value;
          applyHex(hslToHex(nh, ns, nl), 'slider:' + row.dataset.ch);
        });
      });
    });
  }

  function refreshColorControls() {
    $$('.rgColorCtl.built').forEach(el => {
      const d = _ccRegistry[el.dataset.cc];
      if (d && el._paint) el._paint(d.get());
    });
  }

  // 本家 nameColour パレット (スウォッチボタン)
  function renderNamePalette() {
    const host = $('#rgNamePalette');
    if (!host) return;
    const isCustom = /^#[0-9a-fA-F]{6}$/.test(state.nameColour || '');
    host.innerHTML = Object.keys(NAME_COLOUR_HEX).map(k =>
      `<button class="rgSwatch${(!isCustom && k === state.nameColour) ? ' on' : ''}" data-k="${k}" title="${k}" style="background:${NAME_COLOUR_HEX[k]}"></button>`).join('') +
      (isCustom ? `<span class="rgSwatchCustom" title="${t('カスタム')}">✔</span>` : '');
    $$('.rgSwatch', host).forEach(b => b.addEventListener('click', () => {
      state.nameColour = b.dataset.k;
      renderNamePalette(); applySkin();
    }));
  }

  // ============================= パネル: ネームタグ ランクリスト =============================
  const NT_DEFS = (window.BloxdCharPreview && window.BloxdCharPreview.NT_RANKS) || {};
  const NT_ICONS = (window.BloxdCharPreview && window.BloxdCharPreview.RANK_ICONS) || {};
  const NT_HYPER = (window.BloxdCharPreview && window.BloxdCharPreview.HYPER) || null;
  // 追加UIに並べる順 (hyper を先頭に = 本家ストアの主役)
  const NT_ADD_ORDER = ['hyper', 'super', 'youtuber', 'creatorLevel1', 'creatorLevel2', 'creatorLevel3', 'developer', 'admin'];

  // ランク1個のミニバッジプレビュー (ネームタグと同じ描画仕様の縮小版)
  function drawNtBadgePreview(cv, entry) {
    const dpr = 2, W = 44, H = 40, X = 6, Y = 4;
    cv.width = (W + 12) * dpr; cv.height = (H + 8) * dpr;
    cv.style.width = (W + 12) + 'px'; cv.style.height = (H + 8) + 'px';
    const cx = cv.getContext('2d');
    cx.scale(dpr, dpr);
    const def = NT_DEFS[entry.id];
    if (!def) return;
    if (def.hyper && NT_HYPER) {
      const g = cx.createLinearGradient(0, Y, 0, Y + H);
      g.addColorStop(0, normHex(entry.top, NT_HYPER.top));
      g.addColorStop(1, normHex(entry.bottom, NT_HYPER.bottom));
      cx.fillStyle = g; cx.fillRect(X, Y, W, H);
      const p = new Path2D(NT_HYPER.bolt + NT_HYPER.spark);
      const ih = H * 0.72, k = ih / NT_HYPER.vb.height, iw = ih * (NT_HYPER.vb.width / NT_HYPER.vb.height);
      const ix = X + (W - iw) / 2 - NT_HYPER.vb.x * k, iy = Y + (H - ih) / 2;
      const draw = (dx, dy, fill) => {
        cx.save(); cx.translate(dx, dy); cx.scale(k, k);
        cx.fillStyle = fill; cx.fill(p); cx.restore();
      };
      for (const dx of [-1.5, 1.5]) for (const dy of [-1.5, 1.5]) draw(ix + dx, iy + dy, NT_HYPER.iconShadow);
      draw(ix, iy, NT_HYPER.icon);
    } else {
      cx.fillStyle = normHex(entry.main, def.main); cx.fillRect(X, Y, W, H);
      const ic = NT_ICONS[def.icon];
      if (ic) {
        const p = new Path2D(ic.d);
        const ih = H * 0.62, k = ih / ic.h, iw = ih * (ic.w / ic.h);
        const ix = X + (W - iw) / 2, iy = Y + (H - ih) / 2;
        const draw = (dx, dy, fill) => {
          cx.save(); cx.translate(dx, dy); cx.scale(k, k);
          cx.fillStyle = fill; cx.fill(p); cx.restore();
        };
        for (const dx of [-1.5, 1.5]) for (const dy of [-1.5, 1.5]) draw(ix + dx, iy + dy, normHex(entry.shadow, def.iconShadow));
        draw(ix, iy, '#ffffff');
      }
    }
  }

  function ntSelEntry() {
    return (state.ntRanks || [])[state.ntSel] || null;
  }

  function renderNtRanksEdit() {
    const host = $('#rgNtRankList');
    const addRow = $('#rgNtRankAdd');
    if (!host) return;
    if (!Array.isArray(state.ntRanks)) state.ntRanks = [];
    if (state.ntSel >= state.ntRanks.length) state.ntSel = state.ntRanks.length - 1;
    if (state.ntSel < 0 && state.ntRanks.length) state.ntSel = 0;
    host.innerHTML = state.ntRanks.length ? state.ntRanks.map((r, i) => {
      const def = NT_DEFS[r.id] || { label: r.id };
      return `<div class="rgNtRow${i === state.ntSel ? ' on' : ''}" data-i="${i}" data-rsdup="ntRank:${i}" title="${t('クリックで色を編集')}">` +
        `<canvas class="rgNtBadge" data-b="${i}"></canvas>` +
        `<span class="rgNtLabel">${esc(def.label)}</span>` +
        dragHandle() +
        `<button class="rgMiniBtn" data-ntup="${i}" title="${t('左へ')}">${svgIcon('angle-up')}</button>` +
        `<button class="rgMiniBtn" data-ntdown="${i}" title="${t('右へ')}">${svgIcon('angle-down')}</button>` +
        `<button class="rgDel" data-ntdel="${i}" title="${t('削除')}">${svgIcon('xmark')}</button></div>`;
    }).join('') : `<div class="rgNote">${t('ランクがありません。下のボタンから追加できます。')}</div>`;
    $$('canvas.rgNtBadge', host).forEach(cv => drawNtBadgePreview(cv, state.ntRanks[+cv.dataset.b] || { id: 'hyper' }));
    $$('.rgNtRow', host).forEach(row => row.addEventListener('click', e => {
      if (e.target.closest('button,.rgDrag')) return;
      state.ntSel = +row.dataset.i;
      renderNtRanksEdit();
    }));
    $$('[data-ntup]', host).forEach(el => el.addEventListener('click', () => {
      const i = +el.dataset.ntup;
      if (i <= 0) return;
      const arr = state.ntRanks;
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      state.ntSel = i - 1;
      renderNtRanksEdit(); applySkin();
    }));
    $$('[data-ntdown]', host).forEach(el => el.addEventListener('click', () => {
      const i = +el.dataset.ntdown;
      const arr = state.ntRanks;
      if (i >= arr.length - 1) return;
      [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      state.ntSel = i + 1;
      renderNtRanksEdit(); applySkin();
    }));
    $$('[data-ntdel]', host).forEach(el => el.addEventListener('click', () => {
      const i = +el.dataset.ntdel;
      state.ntRanks.splice(i, 1);
      state.ntSel = Math.min(state.ntSel, state.ntRanks.length - 1);
      renderNtRanksEdit(); applySkin(); refreshColorControls();
    }));
    enableRowDrag(host, '.rgNtRow', (from, to) => {
      arrMove(state.ntRanks, from, to);
      state.ntSel = to;
      renderNtRanksEdit(); applySkin(); refreshColorControls();
    });
    // 追加パレット
    if (addRow) {
      addRow.innerHTML = NT_ADD_ORDER.filter(id => NT_DEFS[id]).map(id => {
        const def = NT_DEFS[id];
        return `<button class="rgNtAdd${id === 'hyper' ? ' hyper' : ''}" data-add="${id}" title="${esc(def.label)}">` +
          `<i class="rgNtAddSw" style="background:${def.hyper ? 'linear-gradient(180deg,#62a8ff,#3550e6)' : def.main}"></i>${esc(def.label)}</button>`;
      }).join('');
      $$('.rgNtAdd', addRow).forEach(b => b.addEventListener('click', () => {
        state.ntRanks.push({ id: b.dataset.add });
        state.ntSel = state.ntRanks.length - 1;
        renderNtRanksEdit(); applySkin(); refreshColorControls();
      }));
    }
    // 選択中ランクの色ラベル
    const colorsBox = $('#rgNtRankColorsBox');
    const e = ntSelEntry();
    if (colorsBox) {
      colorsBox.style.display = e ? '' : 'none';
      if (e) {
        const def = NT_DEFS[e.id] || {};
        if (def.hyper) {
          $('#rgNtColorTitle').textContent = t('Hyper バッジの色');
          $('#rgNtC0Lbl').textContent = t('グラデ上');
          $('#rgNtC1Lbl').textContent = t('グラデ下');
        } else {
          $('#rgNtColorTitle').textContent = (def.label || e.id) + ' ' + t('選択中のランクの色');
          $('#rgNtC0Lbl').textContent = t('ボックス色');
          $('#rgNtC1Lbl').textContent = t('アイコン影色');
        }
      }
    }
  }

  // ============================= Canva風エディタ (領域ハイライト / 右クリック) =============================
  // ネームタグ編集ホット領域 (3Dネームタグの実位置に追従する透明オーバーレイ)
  function ensureNtHot() {
    const holder = $('#rankgenStage3d');
    if (!holder || document.getElementById('rgNtHot')) return;
    const hot = document.createElement('div');
    hot.id = 'rgNtHot';
    holder.appendChild(hot);
  }

  function updateNtHotRect() {
    const holder = $('#rankgenStage3d');
    const hot = document.getElementById('rgNtHot');
    const canvas = holder && holder.querySelector('canvas');
    if (!holder || !hot) return;
    if (!canvas || !preview || !preview.nametagScreenRect) { hot.style.display = 'none'; return; }
    const f = preview.nametagScreenRect();
    if (!f || !isFinite(f.x) || !isFinite(f.w) || f.w <= 0) { hot.style.display = 'none'; return; }
    if (!canvas.offsetWidth || !canvas.offsetHeight) { hot.style.display = 'none'; return; }
    // ゲーム画面は .EverythingMenuContainer が transform: scale(--rgZoom) で縮小されるため、
    // getBoundingClientRect (スケール後の値) をそのまま style に入れると座標系がずれて
    // ハイライトがズレる。offsetLeft/Top/Width/Height は常にレイアウト (未スケール) の値なので
    // ホルダー内のローカル座標としてそのまま使える。
    const cw = canvas.offsetWidth, ch = canvas.offsetHeight;
    let ox = 0, oy = 0, cur = canvas;
    while (cur && cur !== holder) { ox += cur.offsetLeft || 0; oy += cur.offsetTop || 0; cur = cur.offsetParent; }
    if (cur !== holder) { hot.style.display = 'none'; return; }   // offsetParent が holder に届かない
    const PAD_X = 8, PAD_Y = 6;
    hot.style.display = 'block';
    hot.style.left = Math.max(0, ox + f.x * cw - PAD_X) + 'px';
    hot.style.top = Math.max(0, oy + f.y * ch - PAD_Y) + 'px';
    hot.style.width = Math.max(4, f.w * cw + PAD_X * 2) + 'px';
    hot.style.height = Math.max(4, f.h * ch + PAD_Y * 2) + 'px';
  }

  // ---- 詳細ページの細かい部品 → データ特定 (特典タイル / 特典グループ / 特典行) ----
  // #rankgenTiles 内の何番目の特典タイルか
  function tileIndexOf(el) {
    const tile = el && el.closest ? el.closest('#rankgenTiles > .HyperRankPerkTile') : null;
    if (!tile || !tile.parentElement) return -1;
    const sibs = Array.from(tile.parentElement.children).filter(c => c.classList.contains('HyperRankPerkTile'));
    return sibs.indexOf(tile);
  }
  // 特典行 → { g, i, group, item } (セクション内の位置)
  function benefitLocOf(el) {
    const li = el && el.closest ? el.closest('.HyperRankGameBenefit') : null;
    const sec = li ? li.closest('.HyperRankGameBenefitGroup') : null;
    if (!sec || !sec.parentElement) return null;
    const groups = Array.from(sec.parentElement.children).filter(c => c.classList.contains('HyperRankGameBenefitGroup'));
    const g = groups.indexOf(sec);
    const items = Array.from(sec.querySelectorAll(':scope > ul > li'));
    const i = items.indexOf(li);
    const rank = activeRank();
    if (!rank || !rank.groups[g]) return null;
    return { g, i, group: rank.groups[g], item: rank.groups[g].items[i] || null };
  }
  // セクション → グループ番号
  function benefitGroupIndexOf(el) {
    const sec = el && el.closest ? el.closest('.HyperRankGameBenefitGroup') : null;
    if (!sec || !sec.parentElement) return -1;
    return Array.from(sec.parentElement.children).filter(c => c.classList.contains('HyperRankGameBenefitGroup')).indexOf(sec);
  }

  const EDIT_REGIONS = [
    // 上部メニュータブ (Settings / Player / Social / Block Pass / Achievements / Store)
    // タブ本体 → タブ名エディタ。絵文字は絵文字行へ (BPタブのみ)
    { id: 'navTabEmoji', sel: '.EverythingMenuTab[data-rg-tab="blockpass"] .rgTabEmoji', label: 'BPタブの絵文字', tab: ['store', 'tabTitles'], focus: '#rgTabBpEmoji' },
    { id: 'navTab', sel: '.EverythingMenuTab[data-rg-tab]', label: '上部タブの名前', tab: ['store', 'tabTitles'] },
    // Store 詳細ページ
    { id: 'title', sel: '#rankgenTitleBox', label: 'ランク名', tab: ['store', 'basic'], focus: '#rgTitle' },
    { id: 'subscribe', sel: '#rankgenSubscribe', label: 'サブスク文言', tab: ['store', 'basic'], focus: '#rgSubscribe' },
    { id: 'buy', sel: '.StoreDetailView .StoreCtaLabelFirst', label: '購入ボタン', tab: ['store', 'basic'], focus: '#rgBuyLabel' },
    { id: 'wallet', sel: '#rankgenWallet', label: 'ウォレット', tab: ['store', 'basic'], focus: '#rgWallet' },
    // ストアトップのランクタイルの中身も部品単位で判定 (タイル本体より先に)
    // タイル内のキャラプレビュー → スキン編集 / その他パーツ → 基本タブの各入力へ
    { id: 'tileStage', sel: '[data-ranktile] .HyperRankStage', label: 'スキン / コスメ (タイル)', tab: ['store', 'skin'] },
    { id: 'tileSaveBadge', sel: '[data-ranktile] .StoreSubscribeSave', label: '割引バッジ (タイル)', tab: ['store', 'basic'], focus: '#rgSave' },
    { id: 'tileSubscribe', sel: '[data-ranktile] .StoreSubscribe', label: 'サブスク (タイル)', tab: ['store', 'basic'], focus: '#rgSubscribe' },
    { id: 'tileBuy', sel: '[data-ranktile] .StoreCtaLabelFirst', label: '購入ボタン (タイル)', tab: ['store', 'basic'], focus: '#rgBuyPrice' },
    { id: 'tileTitleText', sel: '[data-ranktile] .StoreTileTitle', label: 'ランク名 (タイル)', tab: ['store', 'basic'], focus: '#rgTitle' },
    // ランクタイル内の特典リスト (Colourful names / Unlock capes 等) は
    // タイル本体より先に判定 → 特典タブの「タイル特典リスト」エディタへ
    { id: 'rankPerks', sel: '[data-ranktile] .HyperRankTilePerks', label: 'タイル特典リスト', tab: ['store', 'tilePerks'], focus: '#rgTilePerks' },
    // ランクタイル (ストアトップ) 全体
    { id: 'ranktile', sel: '[data-ranktile]', label: 'ランクタイル', tab: ['store', 'ranks'] },
    // ネームタグ実位置のホット領域 (ランク/名前の編集) — ステージより先に判定
    { id: 'ntHot', sel: '#rgNtHot', label: 'ネームタグ / ランク', tab: ['store', 'nametag'], focus: '#rgNametag' },
    { id: 'stage', sel: '.HyperRankStageLive, #rankgenStage3d', label: 'スキン / コスメ', tab: ['store', 'skin'] },
    // ゲーム特典は細かい部品から判定 (行の各部 → 行 → グループ見出し → グループ → エリア全体)
    { id: 'benefitRowIcon', sel: '#rankgenBenefitGroups .HyperRankGameBenefit .HyperRankPerkIcon', label: '特典行のアイコン', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefitRowText', sel: '#rankgenBenefitGroups .HyperRankGameBenefit .HyperRankGameBenefitText', label: '特典行のテキスト', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefitRowFree', sel: '#rankgenBenefitGroups .HyperRankGameBenefit .HyperRankGameBenefitFree', label: '特典行のFree値', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefitRowHyper', sel: '#rankgenBenefitGroups .HyperRankGameBenefit .HyperRankGameBenefitHyper', label: '特典行のランク値', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefitRow', sel: '#rankgenBenefitGroups .HyperRankGameBenefit', label: '特典行', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefitGroupTitle', sel: '#rankgenBenefitGroups .HyperRankGameBenefitGroupTitle', label: 'グループ見出し', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefitGroup', sel: '#rankgenBenefitGroups .HyperRankGameBenefitGroup', label: '特典グループ', tab: ['store', 'benefits'], focus: '#rgGroups' },
    { id: 'benefits', sel: '#rankgenBenefitGroups', label: 'ゲーム特典', tab: ['store', 'benefits'], focus: '#rgGroups' },
    // #rankgenTiles は display:contents (箱なし) だと offsetParent 判定から外れるため
    // 実体のあるタイル要素 (.HyperRankPerkTile) を直接対象にする
    // 特典タイル (Colourful names 等) もタイル 1 個 / アイコン / テキスト単位で判定
    { id: 'tileIcon', sel: '#rankgenTiles > .HyperRankPerkTile > .HyperRankPerkIcon', label: 'タイルのアイコン', tab: ['store', 'tiles'], focus: '#rgTilesEdit' },
    { id: 'tileText', sel: '#rankgenTiles > .HyperRankPerkTile > .HyperRankPerkText', label: 'タイルのテキスト', tab: ['store', 'tiles'], focus: '#rgTilesEdit' },
    { id: 'tileUnit', sel: '#rankgenTiles > .HyperRankPerkTile', label: '特典タイル', tab: ['store', 'tiles'], focus: '#rgTilesEdit' },
    { id: 'tiles', sel: '#rankgenTiles > *', label: '特典タイル', tab: ['store', 'tiles'], focus: '#rgTilesEdit' },
    // Block Pass 紹介タイルの中身は 1 個ずつ判定 (タイル全体より先にヒットさせる)
    { id: 'bpTeaserTitle', sel: '#rankgenBpTitle', label: 'Block Pass 紹介タイトル', tab: ['store', 'bpTeaser'], focus: '#rgBpTitle' },
    { id: 'bpTeaserSub', sel: '#rankgenBpSub', label: 'Block Pass 紹介期間', tab: ['store', 'bpTeaser'], focus: '#rgBpSub' },
    { id: 'bpReward', sel: '#rankgenBpRewards > .SeasonPassRewardTile', label: 'Block Pass 紹介報酬', tab: ['store', 'bpTeaser'], focus: '#rgBpEdit' },
    { id: 'bpMore', sel: '#rankgenBpMore', label: '+N 表示', tab: ['store', 'bpTeaser'], focus: '#rgBpMore' },
    { id: 'bpFact', sel: '#rankgenBpFacts > li', label: '注記', tab: ['store', 'bpTeaser'], focus: '#rgFactsEdit' },
    { id: 'bpteaser', sel: '.HyperRankBattlePassPerk', label: 'Block Pass 紹介タイル', tab: ['store', 'bpTeaser'], focus: '#rgBpTitle' },
    { id: 'bpfeat', sel: '#rankgenBpRewards', label: 'Block Pass 紹介報酬', tab: ['store', 'bpTeaser'], focus: '#rgBpTitle' },
    // ストアトップ
    { id: 'promo', sel: '#rankgenBanner', label: 'プロモバナー', tab: ['blockpass', 'bpPromo'] },
    // Block Pass 画面 — ヘッダーの細かい部品から判定
    { id: 'bpTitle', sel: '.SeasonPassHeaderTitle', label: 'Block Pass タイトル', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHTitle' },
    { id: 'bpTierBadge', sel: '.SeasonPassHeaderTierBadge', label: 'ティア', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHTier' },
    { id: 'bpBarText', sel: '.SeasonPassHeaderBarText', label: 'XP表示', tab: ['blockpass', 'bpProgress'], focus: '#rgBpXpText' },
    { id: 'bpBar', sel: '.SeasonPassHeaderBar', label: 'XP / 進捗バー', tab: ['blockpass', 'bpProgress'], focus: '#rgBpXpRange' },
    { id: 'bpNextTier', sel: '.SeasonPassHeaderNextTier', label: '次のティア', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHTier' },
    { id: 'bpTime', sel: '.SeasonPassHeaderTimeLeft', label: '残り時間', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHTime' },
    { id: 'bpHint', sel: '.SeasonPassHeaderHint', label: 'ヒント', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHHint' },
    { id: 'bpGuest', sel: '.SeasonPassHeaderGuest', label: 'ゲスト注記', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHGuest' },
    { id: 'bpFoot', sel: '.SeasonPassHeaderFootnotes', label: 'ヒント / 注記', tab: ['blockpass', 'bpProgress'], focus: '#rgBpHHint' },
    // チケットの中の名前部分を先に判定 (チケット全体より先)
    { id: 'bpTicketNameH', sel: '.SeasonPassTicket-hyper .SeasonPassTicketName', label: 'Hyperチケット名', tab: ['blockpass', 'bpTickets'], focus: '#rgBpTkHyper' },
    { id: 'bpTicketNameF', sel: '.SeasonPassTicket-free .SeasonPassTicketName', label: 'Freeチケット名', tab: ['blockpass', 'bpTickets'], focus: '#rgBpTkFree' },
    { id: 'bpTicketH', sel: '.SeasonPassTicket-hyper', label: 'Hyper チケット', tab: ['blockpass', 'bpTickets'], focus: '#rgBpTkHyper' },
    { id: 'bpTicketF', sel: '.SeasonPassTicket-free', label: 'Free チケット', tab: ['blockpass', 'bpTickets'], focus: '#rgBpTkFree' },
    // ティアトラック — 報酬 1 個 / ティア番号を列全体より先に判定
    { id: 'bpRewardTile', sel: '.SeasonPassTrackScroller .SeasonPassRewardTile', label: 'ティア報酬 (1個)', tab: ['blockpass', 'bpRewards'] },
    { id: 'bpTierNode', sel: '.SeasonPassTrackScroller .SeasonPassTierNode', label: 'ティア番号', tab: ['blockpass', 'bpRewards'] },
    { id: 'bpTier', sel: '.SeasonPassTrackColumn', label: 'ティア報酬', tab: ['blockpass', 'bpRewards'] },
    { id: 'bpUnlock', sel: '.SeasonPassTrackUnlockAll', label: 'まとめて解放', tab: ['blockpass', 'bpTickets'], focus: '#rgBpUnlock' },
    { id: 'bpUpsell', sel: '.SeasonPassHyperUpsell, .SeasonPassScreenActions', label: 'Get HyperRank ボタン', tab: ['blockpass', 'bpTickets'], focus: '#rgBpUpsell' },
    { id: 'bgGrad', sel: '.Store.StoreDetailView .StoreHyperRankDetail', label: '背景グラデ (ランク)', tab: ['store', 'ranks'] }
  ];

  function regionFor(target, x, y) {
    for (const def of EDIT_REGIONS) {
      // ネームタグのホット領域は pointer-events:none (3Dドラッグを妨げない) ため
      // DOM ヒットにならない → 座標で幾何判定する (クリック/ホバー両対応)
      if (def.id === 'ntHot') {
        const hot = document.getElementById('rgNtHot');
        if (hot && typeof x === 'number' && isFinite(x) && isFinite(y)) {
          const r = hot.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
            return { el: hot, def };
          }
        }
        continue;
      }
      const el = target.closest ? target.closest(def.sel) : null;
      // offsetParent は display:none と position:fixed / display:contents (箱なし)
      // の区別がつかないため、箱の有無は getClientRects でも確認する
      if (el && (el.offsetParent !== null || el.getClientRects().length > 0)) return { el, def };
    }
    return null;
  }

  // クリック / コンテキストメニューの「編集」で左パネルの該当項目を開く
  function openRegionEditor(hit) {
    if (!hit) return;
    if (hit.def.id === 'navTab' || hit.def.id === 'navTabEmoji') {
      // 上部メニュータブ → タブ名エディタ (ゲーム画面はタブ自身の遷移に任せて変えない)
      const tab = hit.el.closest ? hit.el.closest('.EverythingMenuTab') : null;
      const key = tab ? tab.dataset.rgTab : '';
      const focusMap = {
        settings: '#rgTabSettings', player: '#rgTabPlayer', social: '#rgTabSocial',
        blockpass: '#rgTabBlockpass', achievements: '#rgTabAchievements', store: '#rgTabStore'
      };
      const focus = hit.def.id === 'navTabEmoji' ? '#rgTabBpEmoji' : (focusMap[key] || '#rgTabSettings');
      openPanelTab('store', 'tabTitles', focus, { soft: true });
      return;
    }
    if (hit.def.id === 'rankPerks') {
      // タイル特典リスト → 対象ランクを選択して特典タブのリストエディタへ
      const tile = hit.el.closest('[data-ranktile]');
      const idx = tile ? +tile.dataset.ranktile : NaN;
      if (isFinite(idx)) {
        state.activeRank = idx;
        renderTilePerksEdit();
      }
      openPanelTab('store', 'tilePerks', '#rgTilePerks');
      return;
    }
    if (hit.def.id === 'tileTitleText' || hit.def.id === 'tileSubscribe' ||
        hit.def.id === 'tileSaveBadge' || hit.def.id === 'tileBuy') {
      // タイル内の部品 → そのランクを選択して基本タブの対応入力へ
      const tile = hit.el.closest('[data-ranktile]');
      const idx = tile ? +tile.dataset.ranktile : NaN;
      if (isFinite(idx) && state.ranks[idx]) state.activeRank = idx;
      const focusSel = { tileTitleText: '#rgTitle', tileSubscribe: '#rgSubscribe', tileSaveBadge: '#rgSave', tileBuy: '#rgBuyPrice' }[hit.def.id];
      openPanelTab('store', 'basic', focusSel, { soft: true });
      return;
    }
    if (hit.def.id === 'tileStage') {
      // タイル内のキャラプレビュー → スキン編集 (画面はタイル自身の遷移に任せる)
      openPanelTab('store', 'skin', null, { soft: true });
      return;
    }
    if (hit.def.id === 'ranktile') {
      // タイルのクリックは詳細ページを開く挙動を優先し、パネルはランク一覧へ
      openPanelTab('store', 'ranks');
      return;
    }
    if (hit.def.id === 'bpTier' || hit.def.id === 'bpTierNode' || hit.def.id === 'bpRewardTile') {
      // ティア列 / ティア番号 / 報酬 1 個 → そのティアを選択して報酬エディタへ。
      // 報酬 1 個の場合は Hyper 枠 / Free 枠 も判定して該当の編集欄へフォーカス
      const col = hit.el.closest ? hit.el.closest('.SeasonPassTrackColumn') : null;
      const tier = col ? (+col.dataset.tier || 1) : 1;
      bpEditTier = Math.min(Math.max(0, tier - 1), state.bp.columns.length - 1);
      let focusSel = '#rgBpTierSel';
      if (hit.def.id === 'bpRewardTile') {
        const slot = hit.el.closest('.SeasonPassTrackSlot');
        focusSel = (slot && slot.classList.contains('SeasonPassTrackSlot-free'))
          ? '#rgBpRType-f' : '#rgBpRType-h';
      }
      openPanelTab('blockpass', 'bpRewards', focusSel);
      renderBpRewardEditor();
      const sel = $('#rgBpTierSel');
      if (sel) sel.value = String(bpEditTier);
      return;
    }
    if (hit.def.id === 'bpReward') {
      // 紹介報酬 1 個 → その報酬の行を開いてハイライト
      const host = $('#rankgenBpRewards');
      const tiles = host ? Array.from(host.children).filter(c => c.classList.contains('SeasonPassRewardTile')) : [];
      const i = tiles.indexOf(hit.el);
      openPanelTab('store', 'bpTeaser', i >= 0 ? '#rgBpEdit .rgItem[data-rsdup="bpReward:' + i + '"]' : '#rgBpEdit');
      return;
    }
    if (hit.def.id === 'bpFact') {
      // 注記 1 個 → その注記の行を開いてハイライト
      const host = $('#rankgenBpFacts');
      const lis = host ? Array.from(host.children) : [];
      const i = lis.indexOf(hit.el);
      openPanelTab('store', 'bpTeaser', i >= 0 ? '#rgFactsEdit .rgItem[data-rsdup="fact:' + i + '"]' : '#rgFactsEdit');
      return;
    }
    if (hit.def.id === 'tileIcon' || hit.def.id === 'tileText' || hit.def.id === 'tileUnit') {
      // 特典タイル 1 個 → そのタイルの行を開いてハイライト
      const i = tileIndexOf(hit.el);
      openPanelTab('store', 'tiles', i >= 0 ? '#rgTilesEdit .rgItem[data-rsdup="tile:' + i + '"]' : '#rgTilesEdit');
      return;
    }
    if (hit.def.id === 'benefitRowIcon' || hit.def.id === 'benefitRowText' ||
        hit.def.id === 'benefitRowFree' || hit.def.id === 'benefitRowHyper' ||
        hit.def.id === 'benefitRow') {
      // 特典行 1 個 → その行を開いてハイライト
      const loc = benefitLocOf(hit.el);
      if (loc && loc.item) {
        openPanelTab('store', 'benefits', '#rgGroups .rgItem[data-rsdup="groupItem:' + loc.g + ':' + loc.i + '"]');
        return;
      }
    }
    if (hit.def.id === 'benefitGroupTitle' || hit.def.id === 'benefitGroup') {
      // 特典グループ 1 個 → そのグループの行を開いてハイライト
      const g = benefitGroupIndexOf(hit.el);
      if (g >= 0) {
        openPanelTab('store', 'benefits', '#rgGroups .rgGroup[data-rsdup="group:' + g + '"]');
        return;
      }
    }
    openPanelTab(hit.def.tab[0], hit.def.tab[1], hit.def.focus);
  }

  // ---- ゲーム画面上の複製対象 (ドラッグ並べ替えと同じ領域) ----
  const GAME_DUP_TARGETS = [
    { sel: '#rankgenTiles > .HyperRankPerkTile', spec: i => 'tile:' + i, label: () => t('特典タイル') },
    { sel: '#rankgenRankTiles > [data-ranktile]', spec: i => 'rank:' + i, label: () => t('ランクタイル') },
    // 特典行 1 個 (グループ全体より先に判定)
    { sel: '#rankgenBenefitGroups .HyperRankGameBenefit', spec: (i, el) => 'groupItem:' + benefitGroupIndexOf(el) + ':' + i, label: () => t('特典行') },
    { sel: '#rankgenBenefitGroups > .HyperRankGameBenefitGroup', spec: i => 'group:' + i, label: () => t('特典グループ') },
    { sel: '#rankgenBpRewards > .SeasonPassRewardTile', spec: i => 'bpReward:' + i, label: () => t('Block Pass 紹介報酬') },
    { sel: '.SeasonPassTrackScroller .SeasonPassTrackColumn', spec: i => 'bpTier:' + i, label: () => t('ティア報酬') }
  ];
  function gameDupSpecFor(target, x, y) {
    if (!target || !target.closest) return null;
    for (const d of GAME_DUP_TARGETS) {
      const el = target.closest(d.sel);
      if (!el || !el.parentElement) continue;
      const sibs = Array.from(el.parentElement.children).filter(c => c.matches(d.sel));
      const i = sibs.indexOf(el);
      if (i < 0) continue;
      return { spec: d.spec(i, el), label: d.label() };
    }
    // ネームタグ上 → 選択中のネームタグランク
    const hot = document.getElementById('rgNtHot');
    if (hot && state && state.ntRanks && state.ntRanks.length) {
      const r = hot.getBoundingClientRect();
      if (r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return { spec: 'ntRank:' + Math.max(0, state.ntSel || 0), label: t('ネームタグのランク') };
      }
    }
    return null;
  }

  // ---- 右クリック コンテキストメニュー (本家の選択メニューと同じ見た目) ----
  function closeRgCMenu() {
    const m = document.getElementById('rgCMenu');
    if (m) m.remove();
    document.removeEventListener('pointerdown', rgCmOutside, true);
    document.removeEventListener('keydown', rgCmEscKey, true);
    window.removeEventListener('blur', rgCmOnResize);
    window.removeEventListener('resize', rgCmOnResize);
  }
  function rgCmOutside(e) {
    if (!e.target.closest || !e.target.closest('#rgCMenu')) closeRgCMenu();
  }
  function rgCmEscKey(e) { if (e.key === 'Escape') closeRgCMenu(); }
  function rgCmOnResize() { closeRgCMenu(); }
  function openRgCMenu(x, y, items) {
    closeRgCMenu();
    const m = document.createElement('div');
    m.id = 'rgCMenu';
    m.setAttribute('role', 'menu');
    m.innerHTML = items.map((it, i) =>
      `<button type="button" class="rgCmItem" role="menuitem" data-i="${i}">` +
      (it.icon ? `<span class="rgCmIco">${svgIcon(it.icon)}</span>` : '') +
      `<span class="rgCmTxt">${esc(it.label)}</span></button>`
    ).join('');
    document.body.appendChild(m);
    const mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(x, window.innerWidth - mw - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, window.innerHeight - mh - 8)) + 'px';
    m.addEventListener('click', (e) => {
      const btn = e.target.closest('.rgCmItem');
      if (!btn) return;
      const it = items[+btn.dataset.i];
      closeRgCMenu();
      if (it && it.act) it.act();
    });
    // 開いた直後の同一回線操作では即閉じないよう、リスナー登録は次のフレーム以降に
    const arm = () => {
      document.addEventListener('pointerdown', rgCmOutside, true);
      document.addEventListener('keydown', rgCmEscKey, true);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(arm);
    else setTimeout(arm, 0);
    window.addEventListener('blur', rgCmOnResize, { once: true });
    window.addEventListener('resize', rgCmOnResize, { once: true });
  }

  function showRegionOverlay(el, label) {
    let ov = document.getElementById('rgRegionOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'rgRegionOverlay';
      ov.innerHTML = '<span class="rgRegionLabel"></span>';
      document.body.appendChild(ov);
    }
    ov._target = el;   // スクロール / 再描画後に追従させるため対象を覚えておく
    const r = el.getBoundingClientRect();
    ov.style.display = 'block';
    ov.style.left = (r.left - 3) + 'px';
    ov.style.top = (r.top - 3) + 'px';
    ov.style.width = (r.width + 6) + 'px';
    ov.style.height = (r.height + 6) + 'px';
    const lbl = $('.rgRegionLabel', ov);
    if (lbl) lbl.textContent = label;
  }

  // ハイライト枠を対象要素の今の位置に合わせ直す。
  // 対象が DOM から取り外された (画面切替 / 再描画で) 場合は枠を消す。
  function syncRegionOverlay() {
    const ov = document.getElementById('rgRegionOverlay');
    if (!ov || ov.style.display === 'none') return;
    const el = ov._target;
    if (!el || !el.isConnected || el.getClientRects().length === 0) { hideRegionOverlay(); return; }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) { hideRegionOverlay(); return; }
    ov.style.left = (r.left - 3) + 'px';
    ov.style.top = (r.top - 3) + 'px';
    ov.style.width = (r.width + 6) + 'px';
    ov.style.height = (r.height + 6) + 'px';
  }

  function hideRegionOverlay() {
    const ov = document.getElementById('rgRegionOverlay');
    if (ov) { ov.style.display = 'none'; ov._target = null; }
  }

  function openPanelTab(top, sub, focusSel, opts) {
    syncPanelTop(top);
    const pagesEl = $('.rgPages[data-top-page="' + top + '"]');
    if (!pagesEl) return;
    const btn = $$('.rgTab', pagesEl).find(b => b.dataset.tab === sub);
    if (btn) btn.click();
    const panel = $('#rankgenPanel');
    if (panel) panel._curSub = sub;
    // soft = ゲーム画面は切替えずパネルだけ開く (上部タブの名前編集など
    // タブ自身のクリックで画面遷移が起こる場合は画面を奪わない)
    if (!(opts && opts.soft)) {
      if (top === 'store' && state.screen !== 'store') setScreen('store', { keepPanel: true });
      if (top === 'blockpass' && state.screen !== 'blockpass') setScreen('blockpass', { keepPanel: true });
    }
    // モバイル: ゲーム画面の要素を編集しようとしたら下シートを開く
    // (縦持ち <=700px に加え、横持ちスマホ (高さ<=430・タッチ) もシートモード)
    if (window.matchMedia && window.matchMedia(
      '(max-width: 700px), (orientation: landscape) and (max-height: 430px) and (pointer: coarse)'
    ).matches) {
      document.documentElement.classList.add('rgSheetOpen');
    }
    if (focusSel) {
      setTimeout(() => {
        let el = $(focusSel);
        if (!el) return;
        // カスタムセレクト (ネイティブ select は非表示) の場合は
        // 表示用の顔ボタン (.rgRSFace) を代わりにハイライト/フォーカスする
        if (el.tagName === 'SELECT' && el.offsetParent === null) {
          const wrap = el.closest('.rgRSWrap');
          const face = wrap ? $('.rgRSFace', wrap) : null;
          if (face) el = face;
        }
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.classList.add('rgFocusFlash');
        el.addEventListener('animationend', () => el.classList.remove('rgFocusFlash'), { once: true });
        try { el.focus({ preventScroll: true }); } catch (e) { /* range/select は無視 */ }
      }, 60);
    }
  }

  function initEditorChrome() {
    let downPos = null;
    document.addEventListener('pointerdown', e => { downPos = { x: e.clientX, y: e.clientY }; }, true);

    // ---- ハイライト枠の追従 (スクロール / リサイズ / 再描画で取り残されない) ----
    // capture で拾うので内部スクローラー (Block Pass のトラック横スクロール等) にも対応
    window.addEventListener('scroll', () => syncRegionOverlay(), { capture: true, passive: true });
    window.addEventListener('resize', () => syncRegionOverlay());
    // ゲーム画面の再描画 (画面切替 / タイル再構築) で対象要素が入れ替わったら枠を追従 or 消す
    const rgCont = document.querySelector('.EverythingMenuContainer');
    if (rgCont && typeof MutationObserver === 'function') {
      new MutationObserver(() => syncRegionOverlay())
        .observe(rgCont, { childList: true, subtree: true });
    }
    // 編集モードを OFF にした瞬間にも確実に枠を消す (マウスを動かすまで残るのを防ぐ)
    const modeChk = $('#rgEditMode');
    if (modeChk) modeChk.addEventListener('change', () => { if (!modeChk.checked) hideRegionOverlay(); });

    // ホバーでハイライト
    document.addEventListener('mousemove', (e) => {
      const modeEl = $('#rgEditMode');
      if (!modeEl || !modeEl.checked) { hideRegionOverlay(); return; }
      if (e.target.closest('#rankgenPanel,#rgSaveDock,#rgRSMenu,#rgCMenu,.rgRegionOverlay')) { hideRegionOverlay(); return; }
      if (!e.target.closest('.EverythingMenuContainer')) { hideRegionOverlay(); return; }
      const hit = regionFor(e.target, e.clientX, e.clientY);
      if (hit) showRegionOverlay(hit.el, t(hit.def.label));
      else hideRegionOverlay();
    }, { passive: true });

    // クリックで左パネルの該当項目へ
    // (捕捉フェーズで先に判定: ランクタイル等はクリック自身が DOM を
    //  再構築するため、バブル時に要素が detach されて領域判定が失敗する)
    document.addEventListener('click', (e) => {
      const modeEl = $('#rgEditMode');
      if (!modeEl || !modeEl.checked) return;
      if (e.target.closest('#rankgenPanel,#rgSaveDock,#rgRSMenu,#rgCMenu')) return;
      const inGame = e.target.closest('.EverythingMenuContainer');
      if (!inGame) return;
      const hit = regionFor(e.target, e.clientX, e.clientY);
      if (!hit) return;
      // ドラッグ (3D回転など) の直後は無視
      if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      openRegionEditor(hit);
    }, true);

    // ---- 右クリック = 本家風コンテキストメニュー (編集 / 複製 / ランダム生成) ----
    // 旧「画像を保存」系の項目は保存ドック (右下) に集約済みのためここには置かない。
    document.addEventListener('contextmenu', (e) => {
      // ツール系UIの内側は標準メニュー (開いていればメニューを閉じるだけ)
      if (e.target.closest('#rgSaveDock,#rgRSMenu,#rgDialog,#rgCMenu,#rgPanelGrip')) { closeRgCMenu(); return; }
      // パネル内: 編集行 (data-rsdup) のみメニュー。行以外は標準メニュー
      if (e.target.closest('#rankgenPanel')) {
        const row = e.target.closest('[data-rsdup]');
        if (!row) { closeRgCMenu(); return; }
        e.preventDefault();
        openRgCMenu(e.clientX, e.clientY, [
          { icon: 'copy', label: fmtDup(t('この行')), act: () => dupPanelRow(row.dataset.rsdup) },
          { icon: 'dice', label: fmtRand(t('この行')), act: () => runScopedRandom({ kind: 'spec', spec: row.dataset.rsdup }) }
        ]);
        return;
      }
      if (!e.target.closest('.EverythingMenuContainer')) { closeRgCMenu(); return; }
      // ゲーム画面: 「編集」「複製」「ランダム」を状況に応じて並べる
      // ランダムはクリックした部分だけが対象 (未ヒットなら開いてるランク → 全体)
      const items = [];
      const hit = regionFor(e.target, e.clientX, e.clientY);
      if (hit) items.push({ icon: 'pen-to-square', label: fmtEdit(t(hit.def.label)), act: () => openRegionEditor(hit) });
      const dup = gameDupSpecFor(e.target, e.clientX, e.clientY);
      if (dup) items.push({ icon: 'copy', label: fmtDup(dup.label), act: () => dupPanelRow(dup.spec) });
      const rsc = randScopeFor(hit, dup);
      items.push({ icon: 'dice', label: fmtRand(rsc.label), act: () => runScopedRandom(rsc) });
      e.preventDefault();
      openRgCMenu(e.clientX, e.clientY, items);
    });

    // ゲーム画面のドラッグ並べ替え
    initGameDrag();

    // Ctrl+S → PNG保存 (レイアウトは画面幅から自動選択)
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        exportPng($('#rgSaveDock .rgDockMain'));
      }
    });

    // ============================= モバイル / タッチ操作 =============================
    // 下シート開閉 (シートのヘッダー行 or 専用ボタン)
    document.addEventListener('click', (e) => {
      const tgl = e.target.closest ? e.target.closest('#rgSheetTgl') : null;
      if (tgl) {
        document.documentElement.classList.toggle('rgSheetOpen');
        return;
      }
      // ヘッダー行の余白タップでも開閉 (ボタン類は除く)
      const head = e.target.closest ? e.target.closest('#rankgenPanel .rgHead') : null;
      if (head && !e.target.closest('button,input,a,label,select')) {
        document.documentElement.classList.toggle('rgSheetOpen');
      }
    });

    // タッチ長押し = 右クリック相当 (コンテキストメニューを開く)
    let lpTimer = null, lpTgt = null, lpXY = null, lpFired = false;
    document.addEventListener('touchstart', (e) => {
      const tc = e.touches[0];
      if (!tc || e.touches.length !== 1 ||
          (tc.target.closest && tc.target.closest('#rankgenPanel,#rgSaveDock,#rgRSMenu,#rgDialog,#rgCMenu,#rgToastHost'))) {
        clearTimeout(lpTimer); lpTimer = null; return;
      }
      lpTgt = tc.target; lpXY = { x: tc.clientX, y: tc.clientY }; lpFired = false;
      clearTimeout(lpTimer);
      lpTimer = setTimeout(() => {
        lpTimer = null; lpFired = true;
        const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: lpXY.x, clientY: lpXY.y, button: 2 });
        lpTgt.dispatchEvent(ev);
      }, 480);
    }, { passive: true, capture: true });
    document.addEventListener('touchmove', (e) => {
      if (!lpTimer || !lpXY) return;
      const tc = e.touches[0];
      if (!tc || Math.hypot(tc.clientX - lpXY.x, tc.clientY - lpXY.y) > 12) { clearTimeout(lpTimer); lpTimer = null; }
    }, { passive: true, capture: true });
    ['touchend', 'touchcancel'].forEach(tn => document.addEventListener(tn, () => {
      if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
    }, { passive: true, capture: true }));

    // 併発防止: 短時間に contextmenu が 2 回来たら 2 回目を無視
    let lastCtxAt = 0;
    document.addEventListener('contextmenu', (e) => {
      const now = Date.now();
      if (now - lastCtxAt < 350) { e.preventDefault(); e.stopPropagation(); return; }
      lastCtxAt = now;
    }, { capture: true });

    // タッチ: HTML5 D&D (ドラッグ並べ替え) が効かないためポインタ操作で代替
    // (.rgDrag ハンドル / ゲーム画面の並べ替え対象を擬似 dragstart/dragover/drop で駆動)
    (function initTouchDnd() {
      if (!window.PointerEvent) return;
      const fakeDT = () => ({
        dropEffect: 'move', effectAllowed: 'move', types: ['text/plain'],
        setData() {}, getData() { return ''; }, setDragImage() {}
      });
      const fireDnd = (type, x, y, target) => {
        const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
        Object.defineProperty(ev, 'dataTransfer', { value: fakeDT() });
        target.dispatchEvent(ev);
      };
      let t = null;   // { target, sx, sy, dragging }
      document.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch' || !e.target.closest) { t = null; return; }
        // パネル行のハンドル、または (編集モード時) ゲーム画面の並べ替え対象
        const handle = e.target.closest('.rgDrag');
        let target = handle;
        if (!target && editModeOn() && !e.target.closest('#rankgenPanel,#rgSaveDock,#rgRSMenu,#rgCMenu,#rgDialog')) {
          if (e.target.closest('.EverythingMenuContainer')) {
            for (const d of GAME_DRAGS) {
              const el = e.target.closest(d.sel);
              if (el && el.parentElement && Array.from(el.parentElement.children).some(c => c.matches(d.sel))) { target = el; break; }
            }
          }
        }
        t = target ? { target, sx: e.clientX, sy: e.clientY, dragging: false } : null;
      }, { capture: true });
      document.addEventListener('pointermove', (e) => {
        if (!t) return;
        if (!t.dragging) {
          if (Math.hypot(e.clientX - t.sx, e.clientY - t.sy) < 10) return;
          t.dragging = true;
          fireDnd('dragstart', t.sx, t.sy, t.target);
        }
        e.preventDefault();
        const el = document.elementFromPoint(e.clientX, e.clientY);
        fireDnd('dragover', e.clientX, e.clientY, el || t.target);
      }, { capture: false });
      const end = (e) => {
        if (!t) return;
        if (t.dragging) {
          const el = document.elementFromPoint(e.clientX, e.clientY);
          fireDnd('drop', e.clientX, e.clientY, el || t.target);
          fireDnd('dragend', e.clientX, e.clientY, t.target);
        }
        t = null;
      };
      document.addEventListener('pointerup', end);
      document.addEventListener('pointercancel', (e) => {
        if (t && t.dragging) fireDnd('dragend', e.clientX, e.clientY, t.target);
        t = null;
      });
    })();

    // 長押しでメニューを開いた直後のタップ相当クリックを無視
    const clickSwallow = (e) => {
      if (!lpFired) return;
      lpFired = false;
      if (e.target.closest && e.target.closest('#rgCMenu')) return;  // メニュー内はそのまま
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('click', clickSwallow, { capture: true });
  }

  // ============================= トースト / 保存ドック =============================
  // 本家 bloxd.io の右上通知 (NotificationToast) と同じDOM構造・スタイルを使う
  function showToast(msg, ok) {
    let host = document.getElementById('rgToastHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'rgToastHost';
      host.className = 'NotificationToasts NotificationToasts-page';
      document.body.appendChild(host);
    }
    // 多すぎる場合は古いものから消す (本家は右上にスタックする)
    while (host.children.length >= 3) host.firstElementChild.remove();
    const item = document.createElement('div');
    item.className = 'NotificationToast NotificationToastMessage' + (ok === false ? ' rgToastErr' : '');
    item.innerHTML =
      `<span class="NotificationToastIcon">${svgIcon(ok === false ? 'circle-xmark' : 'circle-check')}</span>` +
      `<span class="NotificationToastText"></span>` +
      `<span class="NotificationToastButtons"><span class="NotificationToastClose" role="button" tabindex="0" aria-label="Close">${svgIcon('xmark')}</span></span>`;
    item.querySelector('.NotificationToastText').textContent = msg;
    host.appendChild(item);
    const close = () => {
      if (!item.parentNode) return;
      clearTimeout(item._tm);
      item.classList.add('rgToastOut');
      setTimeout(() => item.remove(), 240);
    };
    item.querySelector('.NotificationToastClose').addEventListener('click', close);
    item._tm = setTimeout(close, 2800);
  }

  // ---------------- 確認ダイアログ (ブラウザ標準ダイアログの代わり) ----------------
  function rgDialog(opts) {
    opts = opts || {};
    return new Promise((res) => {
      closeRgDialog();
      const wrap = document.createElement('div');
      wrap.id = 'rgDialog';
      // 本家 NewButton (Blue/Gold) でボタンを構成
      wrap.innerHTML =
        `<div class="rgDialogBox">` +
        `<div class="rgDialogTitle">${esc(opts.title || t('確認'))}</div>` +
        `<div class="rgDialogBody">${opts.body || ''}</div>` +
        `<div class="rgDialogBtns">` +
        `<div class="NewButton BlueButton rgDialogCancel" role="button" tabindex="0"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">${esc(opts.cancel || t('キャンセル'))}</div></div>` +
        `<div class="NewButton GoldButton rgDialogOk" role="button" tabindex="0"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">${esc(opts.ok || 'OK')}</div></div>` +
        `</div></div>`;
      document.body.appendChild(wrap);
      const done = (v) => { closeRgDialog(); res(v); };
      wrap.addEventListener('click', (e) => { if (e.target === wrap) done(false); });
      wrap.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const b = e.target.closest('.rgDialogCancel,.rgDialogOk');
        if (!b) return;
        e.preventDefault();
        done(b.classList.contains('rgDialogOk'));
      });
      wrap.querySelector('.rgDialogCancel').addEventListener('click', () => done(false));
      wrap.querySelector('.rgDialogOk').addEventListener('click', () => done(true));
      document.addEventListener('keydown', function escKey(ev) {
        if (ev.key === 'Escape') { document.removeEventListener('keydown', escKey); done(false); }
      });
    });
  }
  function closeRgDialog() {
    const d = document.getElementById('rgDialog');
    if (d) d.remove();
  }

  // ---------------- レンジスライダーの塗り (--rgPct) ----------------
  function syncRangeFill(inp) {
    if (!inp || inp.type !== 'range') return;
    const min = parseFloat(inp.min) || 0;
    const max = parseFloat(inp.max);
    const v = parseFloat(inp.value);
    if (!(max > min)) { inp.style.setProperty('--rgPct', '0%'); return; }
    const pct = Math.max(0, Math.min(100, (v - min) / (max - min) * 100));
    inp.style.setProperty('--rgPct', pct.toFixed(1) + '%');
  }
  function syncAllRangeFills() {
    $$('#rankgenPanel input[type=range]').forEach(syncRangeFill);
  }

  // ---- 保存ドックの PC / モバイル タグ用アイコン ----
  const LAYOUT_SVG_PC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="1.5"></rect><path d="M9 21h6M12 17v4"></path></svg>';
  const LAYOUT_SVG_MOBILE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"></rect><path d="M10.5 18.5h3"></path></svg>';

  function buildSaveDock() {
    if (document.getElementById('rgSaveDock')) return;
    const dock = document.createElement('div');
    dock.id = 'rgSaveDock';
    // 本家 NewButton (GoldButton) をメインに、メニューは本家パネル風 (#303a59 / 枠線#0f0f0f / 角丸なし)
    // PC / モバイルはここで直接選べる (別ダイアログは使わない)
    const tagPc = '<span class="rgDockTag">' + LAYOUT_SVG_PC + 'PC</span>';
    const tagMb = '<span class="rgDockTag">' + LAYOUT_SVG_MOBILE + esc(t('モバイル')) + '</span>';
    dock.innerHTML =
      `<div class="rgDockMenu">` +
      `<div class="rgDockRow" role="button" tabindex="0" data-act="png" data-l="pc">${svgIcon('image')}<span>${t('画像を保存')}</span>${tagPc}</div>` +
      `<div class="rgDockRow" role="button" tabindex="0" data-act="png" data-l="mobile">${svgIcon('image')}<span>${t('画像を保存')}</span>${tagMb}</div>` +
      `<div class="rgDockRow" role="button" tabindex="0" data-act="copy" data-l="pc">${svgIcon('copy')}<span>${t('画像をコピー')}</span>${tagPc}</div>` +
      `<div class="rgDockRow" role="button" tabindex="0" data-act="copy" data-l="mobile">${svgIcon('copy')}<span>${t('画像をコピー')}</span>${tagMb}</div>` +
      `<div class="rgDockRow" role="button" tabindex="0" data-act="random">${svgIcon('dice')}<span>${t('ランダム生成')}</span></div>` +
      `<div class="rgDockRow" role="button" tabindex="0" data-act="reset">${svgIcon('rotate-left')}<span>${t('リセット')}</span></div>` +
      `</div>` +
      `<div class="NewButton GoldButton rgDockMain" role="button" tabindex="0" data-act="toggle" aria-expanded="false">` +
      `<div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div>` +
      `<div class="ButtonBody"><span class="rgDockLabel">${t('保存')}</span><span class="rgDockCaret">${svgIcon('caret-up')}</span></div>` +
      `</div>`;
    document.body.appendChild(dock);
    const setDockOpen = (open) => {
      dock.classList.toggle('open', open);
      const main = dock.querySelector('.rgDockMain');
      if (main) main.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    dock.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act !== 'toggle') setDockOpen(false);
      if (act === 'toggle') setDockOpen(!dock.classList.contains('open'));
      else if (act === 'png') exportPng(dock.querySelector('.rgDockMain'), btn.dataset.l);
      else if (act === 'copy') copyPng(btn.dataset.l);
      else if (act === 'random') randomButton();
      else if (act === 'reset') { const r = $('#rgReset'); if (r) r.click(); }
    });
    // 本家は div ロールボタンのため Enter/Space を自前処理
    dock.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      e.preventDefault();
      btn.click();
    });
    // メニュー外のクリックで閉じる
    setTimeout(() => {
      document.addEventListener('pointerdown', (e) => {
        if (!dock.classList.contains('open')) return;
        if (!e.target.closest('#rgSaveDock')) setDockOpen(false);
      });
    }, 0);
  }

  // ---------------- PNG 書き出し (レイアウト選択 + 全体キャプチャ) ----------------
  // 保存時にこのページ自体を指定ビューポートの iframe で開き直して丸ごと撮る:
  //   ・PC (1280px) / モバイル (390px 縦画面) のどちらの見た目でも撮れる
  //   ・スクロールせず全体が入る (内部スクロール領域を展開してからキャプチャ)
  //   ・html2canvas は内部 iframe に DOM を複製するため、相対パスの img が
  //     ドメイン直下に解決されて 404 になる (superGem アイコン等が白抜ける原因)。
  //     → 撮影前に src を絶対 URL 化して防ぐ。

  const SHOT_LAYOUTS = {
    pc:     { w: 1280, h: 720 },
    mobile: { w: 390,  h: 844 }
  };

  function absShotImgSrc(root) {
    // img.src プロパティは常に絶対 URL を返すため、属性側を見て相対表記だけ書き換える
    $$('img[src]', root).forEach(im => {
      const raw = im.getAttribute('src');
      if (!raw || /^(data:|blob:|https?:)/i.test(raw)) return;
      try {
        im.loading = 'eager';   // 遅延読み込み指定も解除して確実に読ませる
        im.src = new URL(raw, document.baseURI).href;
      } catch (e) { /* ignore */ }
    });
  }

  // インライン style の url(...) (背景画像など) も同様に絶対 URL 化
  // (html2canvas の内部クローンはベース URL がドメイン直下になり、相対パスが 404 になる)
  function absShotStyleUrls(root) {
    const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
    $$('[style]', root).forEach(el => {
      const st = el.style;
      if (!st) return;
      ['backgroundImage', 'background', 'maskImage'].forEach(prop => {
        const v = st.getPropertyValue(prop);
        if (!v || v.indexOf('url(') < 0) return;
        const nv = v.replace(re, (m, q, u) => {
          if (/^(data:|blob:|https?:)/i.test(u)) return m;
          try { return 'url(' + (q || '') + new URL(u, document.baseURI).href + (q || '') + ')'; } catch (e) { return m; }
        });
        if (nv !== v) st.setProperty(prop, nv);
      });
    });
  }

  function rafTwice() {
    return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  async function waitShotImages(root, timeoutMs) {
    const t0 = Date.now();
    for (;;) {
      const pend = $$('img', root).filter(im => !im.complete);
      if (!pend.length) return true;
      if (Date.now() - t0 > (timeoutMs || 9000)) return false;
      await new Promise(r => setTimeout(r, 120));
    }
  }

  function expandShotLayout(cont) {
    // ① あふれている縦スクロール領域をすべて展開 (全体が 1 枚に入るように)。
    //    詳細ページは展開順序が重要: 内側のスクローラ (.StoreSuperRankDetailBody 等) を
    //    伸ばすと、それを受けて外側 (overflow:hidden の StoreSuperRankDetail / 高さ100%
    //    の .Store) が新たにはみ出す → 変化がなくなるまで反復する。
    //    overflow:hidden は原則「装飾クリップ」(ボタン/宝石タイル/背景アート等) なので
    //    無条件には展開しない。展開済み要素を内側に持つ (＝展開が原因ではみ出した)
    //    ものに限り、切れ目の原因を取り除くため展開する。
    const expanded = new Set();
    for (let pass = 0; pass < 6; pass++) {
      let changed = 0;
      $$('*', cont).forEach(el => {
        const oy = getComputedStyle(el).overflowY;
        if (oy !== 'auto' && oy !== 'scroll' && oy !== 'hidden') return;
        if (el.scrollHeight <= el.clientHeight + 2) return;
        if (oy === 'hidden' && !Array.from(expanded).some(x => x !== el && el.contains(x))) return;
        el.style.setProperty('height', 'auto', 'important');
        el.style.setProperty('min-height', '0', 'important');
        el.style.setProperty('overflow', 'visible', 'important');
        if (!expanded.has(el)) { expanded.add(el); changed++; }
      });
      if (!changed) break;
    }
    // ② 外側の固定高チェーン (コンテナ/背景) も内容まで伸ばす
    [cont, $('.GameBackgroundScreen', cont), $('.EverythingMenu', cont), $('.EverythingMenuBody', cont)].forEach(el => {
      if (!el) return;
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('min-height', '100vh', 'important');
      if (getComputedStyle(el).position === 'fixed') el.style.setProperty('position', 'absolute', 'important');
    });
  }

  // iframe 内で実行: 撮影準備 (フォント/3D/画像を待って全体を展開し、寸法を返す)
  async function shotPrepare() {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { /* ignore */ }
    try { if (window.__rgPreviewReady) await window.__rgPreviewReady; } catch (e) { /* ignore */ }
    const cont = document.querySelector('.EverythingMenuContainer');
    if (!cont) throw new Error('game area not found');
    // 3D ステージのスナップショット (ランクタイルに貼る画像) を先に確定させる
    try { updateSnapshot(); } catch (e) { /* ignore */ }
    await new Promise(r => setTimeout(r, 80));
    absShotImgSrc(cont);
    absShotStyleUrls(cont);
    await waitShotImages(cont, 9000);
    expandShotLayout(cont);
    await rafTwice();
    const rect = cont.getBoundingClientRect();
    return {
      w: Math.ceil(Math.max(cont.scrollWidth, rect.width)),
      h: Math.ceil(Math.max(cont.scrollHeight, rect.height))
    };
  }

  // 保存用 iframe を立てて描画 → html2canvas (iframe 側の window で実行)
  // 注意: iframe を画面外に置くと rAF が絞られて html2canvas が白紙になるため、
  // 手前 (ビューポート内) に置き「生成中…」ベールで隠す方式。
  async function renderShotCanvas(layout, scaleHint) {
    // 撮影対象は今見ている画面 — 保存用 iframe は localStorage から状態を読むため、
    // 画面 (screen/storeView) を先に同期的に書き込んでおく (persistState は遅延するので直接書く)
    try { if (state) writeStateNow(); } catch (e) { /* ignore */ }
    const L = SHOT_LAYOUTS[layout] || SHOT_LAYOUTS.pc;
    const ifr = document.createElement('iframe');
    ifr.setAttribute('aria-hidden', 'true');
    ifr.tabIndex = -1;
    ifr.style.cssText = 'position:fixed;left:0;top:0;width:' + L.w + 'px;height:' + L.h + 'px;border:0;background:#22283b;z-index:999998;';
    ifr.src = location.pathname + '?rgShot=1';
    const veil = document.createElement('div');
    veil.id = 'rgShotVeil';
    veil.setAttribute('role', 'status');
    veil.innerHTML =
      '<div class="rgShotVeilInner"><div class="PreloadLoaderBox" style="font-size:4.5rem"><div class="PreloadLoaderRing"></div></div>' +
      '<small>' + esc(t('生成中...')) + '</small></div>';
    document.body.appendChild(ifr);
    document.body.appendChild(veil);
    const t0 = Date.now();
    try {
      while (!(ifr.contentWindow && ifr.contentWindow.__rgBooted)) {
        if (Date.now() - t0 > 45000) throw new Error(t('保存用ページの起動がタイムアウトしました'));
        await new Promise(r => setTimeout(r, 200));
      }
      const cw = ifr.contentWindow;
      // ストア描画 + 画像読み込み + 全体展開
      let dims = null;
      while (!dims) {
        try { dims = await cw.__rgShotPrepare(); }
        catch (e) {
          if (Date.now() - t0 > 60000) throw e;
          await new Promise(r => setTimeout(r, 300));
        }
      }
      const cont = ifr.contentDocument.querySelector('.EverythingMenuContainer');
      if (!cont) throw new Error('game area not found');
      // canvas サイズ上限 (特に iOS は ~16.7M px) に合わせてスケールを抑える
      let scale = scaleHint || 2;
      const MAX_PIX = 15.5e6;
      if (dims.w * dims.h * scale * scale > MAX_PIX) {
        scale = Math.max(1, Math.round(Math.sqrt(MAX_PIX / (dims.w * dims.h)) * 2) / 2);
      }
      const canvas = await cw.html2canvas(cont, {
        scale: scale,
        useCORS: true,
        backgroundColor: null,
        logging: false,
        width: dims.w,
        height: dims.h,
        windowWidth: dims.w,
        windowHeight: dims.h
      });
      // canvas は iframe 内で生成されるため、iframe を外すとビットマップが消える。
      // 親ドキュメント側へ先に書き写してから iframe を破棄する。
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height;
      out.getContext('2d').drawImage(canvas, 0, 0);
      return out;
    } finally {
      ifr.remove();
      veil.remove();
    }
  }

  function exportBaseName() {
    return state.screen === 'blockpass' ? 'blockpass' :
      (state.storeView === 'home' ? 'store' : (activeRank().title || 'rank'));
  }
  window.__rgRender = renderShotCanvas;   // デバッグ/テスト用フック (layout, scale)

  // レイアウト未指定時 (Ctrl+S 等) は画面の向き・幅から自動選択
  function defaultShotLayout() {
    return (window.innerWidth < 920 || window.innerHeight > window.innerWidth) ? 'mobile' : 'pc';
  }
  function resolveShotLayout(layout) {
    return (layout === 'pc' || layout === 'mobile') ? layout : defaultShotLayout();
  }

  async function exportPng(srcBtn, layout) {
    const lay = resolveShotLayout(layout);
    const btn = srcBtn || $('#rgSaveDock .rgDockMain');
    const doneText = btn ? t('保存') : t('画像を保存');
    runWithBusy(btn, t('生成中...'), async () => {
      const canvas = await renderShotCanvas(lay, 2);
      const blob = await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/png'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = String(exportBaseName()).replace(/[^\w-]+/g, '_') + '_' + (lay === 'mobile' ? 'mobile' : 'pc') + '_' + Date.now() + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast(t('PNG を保存しました'));
    }, doneText);
  }

  async function copyPng(layout) {
    const lay = resolveShotLayout(layout);
    showToast(t('生成中...'));
    try {
      const canvas = await renderShotCanvas(lay, 2);
      const blob = await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/png'));
      if (navigator.clipboard && window.ClipboardItem && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast(t('画像をクリップボードにコピーしました'));
      } else {
        // フォールバック: 一時キャンバスから execCommand (非対応ブラウザ用)
        throw new Error(t('このブラウザはクリップボード画像コピーに未対応です'));
      }
    } catch (e) {
      console.warn(e);
      showToast(t('コピーに失敗しました') + ' (' + (e && e.message ? e.message : e) + ')', false);
    }
  }

  async function runWithBusy(sel, busyText, fn, doneText) {
    const btn = typeof sel === 'string' ? $(sel) : sel;
    const label = btn ? $('.ButtonBody', btn) : null;
    // ドック本体はキャレットアイコンも中にいるため、ラベル部分だけ差し替える
    const lblSpan = label ? label.querySelector('.rgDockLabel') : null;
    if (btn) btn.classList.add('rgBusy');
    if (lblSpan) lblSpan.textContent = busyText;
    else if (label) label.textContent = busyText;
    try { await fn(); }
    catch (e) {
      console.error(e);
      showToast(t('保存に失敗しました') + ': ' + (e && e.message ? e.message : e), false);
    } finally {
      if (btn) btn.classList.remove('rgBusy');
      if (lblSpan) lblSpan.textContent = doneText || t('画像を保存');
      else if (label) label.textContent = doneText || t('画像を保存');
    }
  }

  // ============================= パレット =============================
  const PRESETS = {
    default: {},
    purple: { grad1: '#5a1e9f', grad2: '#a04df0', grad3: '#7a2fd7', hyper: '#d98fff', title: '#d98fff', border: '#c47df5' },
    red: { grad1: '#9f1e2e', grad2: '#f05a4d', grad3: '#d72f3f', hyper: '#ff9c8f', title: '#ff9c8f', border: '#f77f73' },
    green: { grad1: '#1e7f3f', grad2: '#4df07d', grad3: '#2fd75f', hyper: '#8fff9e', title: '#8fff9e', border: '#6df591' },
    gold: { grad1: '#8f6a1e', grad2: '#f0c44d', grad3: '#d7a52f', hyper: '#ffd700', title: '#ffd700', border: '#f7d76e' },
    pink: { grad1: '#9f1e6e', grad2: '#f04da4', grad3: '#d72f8f', hyper: '#ff9cd9', title: '#ff9cd9', border: '#f773bd' }
  };

  document.addEventListener('DOMContentLoaded', boot);
})();
