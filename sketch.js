import * as THREE from 'three'; // 匯入 Three.js 模組以建立其他線上玩家標記
import { SceneManager } from './scene.js'; // 匯入原本的 3D 場景管理器

const SERVER_URL = 'https://cfchen58.synology.me:3443'; // 老師全班共用多人伺服器網址

let viewSize = 26; // 初始縮放大小
let sceneManager; // 3D 場景管理器實例
let isLeftDragging = false; // 左鍵拖曳旗標
let dragMovedDistance = 0; // 拖曳總位移
let lastMouseX = 0; // 上一次滑鼠 X 座標
let labelHitboxes = []; // 白色膠囊標籤點擊區陣列

// 多人連線狀態（完全透過 MP 介面操作）
let myNickname = '快樂小玩家'; // 玩家暱稱（最多 12 字）
let myCharacterId = 0; // 玩家角色編號
let isConnectedMP = false; // 是否已呼叫 MP.connect 連線
let lastSentMoveTime = 0; // 上一次送出 MP.move 的時間戳記
let lastSentPos = { x: null, z: null, rotation: null }; // 上一次送出的位置與面向

// 角色外觀自訂狀態
let customShirtHex = '#EF4444'; // 上衣顏色預設紅色
let customHairHex = '#2B211E'; // 頭髮顏色預設深棕色
let customHasHat = true; // 是否戴帽子
let customHasBackpack = true; // 是否背背包
let customHasPet = true; // 是否帶著寵物

// 集章、答題與聊天狀態
let correctCount = 0; // 目前答對題數（0 ~ 6）
let firstTryCorrectCount = 0; // 第一次就答對題數（0 ~ 6）
let completedLocal = false; // 本機是否已達成六題全對
let statusNotice = ''; // 頂部狀態提示訊息
let chatMessages = []; // 聊天訊息紀錄陣列
let leaderboard = []; // 排行榜資料陣列
let remotePlayersMap = new Map(); // 儲存其他線上玩家資料：id -> { id, nickname, characterId, x, z, rotation, mesh }

// DOM 動態更新參照
let rankTitleEl = null; // 右上排行榜標題元素
let rankBodyEl = null; // 右上排行榜內容容器
let chatListEl = null; // 聊天訊息列表容器
let joinBtnEl = null; // 加入連線按鈕元素

// 建立其他線上玩家的 3D 標記（膠囊身體 + 球頭）
function createRemotePlayerMesh(characterId = 0) { // 定義建立遠端玩家 3D 模型函式
  const group = new THREE.Group(); // 建立玩家 3D 群組
  const palette = [0xEF4444, 0x2563EB, 0x10B981, 0xF59E0B, 0x8B5CF6, 0xEC4899]; // 多人角色代表色票
  const colorHex = palette[Math.abs(Number(characterId) || 0) % palette.length]; // 依角色編號挑色

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65, flatShading: true }); // 身體材質
  const headMat = new THREE.MeshStandardMaterial({ color: 0xFDE68A, roughness: 0.7, flatShading: true }); // 頭部材質

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), bodyMat); // 身體膠囊
  body.position.y = 0.52; // 設定身體高度
  body.castShadow = true; // 投射陰影
  group.add(body); // 加入身體

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), headMat); // 頭部球體
  head.position.y = 1.05; // 設定頭部高度
  head.castShadow = true; // 投射陰影
  group.add(head); // 加入頭部

  return group; // 回傳 3D 群組
}

// 即時套用主角外觀設定（若 scene.js 支援 setAppearance 則同步更新）
function applyLocalPlayerAppearance() { // 定義套用主角外觀函式
  if (!sceneManager || !sceneManager.player) return; // 確保主角已建立
  if (typeof sceneManager.player.setAppearance === 'function') { // 檢查是否支援外觀更新方法
    sceneManager.player.setAppearance({ // 呼叫外觀更新
      shirtColor: customShirtHex, // 上衣色
      hairColor: customHairHex, // 頭髮色
      hasHat: customHasHat, // 帽子顯示
      hasBackpack: customHasBackpack, // 背包顯示
      hasPet: customHasPet // 寵物顯示
    }); // 結束呼叫
  }
}

// 同步遠端玩家清單到 Three.js 場景
function syncRemotePlayersScene(playersData) { // 定義同步遠端玩家函式
  if (!sceneManager || !sceneManager.scene) return; // 確保場景已建立

  const list = Array.isArray(playersData) // 支援陣列或字典物件格式
    ? playersData
    : playersData && typeof playersData === 'object'
      ? Object.entries(playersData).map(([id, val]) => ({ id, ...(val || {}) }))
      : [];

  const activeIds = new Set(); // 記錄本輪仍在線上的遠端玩家 ID

  list.forEach((p) => { // 逐一處理玩家資料
    if (!p || !p.id) return; // 略過無效資料
    if (p.nickname === myNickname && Number(p.x) === lastSentPos.x && Number(p.z) === lastSentPos.z) { // 避免重複畫出自己
      return;
    }

    activeIds.add(p.id); // 標記為活躍玩家
    let entry = remotePlayersMap.get(p.id); // 查詢是否已建立過模型

    if (!entry) { // 若尚未建立則新增
      const mesh = createRemotePlayerMesh(p.characterId ?? p.charId ?? 0); // 建立 3D 模型
      sceneManager.scene.add(mesh); // 加入場景
      entry = { // 建立玩家紀錄物件
        id: p.id,
        nickname: p.nickname || '玩家',
        characterId: p.characterId ?? p.charId ?? 0,
        x: Number(p.x) || 0,
        z: Number(p.z) || 0,
        rotation: Number(p.rotation ?? p.rot ?? 0) || 0,
        mesh
      };
      remotePlayersMap.set(p.id, entry); // 存入 Map
    } else { // 已存在則更新座標
      entry.nickname = p.nickname || entry.nickname;
      entry.characterId = p.characterId ?? p.charId ?? entry.characterId;
      entry.x = Number(p.x) || 0;
      entry.z = Number(p.z) || 0;
      entry.rotation = Number(p.rotation ?? p.rot ?? entry.rotation) || 0;
    }

    entry.mesh.position.lerp(new THREE.Vector3(entry.x, 0, entry.z), 0.5); // 平滑移動
    entry.mesh.rotation.y = entry.rotation; // 更新面向
  });

  // 移除已離線玩家的 3D 模型
  for (const [id, entry] of remotePlayersMap.entries()) { // 走訪現有遠端玩家
    if (!activeIds.has(id)) { // 若已離線
      sceneManager.scene.remove(entry.mesh); // 從場景移除
      remotePlayersMap.delete(id); // 從 Map 刪除
    }
  }

  refreshRightSideDOM(); // 同步更新右上角在線人數與排行榜顯示
}

// 刷新右上角排行榜與聊天室 DOM 內容
function refreshRightSideDOM() { // 定義更新右側卡片內容函式
  const onlineCount = remotePlayersMap.size + (isConnectedMP ? 1 : 0); // 計算目前在線人數
  if (rankTitleEl) { // 更新排行榜標題與在線人數
    rankTitleEl.html(`🏆 通關排行榜（在線 ${onlineCount} 人）`); // 顯示獎盃圖示與在線人數
  }

  if (rankBodyEl) { // 更新排行榜列表
    rankBodyEl.html(''); // 清空舊內容
    const completedList = leaderboard.filter((item) => item.completed || item.correctCount > 0); // 篩選有進度或完成者
    if (completedList.length === 0) { // 無人完成或尚無進度時
      const emptyMsg = createDiv('尚無人完成全部關卡...').parent(rankBodyEl); // 顯示提示
      emptyMsg.style('color', '#94A3B8'); // 柔和淺灰字
      emptyMsg.style('font-size', '12px'); // 字級
      emptyMsg.style('padding', '4px 0'); // 內距
    } else { // 逐一渲染排行項目
      completedList.slice(0, 6).forEach((item, idx) => { // 最多顯示前 6 名
        const row = createDiv().parent(rankBodyEl); // 建立單列
        row.style('display', 'flex'); // 彈性排版
        row.style('justify-content', 'space-between'); // 左右對齊
        row.style('align-items', 'center'); // 垂直置中
        row.style('padding', '4px 6px'); // 內距
        row.style('border-radius', '8px'); // 圓角
        row.style('background', idx === 0 ? '#FEF3C7' : '#F8FAFC'); // 第一名淡金底
        row.style('margin-bottom', '4px'); // 列間距
        row.style('font-size', '12px'); // 字級
        row.style('color', '#1E293B'); // 文字色

        const badge = item.completed ? '🏅' : `${idx + 1}.`; // 完成顯示獎牌
        createSpan(`${badge} ${item.nickname}`).parent(row); // 左側名次與暱稱
        const scoreTag = createSpan(`${item.correctCount}/6 題（首${item.firstTryCorrectCount}）`).parent(row); // 右側成績
        scoreTag.style('color', item.completed ? '#16A34A' : '#64748B'); // 完成綠字
        scoreTag.style('font-weight', '600'); // 半粗體
      });
    }
  }

  if (chatListEl) { // 更新聊天訊息列表
    chatListEl.html(''); // 清空舊內容
    if (chatMessages.length === 0) { // 無訊息時
      const emptyChat = createDiv('尚無聊天訊息...').parent(chatListEl); // 提示文字
      emptyChat.style('color', '#94A3B8'); // 淺灰字
      emptyChat.style('font-size', '12px'); // 字級
    } else { // 逐則顯示聊天訊息
      chatMessages.forEach((msgText) => { // 走訪聊天紀錄
        const line = createDiv(msgText).parent(chatListEl); // 建立訊息列
        line.style('font-size', '12px'); // 字級
        line.style('color', '#334155'); // 深灰字
        line.style('padding', '2px 0'); // 上下微距
        line.style('word-break', 'break-word'); // 自動換行
      });
    }
  }
}

// 透過 MP.progress 回報進度，並透過 MP.send 同步自訂進度
function syncProgressViaMP() { // 定義同步進度函式
  if (!isConnectedMP || typeof MP === 'undefined') return; // 尚未連線則返回

  const progressPayload = { // 整理進度資料
    nickname: myNickname,
    characterId: myCharacterId,
    correctCount,
    firstTryCorrectCount,
    completed: completedLocal,
    completedAt: completedLocal ? Date.now() : null
  };

  if (typeof MP.progress === 'function') { // 呼叫 mp.js 的 MP.progress
    MP.progress(progressPayload);
  }

  if (typeof MP.send === 'function') { // 同步自訂進度事件
    MP.send({
      type: 'student_progress',
      ...progressPayload
    });
  }
}

// 取得目前主角位置與面向並透過 MP.move 同步
function emitPlayerMoveIfNeeded(force = false) { // 定義傳送移動資料函式
  if (!isConnectedMP || typeof MP === 'undefined' || typeof MP.move !== 'function') return; // 檢查前置條件
  if (!sceneManager || !sceneManager.player) return; // 確保主角存在

  const now = performance.now(); // 取得目前時間（毫秒）
  if (!force && now - lastSentMoveTime < 100) return; // 節流：約每 100ms 最多送一次

  const pos = sceneManager.player.getPosition(); // 取得主角目前座標
  const rotY = sceneManager.player.mesh?.children?.[0]?.rotation?.y ?? 0; // 取得主角面向角度

  const movedEnough = // 檢查位置或面向是否有明顯變化
    lastSentPos.x === null ||
    Math.hypot(pos.x - lastSentPos.x, pos.z - lastSentPos.z) > 0.02 ||
    Math.abs(rotY - lastSentPos.rotation) > 0.02;

  if (force || movedEnough) { // 有變化或強制傳送時發送
    lastSentMoveTime = now;
    lastSentPos = {
      x: Number(pos.x.toFixed(3)),
      z: Number(pos.z.toFixed(3)),
      rotation: Number(rotY.toFixed(4))
    };
    MP.move(lastSentPos.x, lastSentPos.z, lastSentPos.rotation); // 呼叫 mp.js 的 MP.move
  }
}

// 更新本地與收到的玩家進度排行榜
function updateLeaderboardEntry(entry) { // 定義更新排行榜函式
  if (!entry || !entry.nickname) return; // 略過無效資料
  const idx = leaderboard.findIndex((item) => item.nickname === entry.nickname); // 尋找是否已有同暱稱紀錄
  const normalized = { // 整理排行榜項目
    nickname: entry.nickname,
    characterId: Number(entry.characterId) || 0,
    correctCount: Number(entry.correctCount) || 0,
    firstTryCorrectCount: Number(entry.firstTryCorrectCount) || 0,
    completed: Boolean(entry.completed),
    completedAt: entry.completedAt || null
  };

  if (idx >= 0) { // 若已存在則更新
    leaderboard[idx] = normalized;
  } else { // 若不存在則新增
    leaderboard.push(normalized);
  }

  leaderboard.sort((a, b) => { // 依完成狀態、答對題數、首答對數排序
    if (a.completed !== b.completed) return a.completed ? -1 : 1;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return b.firstTryCorrectCount - a.firstTryCorrectCount;
  });

  refreshRightSideDOM(); // 更新右側排行榜顯示
}

// 連線至老師的全班共用伺服器（使用 MP.connect、MP.on、MP.onMessage）
function connectToClassServer(nickname, characterId) { // 定義連線函式
  if (typeof MP === 'undefined' || typeof MP.connect !== 'function') { // 確認遠端 mp.js 已載入
    statusNotice = '尚未載入遠端 mp.js，請檢查網路或伺服器連線';
    return;
  }

  myNickname = Array.from((nickname || '快樂小玩家').trim() || '快樂小玩家').slice(0, 12).join(''); // 限制暱稱最多 12 字
  myCharacterId = Math.max(0, Math.min(20, Number(characterId) || 0)); // 限制角色編號範圍
  isConnectedMP = true; // 標記已連線

  MP.connect(SERVER_URL, { // 呼叫 mp.js 的 MP.connect
    nickname: myNickname,
    characterId: myCharacterId
  });

  if (typeof MP.on === 'function') { // 監聽 MP.on('players') 與 MP.on('chat')
    MP.on('players', (playersData) => {
      syncRemotePlayersScene(playersData);
    });

    MP.on('chat', (chatData) => {
      if (!chatData) return;
      const text = typeof chatData === 'string'
        ? chatData
        : `${chatData.nickname || '玩家'}：${chatData.message || chatData.text || ''}`;
      chatMessages.push(text);
      if (chatMessages.length > 5) chatMessages.shift();
      refreshRightSideDOM();
    });
  }

  if (typeof MP.onMessage === 'function') { // 監聽 MP.onMessage 處理自訂訊息
    MP.onMessage((msg) => {
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'student_progress') {
        updateLeaderboardEntry(msg);
      } else if (msg.type === 'chat_msg') {
        chatMessages.push(`${msg.nickname || '玩家'}：${msg.text || ''}`);
        if (chatMessages.length > 5) chatMessages.shift();
        refreshRightSideDOM();
      } else if (msg.type === 'reset_game') {
        correctCount = 0;
        firstTryCorrectCount = 0;
        completedLocal = false;
        leaderboard = [];
        refreshRightSideDOM();
        statusNotice = '已收到重設通知，開啟新一局！';
      }
    });
  }

  updateLeaderboardEntry({ // 先將自己加入排行榜資料
    nickname: myNickname,
    characterId: myCharacterId,
    correctCount,
    firstTryCorrectCount,
    completed: completedLocal
  });

  if (joinBtnEl) { // 更新按鈕樣式提示已連線
    joinBtnEl.html('✓ 已加入連線（更新設定）');
    joinBtnEl.style('background', 'linear-gradient(135deg, #10B981, #059669)');
  }

  emitPlayerMoveIfNeeded(true); // 立即送出一次目前位置
  syncProgressViaMP(); // 立即同步一次目前進度
  refreshRightSideDOM(); // 更新右側在線人數
  statusNotice = `已連線至伺服器（${myNickname}）`; // 更新頂部提示
}

// 建立左側「玩家角色設定」美化卡片
function createLeftCharacterCard() { // 定義建立左側角色設定卡片函式
  const card = createDiv();
  card.id('mp-left-character-card');
  card.style('position', 'fixed');
  card.style('top', '112px');
  card.style('left', '16px');
  card.style('width', '236px');
  card.style('box-sizing', 'border-box');
  card.style('z-index', '10');
  card.style('background', 'rgba(255, 255, 255, 0.96)');
  card.style('backdrop-filter', 'blur(8px)');
  card.style('border', '1.5px solid #E2E8F0');
  card.style('border-radius', '16px');
  card.style('padding', '14px 16px');
  card.style('box-shadow', '0 10px 25px rgba(15, 23, 42, 0.08)');
  card.style('font-family', '"Noto Sans TC", "Microsoft JhengHei", sans-serif');
  card.style('color', '#1E293B');

  const header = createDiv('🎮 玩家角色設定').parent(card);
  header.style('font-size', '14px');
  header.style('font-weight', '700');
  header.style('color', '#0F172A');
  header.style('padding-bottom', '10px');
  header.style('margin-bottom', '10px');
  header.style('border-bottom', '1px solid #F1F5F9');

  const nickLabel = createDiv('玩家暱稱（最多12字）：').parent(card);
  nickLabel.style('font-size', '12px');
  nickLabel.style('color', '#475569');
  nickLabel.style('margin-bottom', '5px');

  const nickInput = createInput(myNickname).parent(card);
  nickInput.attribute('placeholder', '請輸入暱稱...');
  nickInput.attribute('maxlength', '12');
  nickInput.style('width', '100%');
  nickInput.style('box-sizing', 'border-box');
  nickInput.style('padding', '6px 10px');
  nickInput.style('border', '1px solid #CBD5E1');
  nickInput.style('border-radius', '8px');
  nickInput.style('font-size', '13px');
  nickInput.style('color', '#0F172A');
  nickInput.style('background', '#F8FAFC');
  nickInput.style('outline', 'none');
  nickInput.style('margin-bottom', '10px');

  const roleRow = createDiv().parent(card);
  roleRow.style('display', 'flex');
  roleRow.style('justify-content', 'space-between');
  roleRow.style('align-items', 'center');
  roleRow.style('margin-bottom', '10px');

  const roleLabel = createSpan('連線角色造型：').parent(roleRow);
  roleLabel.style('font-size', '12px');
  roleLabel.style('color', '#475569');

  const charSelect = createSelect().parent(roleRow);
  const roleOptions = [
    { label: '0 號 (紅衣)', val: '0', shirt: '#EF4444' },
    { label: '1 號 (藍衣)', val: '1', shirt: '#2563EB' },
    { label: '2 號 (綠衣)', val: '2', shirt: '#10B981' },
    { label: '3 號 (橘衣)', val: '3', shirt: '#F59E0B' },
    { label: '4 號 (紫衣)', val: '4', shirt: '#8B5CF6' },
    { label: '5 號 (粉衣)', val: '5', shirt: '#EC4899' }
  ];
  roleOptions.forEach((opt) => charSelect.option(opt.label, opt.val));
  charSelect.style('padding', '4px 6px');
  charSelect.style('border', '1px solid #CBD5E1');
  charSelect.style('border-radius', '7px');
  charSelect.style('font-size', '12px');
  charSelect.style('background', '#FFFFFF');
  charSelect.style('color', '#1E293B');

  const shirtRow = createDiv().parent(card);
  shirtRow.style('display', 'flex');
  shirtRow.style('justify-content', 'space-between');
  shirtRow.style('align-items', 'center');
  shirtRow.style('margin-bottom', '8px');

  const shirtLabel = createSpan('上衣顏色：').parent(shirtRow);
  shirtLabel.style('font-size', '12px');
  shirtLabel.style('color', '#475569');

  const shirtPicker = createColorPicker(customShirtHex).parent(shirtRow);
  shirtPicker.style('width', '46px');
  shirtPicker.style('height', '22px');
  shirtPicker.style('border', '1px solid #CBD5E1');
  shirtPicker.style('border-radius', '5px');
  shirtPicker.style('padding', '0');
  shirtPicker.style('cursor', 'pointer');
  shirtPicker.input(() => {
    customShirtHex = shirtPicker.value();
    applyLocalPlayerAppearance();
  });

  charSelect.changed(() => {
    const chosen = roleOptions.find((r) => r.val === charSelect.value());
    if (chosen) {
      customShirtHex = chosen.shirt;
      shirtPicker.value(customShirtHex);
      applyLocalPlayerAppearance();
    }
  });

  const hairRow = createDiv().parent(card);
  hairRow.style('display', 'flex');
  hairRow.style('justify-content', 'space-between');
  hairRow.style('align-items', 'center');
  hairRow.style('margin-bottom', '10px');

  const hairLabel = createSpan('頭髮顏色：').parent(hairRow);
  hairLabel.style('font-size', '12px');
  hairLabel.style('color', '#475569');

  const hairPicker = createColorPicker(customHairHex).parent(hairRow);
  hairPicker.style('width', '46px');
  hairPicker.style('height', '22px');
  hairPicker.style('border', '1px solid #CBD5E1');
  hairPicker.style('border-radius', '5px');
  hairPicker.style('padding', '0');
  hairPicker.style('cursor', 'pointer');
  hairPicker.input(() => {
    customHairHex = hairPicker.value();
    applyLocalPlayerAppearance();
  });

  const accessories = [
    { label: '戴帽子', checked: customHasHat, onChange: (val) => { customHasHat = val; applyLocalPlayerAppearance(); } },
    { label: '背背包', checked: customHasBackpack, onChange: (val) => { customHasBackpack = val; applyLocalPlayerAppearance(); } },
    { label: '帶著寵物', checked: customHasPet, onChange: (val) => { customHasPet = val; applyLocalPlayerAppearance(); } }
  ];

  accessories.forEach((acc) => {
    const row = createDiv().parent(card);
    row.style('display', 'flex');
    row.style('align-items', 'center');
    row.style('gap', '6px');
    row.style('margin-bottom', '5px');
    row.style('font-size', '12px');
    row.style('color', '#334155');

    const cb = createCheckbox(` ${acc.label}`, acc.checked).parent(row);
    cb.style('cursor', 'pointer');
    cb.changed(() => {
      acc.onChange(cb.checked());
    });
  });

  joinBtnEl = createButton('🚀 加入全班連線').parent(card);
  joinBtnEl.style('width', '100%');
  joinBtnEl.style('margin-top', '8px');
  joinBtnEl.style('padding', '8px 10px');
  joinBtnEl.style('border', 'none');
  joinBtnEl.style('border-radius', '10px');
  joinBtnEl.style('background', 'linear-gradient(135deg, #F97316, #EA580C)');
  joinBtnEl.style('color', '#FFFFFF');
  joinBtnEl.style('font-size', '13px');
  joinBtnEl.style('font-weight', '700');
  joinBtnEl.style('cursor', 'pointer');
  joinBtnEl.style('box-shadow', '0 4px 10px rgba(249, 115, 22, 0.28)');
  joinBtnEl.mousePressed(() => {
    connectToClassServer(nickInput.value(), charSelect.value());
  });

  const tip = createDiv('💡 點擊標籤或平台移動｜拖曳旋轉視角').parent(card);
  tip.style('margin-top', '10px');
  tip.style('padding-top', '8px');
  tip.style('border-top', '1px solid #F1F5F9');
  tip.style('font-size', '11px');
  tip.style('color', '#64748B');
  tip.style('text-align', 'center');
}

// 建立右上角「通關排行榜」與「互動 / 聊天室」卡片
function createRightSideCards() { // 定義建立右側卡片群組函式
  const wrapper = createDiv();
  wrapper.id('mp-right-wrapper');
  wrapper.style('position', 'fixed');
  wrapper.style('top', '16px');
  wrapper.style('right', '16px');
  wrapper.style('width', '268px');
  wrapper.style('display', 'flex');
  wrapper.style('flex-direction', 'column');
  wrapper.style('gap', '12px');
  wrapper.style('z-index', '10');
  wrapper.style('font-family', '"Noto Sans TC", "Microsoft JhengHei", sans-serif');

  const rankCard = createDiv().parent(wrapper);
  rankCard.style('background', 'rgba(255, 255, 255, 0.96)');
  rankCard.style('backdrop-filter', 'blur(8px)');
  rankCard.style('border', '1.8px solid #38BDF8');
  rankCard.style('border-radius', '16px');
  rankCard.style('padding', '12px 16px');
  rankCard.style('box-shadow', '0 10px 25px rgba(14, 165, 233, 0.14)');

  rankTitleEl = createDiv('🏆 通關排行榜（在線 0 人）').parent(rankCard);
  rankTitleEl.style('font-size', '13px');
  rankTitleEl.style('font-weight', '700');
  rankTitleEl.style('color', '#0F172A');
  rankTitleEl.style('padding-bottom', '8px');
  rankTitleEl.style('margin-bottom', '8px');
  rankTitleEl.style('border-bottom', '1px solid #E0F2FE');

  rankBodyEl = createDiv().parent(rankCard);
  rankBodyEl.style('min-height', '36px');

  const chatCard = createDiv().parent(wrapper);
  chatCard.style('background', 'rgba(255, 255, 255, 0.96)');
  chatCard.style('backdrop-filter', 'blur(8px)');
  chatCard.style('border', '1.5px solid #E2E8F0');
  chatCard.style('border-radius', '16px');
  chatCard.style('padding', '12px 14px');
  chatCard.style('box-shadow', '0 10px 25px rgba(15, 23, 42, 0.08)');

  const quizHeader = createDiv('📝 答題進度回報').parent(chatCard);
  quizHeader.style('font-size', '12px');
  quizHeader.style('font-weight', '700');
  quizHeader.style('color', '#334155');
  quizHeader.style('margin-bottom', '6px');

  const quizBtnRow = createDiv().parent(chatCard);
  quizBtnRow.style('display', 'flex');
  quizBtnRow.style('gap', '6px');
  quizBtnRow.style('margin-bottom', '10px');
  quizBtnRow.style('padding-bottom', '10px');
  quizBtnRow.style('border-bottom', '1px solid #F1F5F9');

  function styleMiniPillBtn(btn, bgColor, textColor) {
    btn.style('flex', '1');
    btn.style('padding', '5px 6px');
    btn.style('border', 'none');
    btn.style('border-radius', '8px');
    btn.style('background', bgColor);
    btn.style('color', textColor);
    btn.style('font-size', '11px');
    btn.style('font-weight', '600');
    btn.style('cursor', 'pointer');
  }

  const addCorrectBtn = createButton('答對 +1').parent(quizBtnRow);
  styleMiniPillBtn(addCorrectBtn, '#EFF6FF', '#1D4ED8');
  addCorrectBtn.mousePressed(() => {
    if (correctCount < 6) correctCount += 1;
    if (correctCount === 6) completedLocal = true;
    updateLeaderboardEntry({
      nickname: myNickname,
      characterId: myCharacterId,
      correctCount,
      firstTryCorrectCount,
      completed: completedLocal,
      completedAt: completedLocal ? Date.now() : null
    });
    syncProgressViaMP();
  });

  const addFirstTryBtn = createButton('首答對 +1').parent(quizBtnRow);
  styleMiniPillBtn(addFirstTryBtn, '#ECFDF5', '#047857');
  addFirstTryBtn.mousePressed(() => {
    if (correctCount < 6) correctCount += 1;
    if (firstTryCorrectCount < correctCount) firstTryCorrectCount += 1;
    if (correctCount === 6) completedLocal = true;
    updateLeaderboardEntry({
      nickname: myNickname,
      characterId: myCharacterId,
      correctCount,
      firstTryCorrectCount,
      completed: completedLocal,
      completedAt: completedLocal ? Date.now() : null
    });
    syncProgressViaMP();
  });

  const resetLocalBtn = createButton('清題數').parent(quizBtnRow);
  styleMiniPillBtn(resetLocalBtn, '#F1F5F9', '#475569');
  resetLocalBtn.mousePressed(() => {
    correctCount = 0;
    firstTryCorrectCount = 0;
    completedLocal = false;
    updateLeaderboardEntry({
      nickname: myNickname,
      characterId: myCharacterId,
      correctCount,
      firstTryCorrectCount,
      completed: false,
      completedAt: null
    });
    syncProgressViaMP();
  });

  const chatTitle = createDiv('💬 班級聊天室').parent(chatCard);
  chatTitle.style('font-size', '12px');
  chatTitle.style('font-weight', '700');
  chatTitle.style('color', '#334155');
  chatTitle.style('margin-bottom', '6px');

  chatListEl = createDiv().parent(chatCard);
  chatListEl.style('max-height', '96px');
  chatListEl.style('overflow-y', 'auto');
  chatListEl.style('background', '#F8FAFC');
  chatListEl.style('border-radius', '8px');
  chatListEl.style('padding', '6px 8px');
  chatListEl.style('margin-bottom', '8px');

  const chatInputRow = createDiv().parent(chatCard);
  chatInputRow.style('display', 'flex');
  chatInputRow.style('gap', '6px');

  const chatInput = createInput('').parent(chatInputRow);
  chatInput.attribute('placeholder', '輸入聊天訊息...');
  chatInput.style('flex', '1');
  chatInput.style('padding', '5px 8px');
  chatInput.style('border', '1px solid #CBD5E1');
  chatInput.style('border-radius', '8px');
  chatInput.style('font-size', '12px');
  chatInput.style('outline', 'none');

  const sendChatBtn = createButton('送出').parent(chatInputRow);
  sendChatBtn.style('padding', '5px 12px');
  sendChatBtn.style('border', 'none');
  sendChatBtn.style('border-radius', '8px');
  sendChatBtn.style('background', '#0284C7');
  sendChatBtn.style('color', '#FFFFFF');
  sendChatBtn.style('font-size', '12px');
  sendChatBtn.style('font-weight', '600');
  sendChatBtn.style('cursor', 'pointer');

  const handleSendChat = () => {
    const text = String(chatInput.value() || '').trim();
    if (!text) return;
    if (!isConnectedMP || typeof MP === 'undefined') {
      statusNotice = '請先點擊左側「加入全班連線」再發送訊息';
      return;
    }

    if (typeof MP.chat === 'function') {
      MP.chat(text);
    }
    if (typeof MP.send === 'function') {
      MP.send({ type: 'chat_msg', nickname: myNickname, text });
    }

    chatMessages.push(`${myNickname}：${text}`);
    if (chatMessages.length > 5) chatMessages.shift();
    chatInput.value('');
    refreshRightSideDOM();
  };

  sendChatBtn.mousePressed(handleSendChat);
  chatInput.elt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSendChat();
  });

  refreshRightSideDOM();
}

window.setup = function () { // p5 初始化
  const w = window.innerWidth;
  const h = window.innerHeight;
  const p5Canvas = createCanvas(w, h);

  p5Canvas.style('position', 'fixed');
  p5Canvas.style('top', '0');
  p5Canvas.style('left', '0');
  p5Canvas.style('pointer-events', 'none');
  p5Canvas.style('z-index', '2');

  sceneManager = new SceneManager(w, h, viewSize);
  sceneManager.renderer.domElement.id = 'three-canvas';
  sceneManager.renderer.domElement.style.position = 'fixed';
  sceneManager.renderer.domElement.style.top = '0';
  sceneManager.renderer.domElement.style.left = '0';
  sceneManager.renderer.domElement.style.zIndex = '1';
  document.body.appendChild(sceneManager.renderer.domElement);

  createLeftCharacterCard();
  createRightSideCards();
  applyLocalPlayerAppearance();
};

function drawStampCapsuleLabels(w, h) { // 繪製白色膠囊標籤（編號 + 名稱）
  labelHitboxes = [];
  if (!sceneManager || !sceneManager.stampPoints) return;

  textSize(13);
  textAlign(CENTER, CENTER);

  sceneManager.stampPoints.forEach((sp, index) => {
    const proj = sceneManager.getScreenPosition(sp.x, 1.45, sp.z, w, h);
    if (!proj.visible) return;

    const labelText = sp.stamped ? `${sp.code} ${sp.name} ✓` : `${sp.code} ${sp.name}`;
    const padX = 14;
    const boxW = Math.max(96, textWidth(labelText) + padX * 2);
    const boxH = 28;
    const cx = constrain(proj.x, boxW * 0.5 + 10, w - boxW * 0.5 - 10);
    const cy = constrain(proj.y, boxH * 0.5 + 70, h - 110);

    push();
    noStroke();
    fill(0, 0, 0, 35);
    rect(cx - boxW * 0.5, cy - boxH * 0.5 + 2, boxW, boxH, boxH * 0.5);

    fill(255, 255, 255, 248);
    stroke(sp.stamped ? color(34, 197, 94) : color(255, 123, 0), 220);
    strokeWeight(1.5);
    rect(cx - boxW * 0.5, cy - boxH * 0.5, boxW, boxH, boxH * 0.5);

    noStroke();
    fill(sp.stamped ? color(21, 128, 61) : color(30, 41, 59));
    text(labelText, cx, cy + 0.5);
    pop();

    labelHitboxes.push({
      index,
      x: cx - boxW * 0.5,
      y: cy - boxH * 0.5,
      w: boxW,
      h: boxH
    });
  });
}

function drawRemotePlayerLabels(w, h) { // 繪製其他線上玩家的頭頂暱稱標籤
  if (!sceneManager || remotePlayersMap.size === 0) return;

  textSize(12);
  textAlign(CENTER, CENTER);

  for (const rp of remotePlayersMap.values()) {
    const proj = sceneManager.getScreenPosition(rp.x, 1.55, rp.z, w, h);
    if (!proj.visible) continue;

    const tagText = `${rp.nickname}`;
    const tagW = Math.max(56, textWidth(tagText) + 16);
    const tagH = 22;

    push();
    noStroke();
    fill(15, 23, 42, 220);
    rect(proj.x - tagW * 0.5, proj.y - tagH * 0.5, tagW, tagH, 11);
    fill(255);
    text(tagText, proj.x, proj.y + 0.5);
    pop();
  }
}

function drawStampHUD(w, h, progress) { // 繪製左上集章卡片與下方地點說明卡片
  const stampedCount = progress ? progress.stampedCount : 0;
  const total = progress ? progress.total : 5;
  const points = sceneManager && sceneManager.stampPoints ? sceneManager.stampPoints : [];

  push();
  const boxX = 16;
  const boxY = 16;
  const boxW = 236;
  const boxH = 84;

  noStroke();
  fill(15, 23, 42, 22);
  rect(boxX, boxY + 3, boxW, boxH, 16);

  fill(255, 255, 255, 248);
  stroke(249, 115, 22);
  strokeWeight(1.8);
  rect(boxX, boxY, boxW, boxH, 16);

  noStroke();
  fill(15, 23, 42);
  textAlign(LEFT, CENTER);
  textSize(14);
  textStyle(BOLD);
  text(`🏅 集章進度：${stampedCount} / ${total}`, boxX + 16, boxY + 24);

  for (let i = 0; i < total; i++) {
    const isStamped = points[i] ? points[i].stamped : i < stampedCount;
    const cx = boxX + 26 + i * 26;
    const cy = boxY + 50;
    strokeWeight(1.8);
    if (isStamped) {
      fill(74, 222, 128, 120);
      stroke(22, 163, 74);
    } else {
      fill(253, 186, 116, 130);
      stroke(234, 88, 12);
    }
    circle(cx, cy, 16);
  }

  noStroke();
  fill(100, 116, 139);
  textAlign(RIGHT, CENTER);
  textSize(11);
  textStyle(NORMAL);
  text(`答題 ${correctCount}/6 (首${firstTryCorrectCount})`, boxX + boxW - 14, boxY + 70);
  pop();

  const bannerText = statusNotice || (sceneManager && sceneManager.completionMessage);
  if (bannerText) {
    push();
    textSize(12);
    const msgW = constrain(textWidth(bannerText) + 44, 240, w - 580);
    const msgH = 34;
    const msgX = w * 0.5 - msgW * 0.5;
    const msgY = 16;
    fill(15, 23, 42, 215);
    noStroke();
    rect(msgX, msgY, msgW, msgH, 17);
    fill(255);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    text(bannerText, w * 0.5, msgY + msgH * 0.5);
    pop();
  }

  if (sceneManager && sceneManager.activeInfo) {
    push();
    const cardW = min(540, w - 560);
    if (cardW > 200) {
      const cardH = 72;
      const cardX = w * 0.5 - cardW * 0.5;
      const cardY = h - cardH - 18;

      fill(255, 255, 255, 244);
      stroke(203, 213, 225);
      strokeWeight(1.2);
      rect(cardX, cardY, cardW, cardH, 16);

      noStroke();
      fill(234, 88, 12);
      textAlign(LEFT, TOP);
      textSize(13);
      textStyle(BOLD);
      text(`[${sceneManager.activeInfo.code}] ${sceneManager.activeInfo.name}`, cardX + 18, cardY + 13);

      fill(51, 65, 85);
      textStyle(NORMAL);
      textSize(12);
      text(sceneManager.activeInfo.description, cardX + 18, cardY + 35, cardW - 36, 32);
    }
    pop();
  }
}

window.draw = function () { // p5 主迴圈
  clear();
  const w = window.innerWidth;
  const h = window.innerHeight;

  let progress = null;
  if (sceneManager) {
    progress = sceneManager.updateAndRender();
    emitPlayerMoveIfNeeded(false);
  }

  if (progress && progress.stampedCount === progress.total && !completedLocal) {
    completedLocal = true;
    correctCount = 6;
    if (firstTryCorrectCount < 6) firstTryCorrectCount = 6;
    updateLeaderboardEntry({
      nickname: myNickname,
      characterId: myCharacterId,
      correctCount,
      firstTryCorrectCount,
      completed: true,
      completedAt: Date.now()
    });
    syncProgressViaMP();
  }

  drawRemotePlayerLabels(w, h);
  drawStampCapsuleLabels(w, h);
  drawStampHUD(w, h, progress);
};

window.mousePressed = function () {
  if (mouseButton === LEFT) {
    isLeftDragging = true;
    dragMovedDistance = 0;
    lastMouseX = mouseX;
  }
};

window.mouseReleased = function () {
  if (mouseButton === LEFT) {
    if (dragMovedDistance < 15 && sceneManager) {
      let clickedLabel = false;
      for (let i = 0; i < labelHitboxes.length; i++) {
        const hb = labelHitboxes[i];
        if (mouseX >= hb.x && mouseX <= hb.x + hb.w && mouseY >= hb.y && mouseY <= hb.y + hb.h) {
          sceneManager.movePlayerToStamp(hb.index);
          clickedLabel = true;
          break;
        }
      }
      if (!clickedLabel) {
        sceneManager.movePlayerToScreenPoint(mouseX, mouseY, window.innerWidth, window.innerHeight);
      }
      emitPlayerMoveIfNeeded(true);
    }
    isLeftDragging = false;
  }
};

window.mouseMoved = function () {
  if (sceneManager) {
    sceneManager.setPitchFromMouseY(mouseY, window.innerHeight);
  }
};

window.mouseDragged = function () {
  if (sceneManager) {
    sceneManager.setPitchFromMouseY(mouseY, window.innerHeight);
    if (isLeftDragging) {
      const dx = mouseX - lastMouseX;
      dragMovedDistance += Math.abs(dx);
      lastMouseX = mouseX;
      sceneManager.rotateCameraByDelta(dx);
    }
  }
};

window.mouseWheel = function (event) {
  viewSize += event.delta * 0.015;
  if (sceneManager) {
    sceneManager.setViewSize(viewSize);
  }
  return false;
};

window.windowResized = function () {
  const w = window.innerWidth;
  const h = window.innerHeight;
  resizeCanvas(w, h);
  if (sceneManager) {
    sceneManager.resize(w, h);
  }
};